import { useMemo, useState } from 'react';
import { useRole } from '../context/RoleContext.jsx';
import {
  Bar,
  DataTable,
  Grid,
  PageShell,
  SectionCard,
  StatCard,
  StatusBadge,
} from '../components/ux/UxKit.jsx';

/* ============================================================================
 * Synthetic cohort engine — deterministic rare-disease cohort generator with
 * real population-genetics and privacy mathematics.
 *
 *   • Hash-based PRNG: every field is a pure function of (seed, recordIndex,
 *     salt), so the cohort is reproducible, parallelisable and free of any
 *     mutable generator state.
 *   • Wright's inbreeding coefficient F shifts genotype proportions away from
 *     Hardy–Weinberg equilibrium; a χ² goodness-of-fit (Wilson–Hilferty p)
 *     detects it and F̂ = 1 − H_obs / H_exp is re-estimated from the sample.
 *   • Wilson score intervals for comorbidity prevalence.
 *   • k-anonymity / l-diversity over the quasi-identifier tuple, plus a
 *     Laplace-mechanism differential-privacy publish step (Δf = range/n).
 * ========================================================================== */

const SITES = [
  { name: 'Cairo University Rare Disease Unit', w: 0.28 },
  { name: 'Berlin Charité — lysosomal clinic', w: 0.22 },
  { name: 'Toronto SickKids metabolic service', w: 0.16 },
  { name: 'São Paulo UNIFESP genetic centre', w: 0.14 },
  { name: 'Osaka National Hospital', w: 0.12 },
  { name: 'Rural tele-genetics node (multi-site)', w: 0.08 },
].map((s, i, arr) => ({ ...s, cum: arr.slice(0, i + 1).reduce((a, b) => a + b.w, 0) }));

