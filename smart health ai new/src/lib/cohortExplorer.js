/**
 * Synthetic cohort explorer — deterministic 2,000,000-record generator plus the
 * data-cleaning pipeline that produces the analytic set.
 *
 * WHAT THIS IS
 * Every record in this cohort is generated on demand from a seeded PRNG. The
 * cohort is never stored, never shipped, and never contains a real person.
 * Records are reproducible by index: `rawRecordAt(i, seed)` always returns the
 * same synthetic patient, which is what lets a 2M-record cohort be explored in
 * a browser without materialising it.
 *
 * WHAT IS AND IS NOT COMPUTED
 * The declared cohort size is COHORT_SIZE = 2,000,000 records. Cleaning
 * statistics are measured on a materialised sample (SAMPLE_SIZES below) and
 * then extrapolated to the full cohort. Extrapolated numbers are always
 * returned with `extrapolated: true` and an estimate flag so the UI can label
 * them; only the sample counts are exact. Scanning all two million records on
 * every keystroke would freeze the page, and pretending the extrapolation is
 * a census would be dishonest — so both limits are stated in the payload.
 *
 * CLEANING POLICY (deliberate, not cosmetic)
 * - Missing values are FLAGGED and retained, never silently imputed. A record
 *   can still enter the analytic set with `missingFields` listed on it.
 * - Outliers are ISOLATED, not deleted: the value is kept, a flag records which
 *   bound it broke, and it is excluded from reference-interval statistics.
 * - Formats are STANDARDISED: four different raw date conventions collapse to
 *   ISO 8601, and mixed units collapse to canonical units.
 * - Physiologically impossible values are DROPPED to quarantine with a reason.
 * - Duplicate synthetic MRNs keep the earliest record; later ones are flagged.
 */

import { calculateFib4, calculateApri } from './liverFibrosis.js';

export const COHORT_SIZE = 2_000_000;
export const COHORT_SEED = 20261101;
export const SAMPLE_SIZES = [5_000, 50_000, 200_000];
export const DEFAULT_SAMPLE_SIZE = 50_000;

/** Deterministic 32-bit PRNG. Same seed, same stream, every time. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Per-record PRNG so any single index can be regenerated independently. */
function rngFor(index, seed) {
  // Mix the index into the seed with an integer hash so adjacent records are
  // not correlated in an obvious way.
  let h = (index ^ seed) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  return mulberry32((h ^ (h >>> 15)) >>> 0);
}

