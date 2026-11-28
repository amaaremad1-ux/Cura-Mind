export const COHORT_CRITERION_OPERATORS = Object.freeze({
  EXISTS: 'exists',
  EQUALS: 'equals',
  MIN: 'min',
  MAX: 'max',
  BETWEEN: 'between',
});

export function createCohortCriterion(input = {}) {
  const field = String(input.field ?? '').trim();
  const operator = String(input.operator ?? '').trim();
  if (!field) return { valid: false, errors: ['Criterion field is required'], criterion: null };
  if (!Object.values(COHORT_CRITERION_OPERATORS).includes(operator)) {
    return { valid: false, errors: ['Unsupported criterion operator'], criterion: null };
  }
  if (operator === COHORT_CRITERION_OPERATORS.EQUALS && input.value == null) {
    return { valid: false, errors: ['Equals criteria require a value'], criterion: null };
  }
  if (['min', 'max', 'between'].includes(operator) && input.value == null) {
    return { valid: false, errors: ['Numeric criteria require a value'], criterion: null };
  }
  if (
    operator === COHORT_CRITERION_OPERATORS.BETWEEN &&
    (!Array.isArray(input.value) ||
      input.value.length !== 2 ||
      !input.value.every((value) => Number.isFinite(Number(value))))
  ) {
    return {
      valid: false,
      errors: ['Between criteria require a numeric [minimum, maximum] range'],
      criterion: null,
    };
  }
  return { valid: true, errors: [], criterion: { field, operator, value: input.value, label: input.label || field } };
}

export function assessCohortFeasibility(dataset = [], criteria = [], datasetMetadata = null) {
  const rows = Array.isArray(dataset) ? dataset : [];
  const groups = Array.isArray(criteria)
    ? [{ operator: 'and', criteria }]
    : Array.isArray(criteria?.groups)
      ? criteria.groups.map((group) => ({
          operator: String(group.operator ?? 'and').toLowerCase(),
          criteria: Array.isArray(group.criteria) ? group.criteria : [],
        }))
      : [];
  const validatedGroups = groups.map((group) => {
    const checked = group.criteria.map(createCohortCriterion);
    return {
      operator: group.operator === 'or' ? 'or' : 'and',
      criteria: checked.filter((item) => item.valid).map((item) => item.criterion),
      errors: checked.flatMap((item) => item.errors),
    };
  });
  const validCriteria = validatedGroups.flatMap((group) => group.criteria);
  const invalidCriteria = validatedGroups.flatMap((group) => group.errors);
  const matchesCriterion = (row, criterion) => {
    const value = row?.[criterion.field];
    if (value == null || value === '') return false;
    if (criterion.operator === COHORT_CRITERION_OPERATORS.EXISTS) return true;
    if (criterion.operator === COHORT_CRITERION_OPERATORS.EQUALS) return String(value) === String(criterion.value);
    const number = Number(value);
    if (!Number.isFinite(number)) return false;
    if (criterion.operator === COHORT_CRITERION_OPERATORS.BETWEEN) {
      const range = criterion.value;
      return Array.isArray(range) && number >= Number(range[0]) && number <= Number(range[1]);
    }
    if (!Number.isFinite(Number(criterion.value))) return false;
    if (criterion.operator === COHORT_CRITERION_OPERATORS.MIN) return number >= Number(criterion.value);
    if (criterion.operator === COHORT_CRITERION_OPERATORS.MAX) return number <= Number(criterion.value);
    return false;
  };
  const groupMatches = (row, group) =>
    group.criteria.length === 0 ||
    (group.operator === 'or'
      ? group.criteria.some((criterion) => matchesCriterion(row, criterion))
      : group.criteria.every((criterion) => matchesCriterion(row, criterion)));

  if (!rows.length) {
    return {
      datasetAvailable: false,
      estimatedSize: null,
      estimatedSizeBasis: 'No dataset records are available.',
      criteria: validCriteria,
      invalidCriteria,
      groups: validatedGroups,
      matchedCount: 0,
      excludedCount: 0,
      exclusionReasons: [],
      fieldCompleteness: {},
      dataQualityWarnings: [],
      datasetMetadata: null,
      limitation: 'No participant count is claimed because no real or supplied dataset was analyzed.',
    };
  }
  if (invalidCriteria.length > 0) {
    return {
      datasetAvailable: true,
      estimatedSize: null,
      estimatedSizeBasis: 'Analysis blocked because one or more cohort criteria are invalid.',
      criteria: validCriteria,
      invalidCriteria,
      groups: validatedGroups,
      matchedCount: null,
      excludedCount: null,
      exclusionReasons: [],
      fieldCompleteness: {},
      dataQualityWarnings: [...new Set(invalidCriteria)],
      datasetMetadata: datasetMetadata && typeof datasetMetadata === 'object' ? datasetMetadata : null,
      limitation: 'No feasibility count was produced for invalid criteria.',
    };
  }

  const rowMatches = rows.map((row) => {
    const failed = validatedGroups.filter((group) => !groupMatches(row, group));
    return { row, matches: failed.length === 0, failed };
  });
  const matchedCount = rowMatches.filter((item) => item.matches).length;
  const exclusionCounts = new Map();
  for (const item of rowMatches.filter((entry) => !entry.matches)) {
    const reason = item.failed
      .map((group) => group.criteria.map((criterion) => criterion.label).join(` ${group.operator.toUpperCase()} `))
      .filter(Boolean)
      .join(' AND ') || 'No valid criteria matched';
    exclusionCounts.set(reason, (exclusionCounts.get(reason) ?? 0) + 1);
  }

  const fieldCompleteness = {};
  for (const field of [...new Set(validCriteria.map((criterion) => criterion.field))]) {
    const present = rows.filter((row) => row?.[field] != null && row?.[field] !== '').length;
    fieldCompleteness[field] = {
      count: present,
      percent: Math.round((present / rows.length) * 100),
    };
  }

  const duplicateKeys = new Set();
  const seen = new Set();
  for (const row of rows) {
    const key = `${row?.name ?? ''}|${row?.value ?? ''}|${row?.unit ?? ''}|${row?.date ?? ''}`;
    if (seen.has(key)) duplicateKeys.add(key);
    seen.add(key);
  }
  const missingDates = rows.filter((row) => !row?.date).length;

  return {
    datasetAvailable: true,
    estimatedSize: matchedCount,
    matchedCount,
    excludedCount: rows.length - matchedCount,
    exclusionReasons: [...exclusionCounts].map(([reason, count]) => ({ reason, count })),
    estimatedSizeBasis: 'Measured matching record count from supplied in-memory dataset rows; not extrapolated.',
    criteria: validCriteria,
    invalidCriteria,
    groups: validatedGroups,
    fieldCompleteness,
    dataQualityWarnings: [
      ...(duplicateKeys.size ? [`${duplicateKeys.size} duplicate record key(s) detected in the supplied rows.`] : []),
      ...(missingDates ? [`${missingDates} row(s) have no date; temporal cohort criteria are not available.`] : []),
      ...invalidCriteria,
    ],
    datasetMetadata: datasetMetadata && typeof datasetMetadata === 'object' ? datasetMetadata : null,
    limitation: 'Counts describe the supplied dataset only and must not be generalized to a population.',
  };
}
