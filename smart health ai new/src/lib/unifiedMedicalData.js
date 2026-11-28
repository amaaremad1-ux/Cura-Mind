export const MEDICAL_ENTITY_TYPES = Object.freeze({
  LAB: 'lab',
  VITAL: 'vital',
  DIAGNOSIS: 'diagnosis',
  MEDICATION: 'medication',
  IMAGING: 'imaging',
  GENOMIC: 'genomic',
  REPORT: 'report',
  OBSERVATION: 'observation',
});

export const SOURCE_CLASSES = Object.freeze({
  REAL_USER: 'real-user',
  RESEARCH_DATASET: 'research-dataset',
  SYNTHETIC_DEMO: 'synthetic-demo',
  UNSPECIFIED: 'unspecified',
});

export const UNIFIED_DATA_SCHEMA_VERSION = '1.0.0';

const ENTITY_IDS = new Set(Object.values(MEDICAL_ENTITY_TYPES));
const SOURCE_IDS = new Set(Object.values(SOURCE_CLASSES));

function finiteNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function text(value, fallback = null) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed || fallback;
}

export function normalizeMedicalEntity(input = {}) {
  const type = text(input.type)?.toLowerCase();
  if (!ENTITY_IDS.has(type)) {
    return {
      valid: false,
      errors: ['Unsupported or missing medical entity type'],
      entity: null,
    };
  }

  const sourceClass = SOURCE_IDS.has(input.sourceClass)
    ? input.sourceClass
    : SOURCE_CLASSES.UNSPECIFIED;
  const observedAt = text(input.observedAt ?? input.date);
  const errors = [];
  if (!text(input.subjectId)) errors.push('Subject reference is missing');
  if (!text(input.code) && !text(input.name) && !text(input.label)) {
    errors.push('Entity code or display name is missing');
  }
  if (sourceClass === SOURCE_CLASSES.UNSPECIFIED) {
    errors.push('Source data class is unspecified');
  }
  if (sourceClass !== SOURCE_CLASSES.SYNTHETIC_DEMO && !text(input.source)) {
    errors.push('Source provenance is missing');
  }

  const entity = {
    schemaVersion: UNIFIED_DATA_SCHEMA_VERSION,
    id: text(input.id),
    type,
    subjectId: text(input.subjectId),
    code: text(input.code),
    name: text(input.name ?? input.label),
    value: finiteNumber(input.value),
    valueText: text(input.valueText),
    unit: text(input.unit),
    observedAt,
    recordedAt: text(input.recordedAt),
    source: text(input.source, 'Source not stated'),
    sourceClass,
    sourceReference: text(input.sourceReference),
    interpretation: text(input.interpretation),
    provenance: input.provenance && typeof input.provenance === 'object'
      ? { ...input.provenance }
      : {},
  };

  return { valid: errors.length === 0, errors, entity };
}

export function normalizeLabRecord(input = {}) {
  return normalizeMedicalEntity({
    ...input,
    type: MEDICAL_ENTITY_TYPES.LAB,
  });
}

export function normalizeVitalRecord(input = {}) {
  return normalizeMedicalEntity({
    ...input,
    type: MEDICAL_ENTITY_TYPES.VITAL,
  });
}

export function normalizeGenomicRecord(input = {}) {
  return normalizeMedicalEntity({
    ...input,
    type: MEDICAL_ENTITY_TYPES.GENOMIC,
  });
}

/**
 * Units recognised by the local quality checks.
 *
 * This is deliberately a closed list rather than a guess: a unit that is not
 * listed is reported as unrecognised instead of being silently accepted or
 * converted. The list covers the common SI and conventional units used by the
 * local lab, vital and genomic entry forms; it is not a terminology server.
 */
