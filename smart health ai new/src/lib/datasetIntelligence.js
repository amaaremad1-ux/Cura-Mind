function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < String(value).length; index += 1) {
    hash ^= String(value).charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createGroupedTemporalSplit(rows, input = {}) {
  const list = Array.isArray(rows) ? rows : [];
  const groupField = typeof input.groupField === 'string' ? input.groupField : null;
  const dateField = typeof input.dateField === 'string' ? input.dateField : null;
  if (!list.length) {
    return { valid: false, status: 'insufficient-data', errors: ['No rows were supplied'], split: null };
  }
  if (!groupField && !dateField) {
    return { valid: false, status: 'blocked', errors: ['A group field or temporal date field is required for leakage-safe healthcare splitting'], split: null };
  }
  if (groupField && list.some((row) => row?.[groupField] == null || row?.[groupField] === '')) {
    return { valid: false, status: 'blocked', errors: [`Rows with missing "${groupField}" cannot be grouped safely`], split: null };
  }

  if (dateField) {
    const dated = list.map((row, index) => ({
      row,
      index,
      time: Date.parse(row?.[dateField]),
    }));
    if (dated.some((item) => !Number.isFinite(item.time))) {
      return { valid: false, status: 'blocked', errors: [`Rows with missing or invalid "${dateField}" cannot be sorted safely`], split: null };
    }
    dated.sort((a, b) => a.time - b.time || a.index - b.index);
    const testCount = Math.max(1, Math.floor(dated.length * 0.2));
    const trainCount = Math.max(1, dated.length - testCount);
    return {
      valid: true,
      status: 'temporal',
      errors: [],
      split: {
        method: 'chronological-held-out',
        train: dated.slice(0, trainCount - Math.max(1, Math.floor(trainCount * 0.2))).map((item) => item.row),
        validation: dated.slice(trainCount - Math.max(1, Math.floor(trainCount * 0.2)), trainCount).map((item) => item.row),
        test: dated.slice(trainCount).map((item) => item.row),
        leakageChecks: ['Rows are ordered by the supplied date field; row order is never randomized.', 'Missing or invalid dates block the split.'],
      },
    };
  }

  const groups = new Map();
  for (const row of list) {
    const key = String(row[groupField]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const sorted = [...groups.entries()].sort((a, b) => hashString(a[0]) - hashString(b[0]));
  if (sorted.length < 3) {
    return { valid: false, status: 'blocked', errors: ['At least three distinct groups are required for train/validation/test separation'], split: null };
  }
  const testCount = Math.max(1, Math.floor(sorted.length * 0.2));
  const validationCount = Math.max(1, Math.floor(sorted.length * 0.2));
  const testGroups = sorted.slice(-testCount);
  const validationGroups = sorted.slice(-testCount - validationCount, -testCount);
  const trainGroups = sorted.slice(0, sorted.length - testCount - validationCount);
  if (!trainGroups.length) {
    return { valid: false, status: 'blocked', errors: ['The group split leaves no training partition'], split: null };
  }
  const flatten = (entries) => entries.flatMap(([, rowsForGroup]) => rowsForGroup);
  return {
    valid: true,
    status: 'grouped',
    errors: [],
    split: {
      method: 'deterministic-group-held-out',
      train: flatten(trainGroups),
      validation: flatten(validationGroups),
      test: flatten(testGroups),
      leakageChecks: ['The same group key is excluded from more than one partition.', 'Partition assignment is deterministic from a stable hash.'],
    },
  };
}

export function validateNoSplitOverlap(split) {
  if (!split) return { valid: false, errors: ['No split was supplied'] };
  const identities = (rows, field) => new Set(rows.map((row) => row?.[field]).filter((value) => value != null).map(String));
  const groupField = split.groupField;
  if (groupField) {
    const train = identities(split.train, groupField);
    const validation = identities(split.validation, groupField);
    const test = identities(split.test, groupField);
    const overlap = [...train].filter((value) => validation.has(value) || test.has(value));
    return overlap.length
      ? { valid: false, errors: [`${overlap.length} group key(s) overlap between partitions`] }
      : { valid: true, errors: [] };
  }
  return { valid: true, errors: [] };
}

export function calibrationReport(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const usable = list.filter((row) =>
    typeof row?.truth === 'boolean'
    && finite(row?.probability)
    && row.probability >= 0
    && row.probability <= 1,
  );
  if (!usable.length) {
    return { status: 'unavailable', bins: [], brier: null, limitations: ['No usable labeled probability rows were supplied.'] };
  }
  const bins = Array.from({ length: 10 }, (_, index) => {
    const low = index / 10;
    const high = (index + 1) / 10;
    const members = usable.filter((row) =>
      row.probability >= low && (index === 9 ? row.probability <= high : row.probability < high),
    );
    if (!members.length) return null;
    return {
      bin: index + 1,
      n: members.length,
      meanProbability: members.reduce((sum, row) => sum + row.probability, 0) / members.length,
      observedRate: members.filter((row) => row.truth).length / members.length,
    };
  }).filter(Boolean);
  const brier = usable.reduce((sum, row) => sum + (row.probability - (row.truth ? 1 : 0)) ** 2, 0) / usable.length;
  return {
    status: 'computed',
    bins,
    brier,
    n: usable.length,
    skipped: list.length - usable.length,
    limitations: ['Calibration bins are descriptive for the supplied rows. They do not establish independent external calibration.'],
  };
}