const DISEASES = {
  fabry: {
    name: 'Fabry disease',
    gene: 'GLA (Xq22.1)',
    inheritance: 'X-linked',
    prevalence: '1 : 40 000 – 60 000',
    casesPer10M: 200,
    locus: {
      name: 'APOL1 G1 (rs73885319 + rs60910145)',
      allele: 'G1',
      p: 0.22,
      population: 'ancestry-matched West-African reference panel',
      clinical:
        'The two-risk-allele APOL1 genotype roughly halves renal survival in Fabry nephropathy and blunts the eGFR response to enzyme replacement — the strongest non-GLA modifier in this cohort.',
      labels: {
        hom: 'G1/G1 — high-risk renal genotype',
        het: 'G0/G1 — carrier',
        wt: 'G0/G0 — reference',
      },
    },
    biomarker: { key: 'lysoGb3', label: 'Plasma lyso-Gb3', unit: 'ng/mL', logMu: 3.0, logSd: 0.95, normalMax: 1.2 },
    onset: { mu: 12, sd: 9 },
    delayMean: 9.5,
    sexRatioM: 0.55,
    egfrBase: 96,
    egfrDecline: -1.9,
    comorbid: [
      { key: 'lvh', label: 'LVH on echocardiography', p: 0.62 },
      { key: 'neuro', label: 'Acroparaesthesia / hypohidrosis', p: 0.68 },
      { key: 'gi', label: 'GI dysmotility', p: 0.44 },
      { key: 'ckd', label: 'CKD stage G3 or worse', p: 0.31 },
      { key: 'stroke', label: 'Prior stroke or TIA', p: 0.14 },
      { key: 'angiokeratoma', label: 'Angiokeratoma corporis diffusum', p: 0.47 },
    ],
    treatments: [
      { name: 'Agalsidase beta 1.0 mg/kg IV q2w (ERT)', w: 0.42 },
      { name: 'Migalastat 123 mg PO q48h (amenable variant)', w: 0.16 },
      { name: 'Supportive care only (ACE-i, carbamazepine)', w: 0.42 },
    ],
  },
  attrv: {
    name: 'Hereditary ATTR amyloidosis (V128I / V30M)',
    gene: 'TTR (18q12.1)',
    inheritance: 'Autosomal dominant',
    prevalence: '1 : 5 000 carriers in endemic foci',
    casesPer10M: 2000,
    locus: {
      name: 'TTR p.V128I (rs139641068)',
      allele: 'V128I',
      p: 0.035,
      population: 'African-ancestry reference (~3.5 % allele frequency)',
      clinical:
        'V128I homozygosity drives a late-onset cardiomyopathic ATTR phenotype and is systematically under-diagnosed; heterozygote penetrance stays below ~20 % by age 80.',
      labels: {
        hom: 'V128I/V128I — homozygous',
        het: 'V128I/wt — heterozygous carrier',
        wt: 'wt/wt — reference',
      },
    },
    biomarker: { key: 'ntprobnp', label: 'NT-proBNP', unit: 'ng/L', logMu: 5.6, logSd: 0.85, normalMax: 125 },
    onset: { mu: 58, sd: 14 },
    delayMean: 3.8,
    sexRatioM: 0.62,
    egfrBase: 82,
    egfrDecline: -1.2,
    comorbid: [
      { key: 'cm', label: 'Amyloid cardiomyopathy (HFpEF pattern)', p: 0.71 },
      { key: 'pnp', label: 'Sensorimotor polyneuropathy', p: 0.58 },
      { key: 'avblock', label: 'Conduction disease / pacemaker', p: 0.29 },
      { key: 'autonomic', label: 'Autonomic failure with orthostatic hypotension', p: 0.44 },
      { key: 'cts', label: 'Bilateral carpal tunnel syndrome', p: 0.63 },
      { key: 'gi', label: 'GI dysmotility / malabsorption', p: 0.33 },
    ],
    treatments: [
      { name: 'Tafamidis 61 mg PO daily (TTR stabiliser)', w: 0.46 },
      { name: 'Patisiran 0.3 mg/kg IV q3w (siRNA)', w: 0.2 },
      { name: 'Vutrisiran 25 mg SC q3w', w: 0.16 },
      { name: 'Supportive care only', w: 0.18 },
    ],
  },
  gaucher1: {
    name: 'Gaucher disease type 1',
    gene: 'GBA1 (1q22) — N370S/L444P',
    inheritance: 'Autosomal recessive',
    prevalence: '1 : 40 000 (1 : 850 Ashkenazi)',
    casesPer10M: 250,
    locus: {
      name: 'GBA1 p.N370S (rs421016, legacy N370S)',
      allele: 'N370S',
      p: 0.059,
      population: 'Ashkenazi Jewish reference (~1 : 17 carrier frequency)',
      clinical:
        'N370S homozygosity produces the non-neuronopathic type 1 phenotype; the same allele is the strongest common genetic risk factor for Parkinson disease, which is why the comorbidity panel tracks it.',
      labels: {
        hom: 'N370S/N370S — affected homozygote',
        het: 'N370S/wt — carrier',
        wt: 'wt/wt — reference',
      },
    },
    biomarker: { key: 'chito', label: 'Chitotriosidase', unit: 'nmol/mL/h', logMu: 9.4, logSd: 1.0, normalMax: 120 },
    onset: { mu: 24, sd: 18 },
    delayMean: 6.2,
    sexRatioM: 0.48,
    egfrBase: 98,
    egfrDecline: -0.8,
    comorbid: [
      { key: 'spleno', label: 'Splenomegaly > 8 × normal volume', p: 0.66 },
      { key: 'hepato', label: 'Hepatomegaly', p: 0.41 },
      { key: 'bone', label: 'Bone crisis / avascular necrosis', p: 0.34 },
      { key: 'cyto', label: 'Thrombocytopenia < 100 × 10⁹/L', p: 0.38 },
      { key: 'anaemia', label: 'Anaemia (Hb < 110 g/L)', p: 0.29 },
      { key: 'pd', label: 'Parkinson disease risk allele carrier', p: 0.12 },
    ],
    treatments: [
      { name: 'Velaglerase alfa 60 U/kg IV q2w (ERT)', w: 0.38 },
      { name: 'Eltrombopag / imiglucerase ERT', w: 0.24 },
      { name: 'Eliglustat 84 mg PO BID (substrate reduction, CYP2D6-guided)', w: 0.22 },
      { name: 'Supportive care only', w: 0.16 },
    ],
  },
  ph1: {
    name: 'Primary hyperoxaluria type 1',
    gene: 'AGXT (2q37.3)',
    inheritance: 'Autosomal recessive',
    prevalence: '1 : 100 000 – 200 000',
    casesPer10M: 75,
    locus: {
      name: 'AGXT p.G170R (c.508G>A, minor-allele haplotype)',
      allele: 'G170R',
      p: 0.3,
      population: 'within-cohort mutant-allele share (European PH1)',
      clinical:
        'G170R is the pyridoxine-responsive minor-allele variant: roughly half of G170R homozygotes respond to vitamin B6 with a > 30 % fall in urinary oxalate, which changes first-line management.',
      labels: {
        hom: 'G170R/G170R — pyridoxine-responsive candidate',
        het: 'G170R/other — compound heterozygote',
        wt: 'other/other — non-responsive alleles',
      },
    },
    biomarker: { key: 'oxalate', label: 'Plasma oxalate', unit: 'µmol/L', logMu: 4.2, logSd: 0.8, normalMax: 4.0 },
    onset: { mu: 9, sd: 11 },
    delayMean: 5.4,
    sexRatioM: 0.52,
    egfrBase: 88,
    egfrDecline: -4.6,
    comorbid: [
      { key: 'stones', label: 'Recurrent nephrolithiasis', p: 0.72 },
      { key: 'nephrocalc', label: 'Medullary nephrocalcinosis', p: 0.58 },
      { key: 'ckd', label: 'CKD stage G3 or worse', p: 0.46 },
      { key: 'eskd', label: 'ESKD requiring combined liver–kidney transplant', p: 0.17 },
      { key: 'systemic', label: 'Systemic oxalosis (bone, retina)', p: 0.13 },
      { key: 'uti', label: 'Recurrent UTI', p: 0.4 },
    ],
    treatments: [
      { name: 'Lumasiran 3 mg/kg SC q6w (GO knockout siRNA)', w: 0.3 },
      { name: 'Nedosiran 167 mg SC daily (LDHA siRNA)', w: 0.12 },
      { name: 'Pyridoxine-responsive hyperhydration + citrate', w: 0.34 },
      { name: 'Dialysis / transplant pathway', w: 0.24 },
    ],
  },
};