export const KNOWN_UNITS = Object.freeze([
  '%', 'mg/dl', 'mmol/l', 'g/dl', 'g/l', 'u/l', 'iu/l', 'miu/l', 'miu/ml',
  'ng/ml', 'pg/ml', 'ng/dl', 'mmol/mol', 'meq/l', 'mmol/kg', 'mosm/kg',
  'kg/m2', 'mmhg', 'kpa', 'bpm', '/min', '1/min', 'c', '°c', 'cm', 'mm', 'm',
  'kg', 'g', 'lb', 'ml', 'l', 'ml/min', 'ml/min/1.73m2', 'ratio', 'index',
  'score', 'points', 's', 'ms', 'hz', 'mg', 'ug', 'ng', 'pg', 'mmol', 'umol',
  'nmol', 'pmol', 'iu', 'u', 'cells/ul', '10^9/l', '10^12/l', 'x10^9/l',
  'x10^12/l', 'fl', 'copies/ml', 'log10', 'years', 'year', 'yrs', 'mcg',
  'meq', 'units', 'u/ml', 'mm/hr', 'sec', 'min', 'h', 'hours', 'kg/m²',
]);

const KNOWN_UNIT_SET = new Set(KNOWN_UNITS.map((unit) => unit.toLowerCase()));

const MEASUREMENT_TYPES = new Set([
  MEDICAL_ENTITY_TYPES.LAB,
  MEDICAL_ENTITY_TYPES.VITAL,
]);

const NON_NEGATIVE_ANALYTES =
  /glucose|cholesterol|hdl|ldl|triglycer|alt\b|ast\b|creatinine|hemoglobin|haemoglobin|platelet|wbc|rbc|psa|hba1c|sodium|potassium|chloride|bicarbonate|\bbun\b|albumin|bilirubin|insulin|\bcrp\b|ferritin|hematocrit|haematocrit/i;

/** Lower-case, remove spaces and normalise micro signs for comparison. */
export function normalizeUnit(unit) {
  if (typeof unit !== 'string') return null;
  const normalized = unit
    .trim()
    .toLowerCase()
    .replace(/[µμ]/g, 'u')
    .replace(/\s+/g, '');
  return normalized || null;
}

