const terminology = [
  {
    code: 'glucose',
    name: 'Glucose',
    aliases: ['glucose', 'blood glucose', 'fasting glucose', 'glucose fasting', 'glucose (fasting)', 'fasting blood glucose', 'blood sugar'],
    units: ['mg/dL', 'mmol/L'],
  },
  {
    code: 'hba1c',
    name: 'HbA1c',
    aliases: ['a1c', 'hba1c', 'hb a1c', 'hemoglobin a1c', 'haemoglobin a1c', 'glycated hemoglobin'],
    units: ['%', 'mmol/mol'],
  },
  {
    code: 'total-cholesterol',
    name: 'Total cholesterol',
    aliases: ['total cholesterol', 'cholesterol total'],
    units: ['mg/dL', 'mmol/L'],
  },
  {
    code: 'ldl-cholesterol',
    name: 'LDL cholesterol',
    aliases: ['ldl', 'ldl cholesterol', 'low density lipoprotein'],
    units: ['mg/dL', 'mmol/L'],
  },
  {
    code: 'hdl-cholesterol',
    name: 'HDL cholesterol',
    aliases: ['hdl', 'hdl cholesterol', 'high density lipoprotein'],
    units: ['mg/dL', 'mmol/L'],
  },
  {
    code: 'triglycerides',
    name: 'Triglycerides',
    aliases: ['triglyceride', 'triglycerides', 'trigs'],
    units: ['mg/dL', 'mmol/L'],
  },
  {
    code: 'creatinine',
    name: 'Creatinine',
    aliases: ['creatinine', 'serum creatinine'],
    units: ['mg/dL', 'µmol/L', 'umol/L'],
  },
  {
    code: 'tsh',
    name: 'TSH',
    aliases: ['tsh', 'thyroid stimulating hormone', 'thyrotropin'],
    units: ['mIU/L', 'µIU/mL', 'uIU/mL'],
  },
  {
    code: 'sodium',
    name: 'Sodium',
    aliases: ['sodium', 'serum sodium', 'na'],
    units: ['mmol/L', 'mEq/L'],
  },
  {
    code: 'potassium',
    name: 'Potassium',
    aliases: ['potassium', 'serum potassium', 'k'],
    units: ['mmol/L', 'mEq/L'],
  },
  {
    code: 'hemoglobin',
    name: 'Hemoglobin',
    aliases: ['hemoglobin', 'haemoglobin', 'hgb', 'hb'],
    units: ['g/dL', 'g/L'],
  },
  {
    code: 'hematocrit',
    name: 'Hematocrit',
    aliases: ['hematocrit', 'haematocrit', 'hct'],
    units: ['%', 'L/L'],
  },
  {
    code: 'white-blood-cell-count',
    name: 'White blood cell count',
    aliases: ['wbc', 'white blood cell count', 'white blood cells', 'leukocytes'],
    units: ['K/µL', '10^3/µL', '10^9/L', 'cells/µL'],
  },
  {
    code: 'platelet-count',
    name: 'Platelet count',
    aliases: ['platelet count', 'platelets', 'plt'],
    units: ['K/µL', '10^3/µL', '10^9/L', 'cells/µL'],
  },
];

const fold = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const unitAliases = new Map([
  ['mg/dl', 'mg/dL'],
  ['g/dl', 'g/dL'],
  ['g/l', 'g/L'],
  ['mmol/l', 'mmol/L'],
  ['mol/l', 'mol/L'],
  ['meq/l', 'mEq/L'],
  ['mmol/mol', 'mmol/mol'],
  ['u/l', 'U/L'],
  ['iu/l', 'IU/L'],
  ['ng/ml', 'ng/mL'],
  ['ug/l', 'µg/L'],
  ['µg/l', 'µg/L'],
  ['pg/ml', 'pg/mL'],
  ['fl', 'fL'],
  ['pl', 'pL'],
  ['k/µl', 'K/µL'],
  ['k/ul', 'K/µL'],
  ['10^3/µl', '10^3/µL'],
  ['10^3/ul', '10^3/µL'],
  ['10^9/l', '10^9/L'],
  ['cells/µl', 'cells/µL'],
  ['cells/ul', 'cells/µL'],
  ['mm/hg', 'mmHg'],
  ['mmhg', 'mmHg'],
  ['kg/m²', 'kg/m²'],
  ['kg/m2', 'kg/m²'],
  ['ng/dl', 'ng/dL'],
  ['miu/l', 'mIU/L'],
  ['µiu/ml', 'µIU/mL'],
  ['uiu/ml', 'µIU/mL'],
  ['l/l', 'L/L'],
  ['%', '%'],
]);

function mapTerminology(name) {
  const key = fold(name);
  return terminology.find((entry) => entry.aliases.some((alias) => fold(alias) === key)) || null;
}

function normalizeUnit(unit) {
  if (!unit) return null;
  const compact = String(unit).trim().replace(/\s+/g, '');
  return unitAliases.get(compact.toLowerCase()) || compact;
}