/** Three genotype classes of a biallelic locus under Wright's F. */
const GENE_CLASSES = [
  { key: 'hom', hwe: (p, F) => p * p + F * p * (1 - p) },
  { key: 'het', hwe: (p, F) => 2 * p * (1 - p) * (1 - F) },
  { key: 'wt', hwe: (p, F) => (1 - p) * (1 - p) + F * p * (1 - p) },
];

/* ---- deterministic hash PRNG (no mutable generator state) ---------------- */
const mix = (h, k) => Math.imul(h ^ k, 0x21f0aaad) >>> 0;

function hash32(seed, i, salt) {
  const h0 = (seed ^ Math.imul(i + 1, 0x9e3779b9) ^ Math.imul(salt + 1, 0x85ebca6b)) >>> 0;
  const h1 = mix(h0 ^ (h0 >>> 16), 0x735a2d97);
  const h2 = mix(h1 ^ (h1 >>> 15), 0x165667b1);
  return (h2 ^ (h2 >>> 13)) >>> 0;
}

const u = (seed, i, salt) => hash32(seed, i, salt) / 4294967296;

const seedFromText = (text) =>
  Array.from(text.length ? text : 'celine')
    .reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5) >>> 0;

const gaussian = (seed, i, salt) => {
  const u1 = Math.max(u(seed, i, salt), 1e-9);
  const u2 = u(seed, i, salt + 1013);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
};

const exponential = (seed, i, salt, mean) =>
  -Math.log(Math.max(1 - u(seed, i, salt), 1e-9)) * mean;

const laplace = (b, uval) => {
  const c = uval - 0.5;
  return -b * Math.sign(c) * Math.log(Math.max(1 - 2 * Math.abs(c), 1e-12));
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const pick = (r, cats) => cats.find((c) => r < c.cum) ?? cats[cats.length - 1];

/* ---- descriptive statistics --------------------------------------------- */
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const sd = (xs) => {
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / Math.max(1, xs.length - 1));
};
const sortedCopy = (xs) => [...xs].sort((a, b) => a - b);
const quantile = (sorted, q) => {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
};

/** Wilson score interval — better than Wald at small n or extreme p. */
function wilson(k, n) {
  const z = 1.959964;
  const ph = k / n;
  const d = 1 + (z * z) / n;
  const centre = (ph + (z * z) / (2 * n)) / d;
  const half = (z * Math.sqrt((ph * (1 - ph)) / n + (z * z) / (4 * n * n))) / d;
  return [clamp(centre - half, 0, 1), clamp(centre + half, 0, 1)];
}

const erf = (x) => {
  const s = Math.sign(x);
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-ax * ax);
  return s * y;
};
const normCdf = (z) => 0.5 * (1 + erf(z / Math.SQRT2));