function dayKey(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

function fullTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function entityLabel(record, fallback = 'unidentified record') {
  return text(record?.name) || text(record?.code) || text(record?.id) || fallback;
}

/**
 * Transparent data-quality report over canonical medical entities.
 *
 * Every dimension is scored over the same denominator (the supplied record
 * count) so a partial record cannot inflate one dimension by failing another.
 * Findings are strings with no clinical interpretation; conflicts are reported
 * as unresolved rather than choosing a winner.
 */
export function dataQualityScorecard(records = []) {
  const list = Array.isArray(records) ? records : [];
  const checks = {
    completeness: { passed: 0, total: list.length, findings: [] },
    sourceReliability: { passed: 0, total: list.length, findings: [] },
    temporalValidity: { passed: 0, total: list.length, findings: [] },
    schemaIntegrity: { passed: 0, total: list.length, findings: [] },
  };
  const missingDates = [];
  const missingUnits = [];
  const unknownUnits = [];
  const invalidValues = [];
  const suspiciousDates = [];
  const duplicateGroups = new Map();
  const conflictGroups = new Map();
  const now = Date.now();

  for (const record of list) {
    const raw = record && typeof record === 'object' ? record : {};
    const label = entityLabel(raw);
    const normalization = normalizeMedicalEntity(raw);
    const entity = normalization.entity;
    const type = entity?.type ?? String(raw.type || '').toLowerCase();
    const isMeasurement = MEASUREMENT_TYPES.has(type);
    const normalizedUnit = normalizeUnit(entity?.unit ?? raw.unit);
    const numericValue = finiteNumber(raw.value);
    const rawHasValue = raw.value !== undefined && raw.value !== null && raw.value !== '';

    // --- completeness ------------------------------------------------------
    let complete = normalization.valid;
    if (!text(raw.subjectId)) {
      complete = false;
      checks.completeness.findings.push(`Subject reference is missing for ${label}`);
    }
    if (!text(raw.name) && !text(raw.code) && !text(raw.label)) {
      complete = false;
      checks.completeness.findings.push(`Name or code is missing for ${label}`);
    }
    if (isMeasurement && numericValue !== null && !normalizedUnit) {
      complete = false;
      missingUnits.push({ id: entity?.id ?? null, name: label, type });
      checks.completeness.findings.push(`Unit is missing for numeric ${label}`);
    }
    if (complete) checks.completeness.passed += 1;

    // --- source reliability ------------------------------------------------
    const sourceClass = entity?.sourceClass ?? raw.sourceClass;
    const sourceOk =
      Boolean(entity) &&
      sourceClass !== SOURCE_CLASSES.UNSPECIFIED &&
      (sourceClass === SOURCE_CLASSES.SYNTHETIC_DEMO || Boolean(text(raw.source)));
    if (sourceOk) {
      checks.sourceReliability.passed += 1;
    } else {
      checks.sourceReliability.findings.push(
        `Source class or provenance is missing for ${label}`,
      );
    }

    // --- schema integrity --------------------------------------------------
    const hasIdentity = Boolean(entity) && Boolean(entity.name || entity.code) && Boolean(entity.subjectId);
    if (hasIdentity && !normalization.errors.some((error) => /Unsupported/i.test(error))) {
      checks.schemaIntegrity.passed += 1;
    } else {
      for (const error of normalization.errors) {
        checks.schemaIntegrity.findings.push(`${label}: ${error}`);
      }
      if (!entity) checks.schemaIntegrity.findings.push(`Unsupported or missing medical entity type for ${label}`);
      if (entity && !(entity.name || entity.code)) {
        checks.schemaIntegrity.findings.push(`Entity name or code is missing for ${label}`);
      }
      if (entity && !entity.subjectId) {
        checks.schemaIntegrity.findings.push(`Subject reference is missing for ${label}`);
      }
    }

    // --- temporal validity -------------------------------------------------
    const observed = fullTimestamp(raw.observedAt ?? raw.date);
    const recorded = fullTimestamp(raw.recordedAt ?? raw.createdAt ?? raw.uploadedAt);
    let temporalOk = true;
    if (raw.observedAt == null && raw.date == null) {
      temporalOk = false;
      missingDates.push({ id: entity?.id ?? null, name: label, type });
      checks.temporalValidity.findings.push(`Observation date is missing for ${label}`);
    } else if (observed === null) {
      temporalOk = false;
      suspiciousDates.push({ id: entity?.id ?? null, name: label, issue: 'invalid-date', observedAt: raw.observedAt ?? raw.date });
      checks.temporalValidity.findings.push(`Invalid observed date for ${label}`);
    } else {
      const year = new Date(observed).getUTCFullYear();
      if (year < 1900) {
        temporalOk = false;
        suspiciousDates.push({ id: entity?.id ?? null, name: label, issue: 'before-1900', observedAt: raw.observedAt ?? raw.date });
        checks.temporalValidity.findings.push(`Observed date is before 1900 for ${label}`);
      }
      if (observed > now + 24 * 60 * 60 * 1000) {
        temporalOk = false;
        suspiciousDates.push({ id: entity?.id ?? null, name: label, issue: 'future-date', observedAt: raw.observedAt ?? raw.date });
        checks.temporalValidity.findings.push(`Observed date is in the future for ${label}`);
      }
      if (recorded !== null && observed > recorded + 24 * 60 * 60 * 1000) {
        temporalOk = false;
        suspiciousDates.push({ id: entity?.id ?? null, name: label, issue: 'observed-after-recorded', observedAt: raw.observedAt ?? raw.date, recordedAt: raw.recordedAt ?? raw.createdAt ?? raw.uploadedAt });
        checks.temporalValidity.findings.push(`Observation date is later than the recording date for ${label}`);
      }
    }
    if (temporalOk) checks.temporalValidity.passed += 1;

    // --- value validity ----------------------------------------------------
    if (rawHasValue && numericValue === null && !text(raw.valueText)) {
      invalidValues.push({ id: entity?.id ?? null, name: label, value: raw.value, reason: 'not-a-number' });
    } else if (
      numericValue !== null &&
      numericValue < 0 &&
      isMeasurement &&
      NON_NEGATIVE_ANALYTES.test(label)
    ) {
      invalidValues.push({ id: entity?.id ?? null, name: label, value: numericValue, reason: 'negative-for-analyte' });
    }

    // --- unit recognition --------------------------------------------------
    if (isMeasurement && normalizedUnit && !KNOWN_UNIT_SET.has(normalizedUnit)) {
      unknownUnits.push({ id: entity?.id ?? null, name: label, unit: raw.unit ?? entity?.unit });
    }

    // --- duplicate and conflict grouping ----------------------------------
    if (isMeasurement && numericValue !== null) {
      const nameKey = label.trim().toLowerCase();
      const day = dayKey(raw.observedAt ?? raw.date);
      const unitKey = normalizedUnit ?? '';
      if (day) {
        const duplicateKey = [type, nameKey, day, numericValue, unitKey, text(raw.source) ?? ''].join('|');
        duplicateGroups.set(duplicateKey, [
          ...(duplicateGroups.get(duplicateKey) ?? []),
          { id: entity?.id ?? null, name: label, day, value: numericValue, unit: raw.unit ?? null },
        ]);

        const conflictKey = [type, nameKey, day, unitKey].join('|');
        conflictGroups.set(conflictKey, [
          ...(conflictGroups.get(conflictKey) ?? []),
          { id: entity?.id ?? null, name: label, day, value: numericValue, unit: raw.unit ?? null },
        ]);
      }
    }
  }

  const duplicates = [...duplicateGroups.values()]
    .filter((group) => group.length > 1)
    .map((group) => ({
      type: 'duplicate-observation',
      name: group[0].name,
      day: group[0].day,
      value: group[0].value,
      unit: group[0].unit,
      count: group.length,
      ids: group.map((item) => item.id).filter(Boolean),
      resolution: 'review-required',
    }));

  const conflicts = [...conflictGroups.values()]
    .filter((group) => new Set(group.map((item) => item.value)).size > 1)
    .map((group) => ({
      type: 'same-day-conflict',
      name: group[0].name,
      day: group[0].day,
      unit: group[0].unit,
      values: [...new Set(group.map((item) => item.value))],
      ids: group.map((item) => item.id).filter(Boolean),
      resolution: 'unresolved',
      note: 'No value was chosen. Both records are retained for human review.',
    }));

  function percentage(check) {
    return check.total === 0 ? 0 : Math.round((check.passed / check.total) * 100);
  }

  return {
    recordCount: list.length,
    dimensions: Object.fromEntries(
      Object.entries(checks).map(([name, check]) => [
        name,
        {
          score: percentage(check),
          passed: check.passed,
          total: check.total,
          findings: [...new Set(check.findings)],
        },
      ]),
    ),
    summary: {
      recordsWithDates: checks.temporalValidity.passed,
      recordsMissingDates: missingDates.length,
      recordsMissingUnits: missingUnits.length,
      recordsWithUnknownUnits: unknownUnits.length,
      duplicateObservations: duplicates.length,
      conflictingObservations: conflicts.length,
      invalidValues: invalidValues.length,
      suspiciousDates: suspiciousDates.length,
    },
    missingDates,
    missingUnits,
    unknownUnits,
    invalidValues,
    suspiciousDates,
    duplicates,
    conflicts,
    method:
      'Four dimensions are scored over the same record count: completeness (required fields and measurement units), source reliability (declared class and provenance), temporal validity (parseable, plausible observation dates), and schema integrity (supported type and required identifiers). Duplicate and conflict groups are computed from type, name, day and unit.',
    limitations: [
      'This is a local structural quality check, not a clinical validation of any value.',
      'Unrecognised units are flagged, not converted. No unit conversion is performed.',
      'Same-day conflicts are reported as unresolved; no record is preferred.',
      'Missing data is reported, never imputed.',
      'The check does not verify the source document, the laboratory method or the reference range.',
    ],
  };
}