export function normalizeLabObservation(record = {}) {
  const originalName = String(record.originalName || record.name || record.analyte || record.test || '').trim();
  const mapping = mapTerminology(originalName);
  const originalUnit = record.originalUnit ?? record.unit ?? null;
  const unit = normalizeUnit(record.unit ?? originalUnit);
  const unitStatus = !mapping
    ? 'unclassified'
    : !unit
      ? 'missing'
      : mapping.units.includes(unit)
        ? 'compatible'
        : 'incompatible';
  return {
    ...record,
    originalName,
    name: mapping?.name || originalName,
    canonicalName: mapping?.name || originalName || null,
    code: mapping?.code || record.code || null,
    canonicalCode: mapping?.code || null,
    unit,
    originalUnit,
    unitStatus,
    provenance: {
      ...(record.provenance && typeof record.provenance === 'object' ? record.provenance : {}),
      originalName,
      originalUnit,
      terminologyMapping: mapping ? 'exact local alias mapping' : 'unmapped name preserved',
      unitNormalization: record.unitCorrectedByReviewer
        ? `reviewer corrected unit to ${unit || 'not supplied'}; original unit retained; no conversion`
        : unit && originalUnit !== unit ? 'spelling/case normalized; no conversion' : 'no conversion',
    },
  };
}

export function flagReferenceRange(value, range) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || typeof range !== 'string' || !range.trim()) return null;
  const interval = range.trim().match(/^\s*(-?\d+(?:\.\d+)?)\s*[-–—]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (interval) {
    const low = Number(interval[1]);
    const high = Number(interval[2]);
    if (low > high) return null;
    if (numericValue < low) return 'below source-provided reference range';
    if (numericValue > high) return 'above source-provided reference range';
    return 'within source-provided reference range';
  }
  const bound = range.trim().match(/^\s*(<=|>=|<|>)\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!bound) return null;
  const limit = Number(bound[2]);
  if (bound[1] === '<') return numericValue < limit ? 'within source-provided reference range' : 'above source-provided reference range';
  if (bound[1] === '<=') return numericValue <= limit ? 'within source-provided reference range' : 'above source-provided reference range';
  if (bound[1] === '>') return numericValue > limit ? 'within source-provided reference range' : 'below source-provided reference range';
  return numericValue >= limit ? 'within source-provided reference range' : 'below source-provided reference range';
}

function parsedDay(value) {
  const time = Date.parse(value || '');
  return Number.isNaN(time) ? null : new Date(time).toISOString().slice(0, 10);
}

function groupBy(records, keyOf) {
  const groups = new Map();
  for (const record of records) {
    const key = keyOf(record);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) || []), record]);
  }
  return [...groups.values()];
}

export function reconcileLabObservations(records = []) {
  const normalized = records.map(normalizeLabObservation);
  const identifiable = normalized.filter((record) => record.canonicalCode && record.value != null && parsedDay(record.observedAt || record.date));
  const sameSeries = (record) => [
    record.subjectId || '',
    record.canonicalCode,
    parsedDay(record.observedAt || record.date),
  ].join('|');
  const sameValueKey = (record) => [
    sameSeries(record),
    String(record.unit || '').toLowerCase(),
    String(record.value),
  ].join('|');
  const sameUnitGroups = groupBy(identifiable, (record) => [
    sameSeries(record),
    String(record.unit || '').toLowerCase(),
  ].join('|'));
  const duplicates = groupBy(identifiable, sameValueKey)
    .filter((group) => group.length > 1)
    .map((recordsInGroup) => ({
      name: recordsInGroup[0].canonicalName,
      date: parsedDay(recordsInGroup[0].observedAt || recordsInGroup[0].date),
      unit: recordsInGroup[0].unit || null,
      value: recordsInGroup[0].value,
      records: recordsInGroup,
      resolution: 'unreviewed duplicate candidate',
    }));
  const conflicts = sameUnitGroups
    .filter((group) => new Set(group.map((record) => record.value)).size > 1)
    .map((recordsInGroup) => ({
      name: recordsInGroup[0].canonicalName,
      date: parsedDay(recordsInGroup[0].observedAt || recordsInGroup[0].date),
      unit: recordsInGroup[0].unit || null,
      records: recordsInGroup,
      resolution: 'unresolved; all values preserved',
    }));
  const incompatibleUnits = normalized
    .filter((record) => record.canonicalCode && record.unitStatus === 'incompatible')
    .map((record) => ({
      name: record.canonicalName,
      unit: record.unit,
      record,
      resolution: 'unit retained without conversion; requires review',
    }));
  const mixedUnits = groupBy(identifiable, sameSeries)
    .filter((group) => new Set(group.map((record) => record.unit || '')).size > 1)
    .map((recordsInGroup) => ({
      name: recordsInGroup[0].canonicalName,
      date: parsedDay(recordsInGroup[0].observedAt || recordsInGroup[0].date),
      units: [...new Set(recordsInGroup.map((record) => record.unit || 'not supplied'))],
      records: recordsInGroup,
      resolution: 'no unit conversion performed; results kept in separate series',
    }));
  return { duplicates, conflicts, incompatibleUnits, mixedUnits };
}