/** Wilson–Hilferty cube-root transform of χ² to a standard normal deviate. */
function chiSquareP(chi2, df) {
  if (!(chi2 > 0) || df <= 0) return 1;
  const z = (Math.pow(chi2 / df, 1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  return clamp(1 - normCdf(z), 0, 1);
}

const ckdStage = (egfr) =>
  egfr >= 90 ? 'G1' : egfr >= 60 ? 'G2' : egfr >= 45 ? 'G3a' : egfr >= 30 ? 'G3b' : egfr >= 15 ? 'G4' : 'G5';

const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const f2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
const f3 = (v) => (Math.round(v * 1000) / 1000).toFixed(3);
const pc = (v) => `${(v * 100).toFixed(1)} %`;

/* ---- record generation: pure function of (seed, i, disease) -------------- */
function makeRecord(seed, i, dz) {
  const sex = u(seed, i, 1) < dz.sexRatioM ? 'M' : 'F';
  const onsetAge = clamp(Math.round(dz.onset.mu + dz.onset.sd * gaussian(seed, i, 2)), 0, 85);
  const age = clamp(onsetAge + Math.round(exponential(seed, i, 3, 18)), onsetAge, 92);
  const delayYears = Math.round(exponential(seed, i, 4, dz.delayMean) * 10) / 10;
  const site = pick(u(seed, i, 5), SITES);
  const yearsSymptomatic = Math.max(0, age - onsetAge);
  const egfr = clamp(
    dz.egfrBase +
      (dz.egfrDecline * yearsSymptomatic) / 10 +
      8 * gaussian(seed, i, 8) -
      (sex === 'M' ? 4 : 0),
    5,
    132,
  );
  const biomarker = Math.exp(dz.biomarker.logMu + dz.biomarker.logSd * gaussian(seed, i, 9));
  const comorbid = dz.comorbid.filter((c, ci) => u(seed, i, 200 + ci) < c.p).map((c) => c.key);
  const treat = pick(u(seed, i, 301), dz.treatments.map((t, ti, arr) => ({
    ...t,
    cum: arr.slice(0, ti + 1).reduce((a, b) => a + b.w, 0),
  })));
  return {
    id: `SYN-${dz.biomarker.key.slice(0, 2).toUpperCase()}-${String(i + 1).padStart(5, '0')}`,
    sex,
    age,
    ageBand5: Math.floor(age / 5) * 5,
    ageBand10: Math.floor(age / 10) * 10,
    onsetAge,
    delayYears,
    site: site.name,
    geneClass: 'wt',
    [dz.biomarker.key]: Math.round(biomarker * 10) / 10,
    egfr: Math.round(egfr * 10) / 10,
    ckd: ckdStage(egfr),
    comorbid,
    treatment: treat.name,
    familyHistory: u(seed, i, 401) < 0.22,
  };
}

/** Assign the three genotype classes of the modifier locus under Wright's F. */
function withGenotypes(records, seed, locus, F) {
  const p = locus.p;
  const cats = GENE_CLASSES.map((g, gi) => ({
    ...g,
    cum: GENE_CLASSES.slice(0, gi + 1).reduce((a, c) => a + c.hwe(p, F), 0),
  }));
  return records.map((r, i) => ({ ...r, geneClass: pick(u(seed, i, 601), cats).key }));
}

/* ---- privacy analysis --------------------------------------------------- */
/** Quasi-identifier tuple: age band × sex × site. Clinical fields are treated
 *  as sensitive attributes (l-diversity), not as QIs. */
function groupByQI(records, bandKey) {
  return records.reduce((acc, r) => {
    const key = `${r[bandKey]}|${r.sex}|${r.site}`;
    return { ...acc, [key]: [...(acc[key] ?? []), r] };
  }, {});
}

function kStats(records, bandKey) {
  const groups = Object.values(groupByQI(records, bandKey));
  const sizes = groups.map((g) => g.length);
  const k = sizes.length ? Math.min(...sizes) : 0;
  return {
    n: records.length,
    groupCount: sizes.length,
    k,
    uniques: sizes.filter((s) => s === 1).length,
    under5: sizes.filter((s) => s < 5).length,
    meanReid: sizes.length ? mean(sizes.map((s) => 1 / s)) : 0,
    ldiv: groups.filter((g) => new Set(g.map((r) => r.treatment)).size < 2).length,
  };
}

/** Small-cell suppression: whole equivalence classes below kMin are withheld.
 *  Removing classes never changes the size of the survivors, so one pass is
 *  sufficient and the released set is guaranteed k ≥ kMin. */
function suppressSmall(records, bandKey, kMin) {
  const groups = Object.values(groupByQI(records, bandKey));
  const released = groups.filter((g) => g.length >= kMin).flat();
  return {
    suppressed: records.length - released.length,
    stats: released.length ? kStats(released, bandKey) : null,
  };
}

export default function SyntheticCohortEngine() {
  const { isDoctor } = useRole();
  const [seedText, setSeedText] = useState('celine-os-rare-2026');
  const [diseaseKey, setDiseaseKey] = useState('fabry');
  const [n, setN] = useState(1200);
  const [F, setF] = useState(0);
  const [epsilon, setEpsilon] = useState(1);

  const dz = DISEASES[diseaseKey];
  const seed = useMemo(() => seedFromText(seedText), [seedText]);

  const records = useMemo(
    () => withGenotypes(Array.from({ length: n }, (_, i) => makeRecord(seed, i, dz)), seed, dz.locus, F),
    [seed, n, dz, F],
  );

  const bioKey = dz.biomarker.key;
  const numeric = useMemo(
    () => [
      { key: 'age', label: 'Age at sampling (y)', xs: records.map((r) => r.age) },
      { key: 'onsetAge', label: 'Age at symptom onset (y)', xs: records.map((r) => r.onsetAge) },
      { key: 'delayYears', label: 'Diagnostic delay (y)', xs: records.map((r) => r.delayYears) },
      { key: bioKey, label: `${dz.biomarker.label} (${dz.biomarker.unit})`, xs: records.map((r) => r[bioKey]) },
      { key: 'egfr', label: 'eGFR CKD-EPI 2021 (mL/min/1.73 m²)', xs: records.map((r) => r.egfr) },
    ],
    [records, bioKey, dz],
  );

  const summaryRows = numeric.map((v) => {
    const s = sortedCopy(v.xs);
    return {
      key: v.key,
      variable: v.label,
      mean: f1(mean(v.xs)),
      sd: f1(sd(v.xs)),
      median: f1(quantile(s, 0.5)),
      iqr: `${f1(quantile(s, 0.25))} – ${f1(quantile(s, 0.75))}`,
      range: `${f1(s[0])} – ${f1(s[s.length - 1])}`,
    };
  });

  /* Hardy–Weinberg / Wright's F -------------------------------------------- *
   * p is estimated FROM the sample (p̂ = (2·n_hom + n_het) / 2n), which costs
   * one degree of freedom — hence df = 3 classes − 1 − 1 = 1.                */
  const hwe = useMemo(() => {
    const locus = dz.locus;
    const counts = GENE_CLASSES.map((g) => ({
      ...g,
      label: locus.labels[g.key],
      obs: records.filter((r) => r.geneClass === g.key).length,
    }));
    const nObs = records.length;
    const homN = counts.find((c) => c.key === 'hom').obs;
    const hetN = counts.find((c) => c.key === 'het').obs;
    const pHat = (2 * homN + hetN) / (2 * nObs);
    const enriched = counts.map((c) => ({
      ...c,
      expF: c.hwe(pHat, F) * nObs,
      expHwe: c.hwe(pHat, 0) * nObs,
    }));
    const chi2 = enriched.reduce((a, c) => a + ((c.obs - c.expHwe) ** 2) / Math.max(c.expHwe, 1e-9), 0);
    const df = 1;
    const hetObs = hetN / nObs;
    const hetExp = 2 * pHat * (1 - pHat);
    const fHat = hetExp > 0 ? 1 - hetObs / hetExp : 0;
    return {
      counts: enriched,
      chi2,
      df,
      pValue: chiSquareP(chi2, df),
      hetObs,
      hetExp,
      fHat,
      pHat,
      locus,
    };
  }, [records, dz, F]);

  /* Comorbidity prevalence with Wilson CIs --------------------------------- */
  const prevalence = dz.comorbid.map((c) => {
    const k = records.filter((r) => r.comorbid.includes(c.key)).length;
    const [lo, hi] = wilson(k, records.length);
    return { key: c.key, label: c.label, k, pct: k / records.length, lo, hi };
  });

  /* Privacy ---------------------------------------------------------------- */
  const priv5 = useMemo(() => kStats(records, 'ageBand5'), [records]);
  const priv10 = useMemo(() => kStats(records, 'ageBand10'), [records]);
  const priv10sup = useMemo(() => suppressSmall(records, 'ageBand10', 5), [records]);
  const releaseConfig = priv5.k >= 5 ? 'band5' : priv10.k >= 5 ? 'band10' : 'band10sup';
  const publishable = releaseConfig === 'band5' || releaseConfig === 'band10' || Boolean(priv10sup.stats);
  const releasedN = priv10sup.stats?.n ?? 0;

  const dp = useMemo(() => {
    const field = records.map((r) => r[bioKey]);
    const s = sortedCopy(field);
    const range = s[s.length - 1] - s[0];
    const delta = range / field.length; // L1 sensitivity of the mean
    const trueMean = mean(field);
    const epsilons = [0.25, 0.5, 1, 2, 4];
    return {
      trueMean,
      delta,
      rows: epsilons.map((eps, ei) => {
        const b = delta / eps;
        const noise = laplace(b, u(seed, 9001, ei));
        return {
          eps,
          b,
          dpMean: trueMean + noise,
          error: Math.abs(noise),
          rel: Math.abs(noise) / Math.max(Math.abs(trueMean), 1e-9),
        };
      }),
      active: epsilons.reduce(
        (best, eps) => (Math.abs(eps - epsilon) < Math.abs(best - epsilon) ? eps : best),
        epsilons[0],
      ),
    };
  }, [records, bioKey, seed, epsilon]);

  const preview = records.slice(0, 5).map((r) => JSON.stringify(r));

  const bandRows = [
    {
      key: 'k5',
      grouping: 'A. 5-year age band × sex × site (as generated)',
      released: priv5.n,
      groups: priv5.groupCount,
      k: priv5.k,
      uniques: priv5.uniques,
      under5: priv5.under5,
      reid: f3(priv5.meanReid),
      ldiv: priv5.ldiv,
      verdict: priv5.k >= 5 ? 'release' : 'fail',
    },
    {
      key: 'k10',
      grouping: 'B. Generalised to 10-year age band',
      released: priv10.n,
      groups: priv10.groupCount,
      k: priv10.k,
      uniques: priv10.uniques,
      under5: priv10.under5,
      reid: f3(priv10.meanReid),
      ldiv: priv10.ldiv,
      verdict: priv10.k >= 5 ? 'release' : 'fail',
    },
    {
      key: 'k10s',
      grouping: 'C. 10-year band + small-cell suppression (k ≥ 5)',
      released: releasedN,
      groups: priv10sup.stats?.groupCount ?? 0,
      k: priv10sup.stats?.k ?? 0,
      uniques: priv10sup.stats?.uniques ?? 0,
      under5: priv10sup.stats?.under5 ?? 0,
      reid: priv10sup.stats ? f3(priv10sup.stats.meanReid) : '—',
      ldiv: priv10sup.stats?.ldiv ?? 0,
      verdict: priv10sup.stats ? `release, ${priv10sup.suppressed} records withheld` : 'nothing releasable',
    },
  ];

  const ageMean = mean(records.map((r) => r.age));
  const ageSd = sd(records.map((r) => r.age));

  return (
    <PageShell
      kicker="Synthetic cohort engine"
      title="Deterministic rare-disease cohort generator with privacy accounting"
      doctorLead={`Reproducible synthetic cohort for ${dz.name} — ${dz.gene}, ${dz.inheritance}, population prevalence ${dz.prevalence}. Every field is a pure function of (seed = "${seedText}" → ${seed}, record index, salt), so the same seed always regenerates the identical cohort. Descriptive statistics use sample SD (n−1); prevalence intervals are Wilson score; the genotype panel tests the modifier locus ${dz.locus.name} (p = ${dz.locus.p}) against Hardy–Weinberg with a χ² goodness-of-fit, a Wilson–Hilferty p-value and Wright's F̂ = 1 − H_obs / 2p̂q̂. Publication is gated on k ≥ 5 over the quasi-identifier tuple (age band × sex × site), with 10-year generalisation and small-cell suppression as the mitigation ladder; released means use the Laplace mechanism with L1 sensitivity Δf = range/n.`}
      patientLead={`This page invents ${n} pretend patients with ${dz.name} so researchers can build and test tools without touching any real person's health record. You can change the random seed, the disease and the privacy settings and see how much detail is safe to share.`}
      guidance="Synthetic patients are useful for testing software, but they are not real people and their patterns should never be used to decide anything about an actual patient."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            level={publishable ? 'ok' : 'crit'}
            doctor={
              publishable
                ? `release config ${releaseConfig.toUpperCase()} — min k = ${releaseConfig === 'band5' ? priv5.k : releaseConfig === 'band10' ? priv10.k : priv10sup.stats?.k} ≥ 5`
                : `min k = ${priv5.k} < 5 in every configuration`
            }
            patient={publishable ? 'Safe to share as a group' : 'Too detailed to share yet'}
          />
        </div>
      }
    >
      <SectionCard title="Generation controls" subtitle="Deterministic: identical inputs regenerate an identical cohort byte-for-byte">
        <Grid cols={4}>
          <label className="space-y-1">
            <span className="block text-[11px] uppercase tracking-wide text-slate-400">Seed</span>
            <input
              value={seedText}
              onChange={(e) => setSeedText(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-500/60"
            />
            <span className="block text-[10px] text-slate-500">FNV-1a → {seed}</span>
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] uppercase tracking-wide text-slate-400">Disease model</span>
            <select
              value={diseaseKey}
              onChange={(e) => setDiseaseKey(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-500/60"
            >
              {Object.entries(DISEASES).map(([k, d]) => (
                <option key={k} value={k}>
                  {d.name}
                </option>
              ))}
            </select>
            <span className="block text-[10px] text-slate-500">{dz.gene}</span>
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] uppercase tracking-wide text-slate-400">Cohort size n = {n}</span>
            <input
              type="range"
              min="100"
              max="3000"
              step="100"
              value={n}
              onChange={(e) => setN(Number(e.target.value))}
              className="w-full accent-cyan-500"
            />
            <span className="block text-[10px] text-slate-500">≈ {dz.casesPer10M.toLocaleString('en-US')} expected cases per 10 M population</span>
          </label>
          <label className="space-y-1">
            <span className="block text-[11px] uppercase tracking-wide text-slate-400">Inbreeding coefficient F = {f3(F)}</span>
            <input
              type="range"
              min="0"
              max="0.15"
              step="0.005"
              value={F}
              onChange={(e) => setF(Number(e.target.value))}
              className="w-full accent-purple-500"
            />
            <span className="block text-[10px] text-slate-500">Founder effect / consanguinity: het = 2pq(1 − F)</span>
          </label>
        </Grid>
      </SectionCard>

      <Grid cols={4}>
        <StatCard label="Records generated" value={n} tone="info" ci={`seed ${seed} · ${dz.biomarker.key} salt set`} doctorNote="Hash PRNG — no mutable generator, safe to parallelise" patientNote={`${n} pretend patients were created from your seed.`} />
        <StatCard label="Mean age" value={f1(ageMean)} unit="y" tone="info" ci={`SD ${f1(ageSd)} y · onset μ ${dz.onset.mu} y`} doctorNote="Onset is Gaussian; time-to-sampling is exponential" patientNote={`Average age is about ${Math.round(ageMean)} years.`} />
        <StatCard label="Minimum k" value={priv5.k} tone={publishable ? 'ok' : 'crit'} ci={`${priv5.groupCount} quasi-identifier groups`} doctorNote="k-anonymity over age band × sex × site; clinical fields are treated as sensitive attributes, not QIs" patientNote={`The rarest group has ${priv5.k} people in it.`} />
        <StatCard label="Mean re-identification risk" value={f3(priv5.meanReid)} tone={priv5.meanReid < 0.1 ? 'ok' : 'warn'} ci="mean of 1/k over records" doctorNote={`${priv5.uniques} unique records (${pc(priv5.uniques / n)}) · ${priv5.under5} groups below k = 5`} patientNote="How likely one record could be pinned on a real person." />
      </Grid>

      <Grid cols={2}>
        <SectionCard title="Descriptive statistics" subtitle="Sample SD (n − 1); quartiles by linear interpolation on the sorted sample">
          <DataTable
            columns={[
              { key: 'variable', label: 'Variable' },
              { key: 'mean', label: 'Mean', align: 'right' },
              { key: 'sd', label: 'SD', align: 'right' },
              { key: 'median', label: 'Median', align: 'right' },
              { key: 'iqr', label: 'IQR', align: 'right' },
              { key: 'range', label: 'Min – max', align: 'right' },
            ]}
            rows={summaryRows}
          />
        </SectionCard>

        <SectionCard title="Comorbidity prevalence" subtitle="Wilson score 95 % CI — preferred over Wald at rare-event rates">
          <DataTable
            columns={[
              { key: 'label', label: 'Comorbidity' },
              { key: 'k', label: 'n', align: 'right' },
              { key: 'pct', label: '%', align: 'right' },
              { key: 'ci', label: '95 % CI', align: 'right' },
            ]}
            rows={prevalence.map((p) => ({
              key: p.key,
              label: p.label,
              k: p.k,
              pct: pc(p.pct),
              ci: `${pc(p.lo)} – ${pc(p.hi)}`,
            }))}
          />
        </SectionCard>
      </Grid>

      <SectionCard
        title="Population genetics — Hardy–Weinberg audit of the modifier locus"
        subtitle={`${hwe.locus.name} · reference allele frequency p = ${hwe.locus.p} (${hwe.locus.population}) · sample p̂ = ${f3(hwe.pHat)} · sampling weights shifted by F = ${f3(F)}`}
        right={
          <StatusBadge
            level={hwe.pValue < 0.05 ? 'warn' : 'ok'}
            doctor={hwe.pValue < 0.05 ? `HWE rejected: χ²(${hwe.df}) = ${f2(hwe.chi2)}, p = ${hwe.pValue.toExponential(2)}` : `χ²(${hwe.df}) = ${f2(hwe.chi2)}, p = ${f2(hwe.pValue)} — consistent with HWE`}
            patient={hwe.pValue < 0.05 ? 'The gene pattern is unusual — like a founder community.' : 'The gene pattern looks like a normal mixed population.'}
          />
        }
      >
        <DataTable
          columns={[
            { key: 'label', label: 'Genotype class' },
            { key: 'obs', label: 'Observed n', align: 'right' },
            { key: 'expF', label: 'Expected under F', align: 'right' },
            { key: 'expHwe', label: 'Expected HWE (F = 0)', align: 'right' },
            { key: 'contrib', label: 'χ² contribution', align: 'right' },
          ]}
          rows={hwe.counts.map((c) => ({
            key: c.key,
            label: c.label,
            obs: c.obs,
            expF: f1(c.expF),
            expHwe: f1(c.expHwe),
            contrib: f2(((c.obs - c.expHwe) ** 2) / Math.max(c.expHwe, 1e-9)),
          }))}
        />
        <Grid cols={3}>
          <StatCard label="Observed heterozygosity" value={f3(hwe.hetObs)} tone="info" ci={`H_obs = ${hwe.hetObs.toFixed(4)}`} doctorNote="Carrier fraction in the sample" patientNote="Share of people carrying exactly one copy of the gene change." />
          <StatCard label="Expected 2p̂q̂" value={f3(hwe.hetExp)} tone="info" ci={`H_exp = ${hwe.hetExp.toFixed(4)}`} doctorNote="Random-mating expectation from the sample's own p̂" patientNote="What that share should be in a freely mixing population." />
          <StatCard label="Estimated F̂" value={f3(hwe.fHat)} tone={Math.abs(hwe.fHat) > 0.2 ? 'warn' : 'ok'} ci={`1 − H_obs / H_exp · slider F = ${f3(F)}`} doctorNote="Positive F̂ = heterozygote deficit → founder effect, consanguinity or population stratification" patientNote="A measure of how closely related the group is to itself." />
        </Grid>
        <p className="text-[11px] leading-relaxed text-slate-500">
          {isDoctor
            ? `Why a modifier locus rather than ${dz.gene}: the causal locus has an allele frequency of ~${dz.prevalence.split('–')[0].replace('1 : ', '1 in ')} or rarer, so at n = ${n} the homozygote and heterozygote cells are empty and the χ² statistic is degenerate (all mass in one bin, F̂ pinned at 1). A common, clinically actionable modifier — ${hwe.locus.name} — gives populated cells and a real test. df = 3 classes − 1 − 1 parameter (p̂ estimated from the same sample) = ${hwe.df}; the p-value uses the Wilson–Hilferty cube-root normal approximation. ${hwe.locus.clinical}`
            : `The gene checked here is not the one that causes ${dz.name} — that one is far too rare to test in a group this size. Instead we test a common gene that changes how the illness behaves: ${hwe.locus.name}. ${hwe.locus.clinical}`}
        </p>
      </SectionCard>

      <SectionCard
        title="Privacy accounting & release gate"
        subtitle="k-anonymity over the quasi-identifier tuple, l-diversity on the sensitive attribute, and Laplace-mechanism utility at the chosen ε"
        right={
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-[11px] text-slate-400">
              ε
              <input
                type="range"
                min="0.25"
                max="4"
                step="0.25"
                value={epsilon}
                onChange={(e) => setEpsilon(Number(e.target.value))}
                className="w-28 accent-emerald-500"
              />
              <span className="tabular-nums text-emerald-300">{f2(epsilon)}</span>
            </label>
          </div>
        }
      >
        <DataTable
          columns={[
            { key: 'grouping', label: 'Release configuration' },
            { key: 'released', label: 'Records released', align: 'right' },
            { key: 'groups', label: 'Groups', align: 'right' },
            { key: 'k', label: 'min k', align: 'right' },
            { key: 'uniques', label: 'Unique', align: 'right' },
            { key: 'under5', label: 'k < 5 groups', align: 'right' },
            { key: 'reid', label: 'Mean 1/k', align: 'right' },
            { key: 'ldiv', label: 'Not 2-diverse', align: 'right' },
            { key: 'verdict', label: 'Verdict' },
          ]}
          rows={bandRows}
        />
        <div className="space-y-2">
          <Bar value={clamp(priv5.k / 10, 0, 1)} tone={priv5.k >= 5 ? 'ok' : 'crit'} label={`Config A head-room (min k = ${priv5.k}, target ≥ 5)`} />
          <Bar value={clamp((priv10sup.stats?.k ?? 0) / 10, 0, 1)} tone={(priv10sup.stats?.k ?? 0) >= 5 ? 'ok' : 'warn'} label={`Config C head-room after suppression (min k = ${priv10sup.stats?.k ?? 0}, ${releasedN}/${n} records releasable)`} />
          <Bar value={clamp(1 - priv5.meanReid, 0, 1)} tone={priv5.meanReid < 0.1 ? 'ok' : 'warn'} label={`Record-level anonymity retained (mean re-id risk ${f3(priv5.meanReid)})`} />
          <Bar value={clamp(1 - priv5.ldiv / Math.max(priv5.groupCount, 1), 0, 1)} tone={priv5.ldiv === 0 ? 'ok' : 'warn'} label="2-diversity coverage on the treatment attribute" />
        </div>
        <DataTable
          caption={`Publishing ${dz.biomarker.label}: true mean ${f1(dp.trueMean)} ${dz.biomarker.unit} · L1 sensitivity Δf = range/n = ${f2(dp.delta)} · Laplace scale b = Δf/ε · E|noise| = b, so the realised draw is one sample from Lap(b)`}
          columns={[
            { key: 'eps', label: 'ε' },
            { key: 'b', label: 'b = Δf/ε', align: 'right' },
            { key: 'dpMean', label: 'DP mean', align: 'right' },
            { key: 'error', label: 'realised |noise|', align: 'right' },
            { key: 'rel', label: 'Relative error', align: 'right' },
            { key: 'active', label: '' },
          ]}
          rows={dp.rows.map((r) => ({
            key: r.eps,
            eps: f2(r.eps),
            b: f2(r.b),
            dpMean: f1(r.dpMean),
            error: f2(r.error),
            rel: pc(r.rel),
            active: r.eps === dp.active ? '◀ selected' : '',
          }))}
        />
        <p className="text-[11px] leading-relaxed text-slate-500">
          {publishable
            ? `Release gate PASSED. Preferred configuration: ${releaseConfig === 'band5' ? 'A — publish as generated' : releaseConfig === 'band10' ? 'B — publish after generalising to 10-year age bands' : `C — publish after small-cell suppression (${priv10sup.suppressed} of ${n} records withheld, ${releasedN} released with min k = ${priv10sup.stats?.k ?? 0})`}. Config A yields min k = ${priv5.k} with ${priv5.uniques} unique record(s); config B yields min k = ${priv10.k} with ${priv10.uniques} unique record(s); config C guarantees k ≥ 5 by construction because whole equivalence classes are dropped. At ε = ${f2(dp.active)} every published mean also carries Laplace noise of scale b = ${f2(dp.rows.find((r) => r.eps === dp.active)?.b ?? 0)} ${dz.biomarker.unit}.`
            : `Release gate FAILED in every configuration: even after 10-year generalisation and small-cell suppression the cohort is too sparse to publish. Raise n (currently ${n}), merge sites, or publish only DP-noised aggregate statistics — never record-level rows.`}
        </p>
      </SectionCard>

      <SectionCard
        title="Cohort export preview"
        subtitle="First five records in JSON-lines form — this is the exact shape handed to downstream analytics"
      >
        <pre className="max-h-64 overflow-auto rounded-lg border border-slate-700/60 bg-slate-950/70 p-3 text-[11px] leading-relaxed text-emerald-200/90">
          {preview.join('\n')}
        </pre>
        {isDoctor ? (
          <p className="text-[11px] text-slate-500">
            Schema: id · sex · age · ageBand5/10 · onsetAge · delayYears · site · geneClass · {bioKey} · egfr · ckd ·
            comorbid[] · treatment · familyHistory. Site assignment follows the six-centre weight vector
            (Σw = 1.00) via inverse-CDF sampling; onset age ~ N({dz.onset.mu}, {dz.onset.sd}²) truncated to [0, 85];
            diagnostic delay ~ Exp(mean {dz.delayMean} y); {dz.biomarker.label} ~ log-normal(μ = {dz.biomarker.logMu}, σ = {dz.biomarker.logSd}).
          </p>
        ) : null}
      </SectionCard>
    </PageShell>
  );
}