const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
const between = (rnd, lo, hi) => lo + rnd() * (hi - lo);
const gauss = (rnd, mean, sd) => {
  // Box-Muller
  const u = Math.max(rnd(), 1e-9);
  const v = rnd();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const round = (v, dp = 1) => Number(v.toFixed(dp));

export const DATE_FORMATS = [
  { id: 'iso', label: 'ISO 8601 (YYYY-MM-DD)', weight: 0.46 },
  { id: 'dmy', label: 'DD/MM/YYYY (site A convention)', weight: 0.19 },
  { id: 'mdy', label: 'MM-DD-YYYY (site B convention)', weight: 0.17 },
  { id: 'text', label: 'DD Mon YYYY (free-text export)', weight: 0.18 },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n) => String(n).padStart(2, '0');

function formatDate(raw, fmt) {
  const { y, m, d } = raw;
  if (fmt === 'iso') return `${y}-${pad(m)}-${pad(d)}`;
  if (fmt === 'dmy') return `${pad(d)}/${pad(m)}/${y}`;
  if (fmt === 'mdy') return `${pad(m)}-${pad(d)}-${y}`;
  return `${pad(d)} ${MONTHS[m - 1]} ${y}`;
}

function parseDateToIso(text) {
  if (!text || typeof text !== 'string') return null;
  const s = text.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[1]}-${m[2]}`;
  m = /^(\d{2}) ([A-Za-z]{3}) (\d{4})$/.exec(s);
  if (m) {
    const idx = MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
    if (idx >= 0) return `${m[3]}-${pad(idx + 1)}-${m[1]}`;
  }
  return null;
}

export const SITES = [
  { id: 'SITE-A', label: 'Site A — teaching hospital, mixed units' },
  { id: 'SITE-B', label: 'Site B — community network, legacy EHR' },
  { id: 'SITE-C', label: 'Site C — research clinic, strict protocol' },
  { id: 'SITE-D', label: 'Site D — telehealth intake, sparse fields' },
];

export const SEXES = ['female', 'male', 'intersex', 'not_recorded'];

/** Canonical field definitions: unit, reference interval, and hard bounds. */
export const FIELDS = [
  { key: 'age', label: 'Age', unit: 'years', ref: [18, 90], hard: [0, 120], dp: 0 },
  { key: 'systolic', label: 'Systolic BP', unit: 'mmHg', ref: [90, 140], hard: [50, 300], dp: 0 },
  { key: 'diastolic', label: 'Diastolic BP', unit: 'mmHg', ref: [55, 90], hard: [25, 200], dp: 0 },
  { key: 'heartRate', label: 'Heart rate', unit: 'bpm', ref: [50, 100], hard: [20, 250], dp: 0 },
  { key: 'bmi', label: 'BMI', unit: 'kg/m²', ref: [18.5, 30], hard: [10, 80], dp: 1 },
  { key: 'ast', label: 'AST', unit: 'U/L', ref: [10, 40], hard: [1, 5000], dp: 0 },
  { key: 'alt', label: 'ALT', unit: 'U/L', ref: [7, 56], hard: [1, 5000], dp: 0 },
  { key: 'bilirubin', label: 'Total bilirubin', unit: 'mg/dL', ref: [0.2, 1.2], hard: [0.05, 40], dp: 2 },
  { key: 'albumin', label: 'Albumin', unit: 'g/dL', ref: [3.5, 5.2], hard: [0.5, 6.5], dp: 1 },
  { key: 'platelets', label: 'Platelets', unit: '×10⁹/L', ref: [150, 400], hard: [5, 1200], dp: 0 },
  { key: 'inr', label: 'INR', unit: 'ratio', ref: [0.8, 1.2], hard: [0.5, 8], dp: 2 },
  { key: 'creatinine', label: 'Creatinine', unit: 'mg/dL', ref: [0.6, 1.3], hard: [0.1, 20], dp: 2 },
  { key: 'hba1c', label: 'HbA1c', unit: '%', ref: [4.0, 5.6], hard: [3, 20], dp: 1 },
  { key: 'glucose', label: 'Fasting glucose', unit: 'mg/dL', ref: [70, 99], hard: [20, 900], dp: 0 },
];

export const FIELD_KEYS = FIELDS.map((f) => f.key);

/**
 * Build one RAW record exactly as a messy multi-site feed would deliver it:
 * mixed date formats, mixed units, empty strings, impossible values, repeats.
 */
export function rawRecordAt(index, seed = COHORT_SEED) {
  const rnd = rngFor(index, seed);
  const site = pick(rnd, SITES);
  // Latent severity drives correlated abnormality, so the cohort has structure
  // rather than being uniform noise.
  const sev = Math.min(1, Math.max(0, gauss(rnd, 0.28, 0.24)));

  const y = 2019 + Math.floor(rnd() * 7);
  const mo = 1 + Math.floor(rnd() * 12);
  const da = 1 + Math.floor(rnd() * 28);
  const fmtRoll = rnd();
  let acc = 0;
  let fmt = 'iso';
  for (const f of DATE_FORMATS) {
    acc += f.weight;
    if (fmtRoll <= acc) { fmt = f.id; break; }
  }

  // Sex arrives in whatever convention the site used: ~55% already canonical,
  // ~40% single-letter codes, ~3% free text, ~2% blank. Only the non-canonical
  // ones count as "standardised", so the flag stays meaningful.
  const sexRoll = rnd();
  let sexRaw;
  if (sexRoll < 0.02) sexRaw = '';
  else if (sexRoll < 0.05) sexRaw = pick(rnd, ['Woman', 'Man', 'X']);
  else if (sexRoll < 0.45) sexRaw = rnd() < 0.51 ? 'F' : 'M';
  else sexRaw = rnd() < 0.51 ? 'female' : 'male';

  const raw = {
    rowId: index,
    mrn: `MRN-${String(100000 + (index % 1_900_000)).padStart(7, '0')}`,
    site: site.id,
    recordedOn: formatDate({ y, m: mo, d: da }, fmt),
    rawDateFormat: fmt,
    sex: sexRaw,
    age: Math.round(gauss(rnd, 46 + 18 * sev, 14)),
    systolic: Math.round(gauss(rnd, 118 + 26 * sev, 15)),
    diastolic: Math.round(gauss(rnd, 74 + 12 * sev, 10)),
    heartRate: Math.round(gauss(rnd, 72 + 14 * sev, 12)),
    bmi: round(gauss(rnd, 24.6 + 7.5 * sev, 4.4), 1),
    ast: Math.round(gauss(rnd, 26 + 78 * sev * sev, 22)),
    alt: Math.round(gauss(rnd, 24 + 54 * sev * sev, 20)),
    bilirubin: round(gauss(rnd, 0.8 + 2.4 * sev * sev, 0.5), 2),
    albumin: round(gauss(rnd, 4.4 - 1.1 * sev, 0.4), 1),
    platelets: Math.round(gauss(rnd, 288 - 118 * sev, 62)),
    inr: round(gauss(rnd, 1.02 + 0.42 * sev, 0.14), 2),
    creatinine: round(gauss(rnd, 0.9 + 0.5 * sev, 0.28), 2),
    hba1c: round(gauss(rnd, 5.3 + 2.4 * sev, 0.9), 1),
    glucose: Math.round(gauss(rnd, 92 + 62 * sev, 22)),
    smoker: rnd() < 0.18 + 0.2 * sev ? 'yes' : 'no',
    diabetes: rnd() < 0.06 + 0.42 * sev ? 'yes' : 'no',
  };

  // ---- Inject the dirt a real multi-site feed contains ----

  // 1. Missing values: sparse-site records drop whole fields; others blank one.
  const blankChance = site.id === 'SITE-D' ? 0.42 : site.id === 'SITE-B' ? 0.16 : 0.07;
  for (const k of FIELD_KEYS) {
    if (rnd() < blankChance) raw[k] = rnd() < 0.5 ? '' : null;
  }
  if (rnd() < blankChance * 0.6) raw.sex = '';

  // 2. Unit heterogeneity: site A reports platelets absolute and albumin g/L;
  //    site B reports bilirubin in umol/L.
  if (site.id === 'SITE-A' && typeof raw.platelets === 'number') raw.platelets = raw.platelets * 1000;
  if (site.id === 'SITE-A' && typeof raw.albumin === 'number') raw.albumin = round(raw.albumin * 10, 0);
  if (site.id === 'SITE-B' && typeof raw.bilirubin === 'number') raw.bilirubin = round(raw.bilirubin * 17.1, 1);

  // 3. Outliers: a small tail of extreme-but-plausible values.
  if (rnd() < 0.012) raw.platelets = Math.round(between(rnd, 12, 44));
  if (rnd() < 0.008) raw.systolic = Math.round(between(rnd, 210, 280));
  if (rnd() < 0.006) raw.ast = Math.round(between(rnd, 900, 3200));
  if (rnd() < 0.005) raw.bmi = round(between(rnd, 52, 74), 1);

  // 4. Impossible values that must be quarantined, not cleaned.
  if (rnd() < 0.0018) raw.age = -Math.abs(raw.age ?? 40);
  if (rnd() < 0.0012) raw.heartRate = 0;
  if (rnd() < 0.0009) raw.creatinine = -1.4;

  // 5. Duplicate MRN: ~0.4% of rows repeat an earlier synthetic identifier.
  if (rnd() < 0.004) raw.mrn = `MRN-${String(100000 + ((index * 7) % 1_900_000)).padStart(7, '0')}`;

  return raw;
}

const toNumber = (v) => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const SEX_MAP = {
  f: 'female', female: 'female', w: 'female', woman: 'female',
  m: 'male', male: 'male', man: 'male',
  x: 'intersex', other: 'intersex', intersex: 'intersex',
};

/**
 * Run one raw record through the cleaning pipeline.
 * Returns { record, flags, dropped, duplicate } — the caller aggregates.
 */
export function cleanRecord(raw, seenMrns) {
  const flags = [];
  const missingFields = [];
  const standardisedFields = [];
  const isolatedOutliers = [];
  const hardViolations = [];

  // ---- Stage 1: format standardisation (dates, sex codes, units) ----
  const isoDate = parseDateToIso(raw.recordedOn);
  if (isoDate) {
    if (raw.rawDateFormat !== 'iso') standardisedFields.push('recordedOn');
  } else {
    missingFields.push('recordedOn');
  }

  const sexKey = String(raw.sex ?? '').trim().toLowerCase();
  const sex = SEX_MAP[sexKey] ?? null;
  if (!sex) missingFields.push('sex');
  else if (sexKey !== sex) standardisedFields.push('sex');

  // ---- Stage 2: unit harmonisation ----
  const site = raw.site;
  const harmonised = { ...raw };
  if (site === 'SITE-A') {
    const plt = toNumber(harmonised.platelets);
    if (plt != null && plt > 1500) { harmonised.platelets = Math.round(plt / 1000); standardisedFields.push('platelets'); }
    const alb = toNumber(harmonised.albumin);
    if (alb != null && alb > 6) { harmonised.albumin = round(alb / 10, 1); standardisedFields.push('albumin'); }
  }
  if (site === 'SITE-B') {
    const bil = toNumber(harmonised.bilirubin);
    if (bil != null && bil > 40) { harmonised.bilirubin = round(bil / 17.1, 2); standardisedFields.push('bilirubin'); }
  }

  // ---- Stage 3: missing-value flagging (never imputed) ----
  const numeric = {};
  for (const f of FIELDS) {
    const v = toNumber(harmonised[f.key]);
    if (v == null) missingFields.push(f.key);
    else numeric[f.key] = v;
  }

  // ---- Stage 4: hard-bound check → quarantine ----
  for (const f of FIELDS) {
    const v = numeric[f.key];
    if (v == null) continue;
    if (v < f.hard[0] || v > f.hard[1]) {
      hardViolations.push({ field: f.key, value: v, bound: f.hard });
    }
  }

  // ---- Stage 5: outlier isolation (kept, excluded from reference stats) ----
  for (const f of FIELDS) {
    const v = numeric[f.key];
    if (v == null) continue;
    if (hardViolations.some((h) => h.field === f.key)) continue;
    if (v < f.ref[0] || v > f.ref[1]) {
      isolatedOutliers.push({
        field: f.key,
        value: v,
        side: v > f.ref[1] ? 'above' : 'below',
        ref: f.ref,
      });
    }
  }

  // ---- Stage 6: duplicate resolution ----
  const mrn = String(raw.mrn ?? '');
  const duplicate = seenMrns ? seenMrns.has(mrn) : false;
  if (seenMrns) seenMrns.add(mrn);

  if (missingFields.length) flags.push('missing_values');
  if (isolatedOutliers.length) flags.push('outlier_isolated');
  if (standardisedFields.length) flags.push('format_standardised');
  if (hardViolations.length) flags.push('invalid_value');
  if (duplicate) flags.push('duplicate_mrn');

  // ---- Derived indices (only when every input is present) ----
  const liverInputs = {
    age: numeric.age,
    ast: numeric.ast,
    alt: numeric.alt,
    platelets: numeric.platelets,
  };
  const fib4 = calculateFib4(liverInputs);
  const apri = calculateApri(liverInputs);

  const record = {
    rowId: raw.rowId,
    mrn,
    site,
    recordedOn: isoDate,
    sex,
    ...numeric,
    fib4: fib4.value,
    fib4Band: fib4.value == null ? 'insufficient inputs' : fib4.band,
    apri: apri.value,
    apriBand: apri.value == null ? 'insufficient inputs' : apri.band,
    smoker: raw.smoker === 'yes' ? 'yes' : raw.smoker === 'no' ? 'no' : null,
    diabetes: raw.diabetes === 'yes' ? 'yes' : raw.diabetes === 'no' ? 'no' : null,
    missingFields: [...new Set(missingFields)],
    standardisedFields: [...new Set(standardisedFields)],
    isolatedOutliers,
    hardViolations,
    flags: [...new Set(flags)],
  };

  return {
    record,
    flags: record.flags,
    duplicate,
    dropped: hardViolations.length > 0,
    dropReason: hardViolations.length
      ? `outside physiological bounds: ${hardViolations.map((h) => `${h.field}=${h.value}`).join(', ')}`
      : null,
  };
}

/**
 * Materialise and clean `size` records. Returns exact counts for the sample and
 * extrapolated counts for the declared 2M cohort.
 */
export function runCleaningPipeline({ size = DEFAULT_SAMPLE_SIZE, seed = COHORT_SEED } = {}) {
  const n = Math.max(1, Math.min(size, COHORT_SIZE));
  const seen = new Set();
  const flagCounts = {
    missing_values: 0,
    outlier_isolated: 0,
    format_standardised: 0,
    invalid_value: 0,
    duplicate_mrn: 0,
    clean: 0,
  };
  const missingByField = Object.fromEntries([...FIELD_KEYS, 'sex', 'recordedOn'].map((k) => [k, 0]));
  const outlierByField = Object.fromEntries(FIELD_KEYS.map((k) => [k, 0]));
  const dateFormatCounts = Object.fromEntries(DATE_FORMATS.map((f) => [f.id, 0]));
  const siteCounts = Object.fromEntries(SITES.map((s) => [s.id, 0]));
  const standardisedCounts = { date: 0, sex: 0, platelets: 0, albumin: 0, bilirubin: 0 };
  const fib4Bands = { low: 0, indeterminate: 0, high: 0, insufficient: 0 };
  const dropReasons = {};

  let analytic = 0;
  let quarantined = 0;
  let duplicates = 0;
  const sample = [];

  for (let i = 0; i < n; i += 1) {
    const raw = rawRecordAt(i, seed);
    dateFormatCounts[raw.rawDateFormat] = (dateFormatCounts[raw.rawDateFormat] ?? 0) + 1;
    siteCounts[raw.site] = (siteCounts[raw.site] ?? 0) + 1;
    const out = cleanRecord(raw, seen);
    const { record } = out;

    for (const f of out.flags) flagCounts[f] = (flagCounts[f] ?? 0) + 1;
    if (!out.flags.length) flagCounts.clean += 1;
    for (const m of record.missingFields) missingByField[m] = (missingByField[m] ?? 0) + 1;
    for (const o of record.isolatedOutliers) outlierByField[o.field] = (outlierByField[o.field] ?? 0) + 1;
    for (const s of record.standardisedFields) {
      if (s in standardisedCounts) standardisedCounts[s] += 1;
    }
    if (record.fib4Band === 'insufficient inputs') fib4Bands.insufficient += 1;
    else if (/Low risk/.test(record.fib4Band)) fib4Bands.low += 1;
    else if (/Indeterminate/.test(record.fib4Band)) fib4Bands.indeterminate += 1;
    else fib4Bands.high += 1;

    if (out.dropped) {
      quarantined += 1;
      const key = out.dropReason.split(':')[0];
      dropReasons[key] = (dropReasons[key] ?? 0) + 1;
    } else {
      analytic += 1;
      if (out.duplicate) duplicates += 1;
    }
    if (sample.length < 400) {
      sample.push({ ...record, quarantined: out.dropped, dropReason: out.dropReason });
    }
  }

  const scale = COHORT_SIZE / n;
  const extrapolate = (v) => Math.round(v * scale);

  return {
    cohortSize: COHORT_SIZE,
    sampleSize: n,
    seed,
    generatedAt: null,
    exact: { analytic, quarantined, duplicates, flagCounts, missingByField, outlierByField, dateFormatCounts, siteCounts, standardisedCounts, fib4Bands },
    extrapolated: {
      analytic: extrapolate(analytic),
      quarantined: extrapolate(quarantined),
      duplicates: extrapolate(duplicates),
      flagCounts: Object.fromEntries(Object.entries(flagCounts).map(([k, v]) => [k, extrapolate(v)])),
    },
    extrapolatedFlag: true,
    dropReasons,
    sample,
    rates: {
      analyticPct: round((analytic / n) * 100, 3),
      quarantinedPct: round((quarantined / n) * 100, 3),
      cleanPct: round((flagCounts.clean / n) * 100, 3),
      missingPct: round((flagCounts.missing_values / n) * 100, 3),
      outlierPct: round((flagCounts.outlier_isolated / n) * 100, 3),
      standardisedPct: round((flagCounts.format_standardised / n) * 100, 3),
      duplicatePct: round((flagCounts.duplicate_mrn / n) * 100, 3),
    },
    policy: CLEANING_POLICY,
  };
}

export const CLEANING_POLICY = [
  {
    stage: 'Format standardisation',
    rule: 'Four raw date conventions (ISO, DD/MM/YYYY, MM-DD-YYYY, DD Mon YYYY) collapse to ISO 8601. Sex codes F/M/X and free text collapse to female/male/intersex. Mixed units (platelets absolute vs ×10⁹/L, albumin g/L vs g/dL, bilirubin µmol/L vs mg/dL) collapse to canonical units.',
    action: 'Rewritten in place, original retained in the flag list.',
  },
  {
    stage: 'Missing-value flagging',
    rule: 'Any null, empty string or non-numeric cell is recorded in `missingFields`.',
    action: 'FLAGGED AND RETAINED. Never imputed, never mean-filled, never dropped for missingness alone.',
  },
  {
    stage: 'Outlier isolation',
    rule: 'A value outside the field reference interval but inside physiological hard bounds is isolated.',
    action: 'KEPT in the analytic set, excluded from reference-interval statistics, listed in `isolatedOutliers`. Not deleted — in hepatology the extreme tail is the signal.',
  },
  {
    stage: 'Invalid-value quarantine',
    rule: 'A value outside physiological hard bounds (negative age, zero heart rate, negative creatinine) cannot be rescued by any transformation.',
    action: 'DROPPED to quarantine with an explicit reason string. Counted, never silently discarded.',
  },
  {
    stage: 'Duplicate resolution',
    rule: 'Repeated synthetic MRN within the materialised window.',
    action: 'Earliest record kept; later ones flagged `duplicate_mrn` and retained for audit rather than deleted.',
  },
];
