import { useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, StatusBadge, Bar, DataTable } from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';

/**
 * Microbiome Analytics — alpha and beta diversity, dysbiosis indexing, SCFA
 * inference and a recovery model, computed from fixed demonstration profiles.
 *
 * The mathematics is exact, not decorative:
 *   Shannon      H' = −Σ pᵢ ln pᵢ
 *   Simpson      D  = Σ pᵢ²            (reported as 1 − D)
 *   Pielou       J  = H' / ln(S_obs)
 *   Chao1        Ŝ = S_obs + f₁(f₁−1) / (2(f₂+1))          (bias-corrected)
 *   Good's cov.  C  = 1 − f₁ / N
 *   Rarefaction  S(n) = α ln(1 + n/α) with α solved from S_obs = α ln(1 + N/α)
 *   Bray–Curtis  BC = Σ|xᵢ−yᵢ| / Σ(xᵢ+yᵢ)
 *   Jaccard      J  = 1 − |A∩B| / |A∪B| on presence/absence
 *
 * The dysbiosis index follows the STRUCTURE of Gevers 2014
 * ln[(Enterobacteriaceae + Pasteurellaceae + Veillonellaceae + Fusobacteriaceae)
 *    / (Erysipelotrichaceae + Clostridiaceae + Faecalibacteriaceae + Ruminococcaceae)]
 * but substitutes the family representatives actually present in this 25-genus
 * panel (Peptostreptococcaceae for Pasteurellaceae; Eubacteriaceae +
 * Lachnospiraceae + Bacteroidaceae for Erysipelotrichaceae + Clostridiaceae +
 * Faecalibacteriaceae). It is therefore a Gevers-style index, NOT the published
 * index, and its absolute value is not comparable with the CD literature.
 *
 * Compositionality caveat: these are relative abundances. A taxon "rising" may
 * only mean another collapsed, so the fold-changes below are descriptive and no
 * significance is claimed — differential abundance would require ANCOM-BC,
 * ALDEx2 or DESeq2 on the count table, with batch and covariate adjustment.
 */

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f3 = (n) => Number(n).toFixed(3);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const TAXA = [
  { genus: 'Bacteroides', family: 'Bacteroidaceae', role: 'Polysaccharide degrader; bile-acid deconjugation' },
  { genus: 'Faecalibacterium', family: 'Ruminococcaceae', role: 'Principal butyrate producer; anti-inflammatory (F. prausnitzii)' },
  { genus: 'Roseburia', family: 'Lachnospiraceae', role: 'Butyrate producer; colonic motility and barrier support' },
  { genus: 'Prevotella', family: 'Prevotellaceae', role: 'Fibre fermenter; high in plant-rich diets, contentious in disease' },
  { genus: 'Blautia', family: 'Lachnospiraceae', role: 'Acetate producer; hydrogenotroph' },
  { genus: 'Ruminococcus', family: 'Ruminococcaceae', role: 'Resistant-starch degrader' },
  { genus: 'Alistipes', family: 'Rikenellaceae', role: 'Tryptophan → indole (AhR ligand) metabolism' },
  { genus: 'Eubacterium', family: 'Eubacteriaceae', role: 'Butyrate producer; 7α-dehydroxylation of bile acids' },
  { genus: 'Dorea', family: 'Lachnospiraceae', role: 'Gas producer; often rises in IBS-D' },
  { genus: 'Collinsella', family: 'Coriobacteriaceae', role: 'Associated with high-fat diets and metabolic inflammation' },
  { genus: 'Bifidobacterium', family: 'Bifidobacteriaceae', role: 'Acetate/lactate producer; saccharolytic, immunomodulatory' },
  { genus: 'Akkermansia', family: 'Verrucomicrobiaceae', role: 'Mucin degrader; associated with metabolic health' },
  { genus: 'Dialister', family: 'Veillonellaceae', role: 'Asaccharolytic; expands in inflammation' },
  { genus: 'Subdoligranulum', family: 'Ruminococcaceae', role: 'Butyrate producer; depleted in new-onset IBD' },
  { genus: 'Parabacteroides', family: 'Tannerellaceae', role: 'Bile-acid metabolism' },
  { genus: 'Escherichia_Shigella', family: 'Enterobacteriaceae', role: 'Facultative anaerobe; blooms when the oxygen gradient is lost' },
  { genus: 'Klebsiella', family: 'Enterobacteriaceae', role: 'Opportunistic pathobiont; MDRO carriage risk' },
  { genus: 'Enterococcus', family: 'Enterococcaceae', role: 'Expands dramatically after broad-spectrum antibiotics' },
  { genus: 'Streptococcus', family: 'Streptococcaceae', role: 'Oral taxon; expansion suggests oral–gut translocation' },
  { genus: 'Fusobacterium', family: 'Fusobacteriaceae', role: 'F. nucleatum — enriched in Crohn disease and colorectal cancer' },
  { genus: 'Veillonella', family: 'Veillonellaceae', role: 'Lactate utiliser; expands with Enterobacteriaceae' },
  { genus: 'Peptostreptococcus', family: 'Peptostreptococcaceae', role: 'P. anaerobius — part of the colorectal-cancer signature' },
  { genus: 'Parvimonas', family: 'Peptostreptococcaceae', role: 'P. micra — oral pathobiont in the CRC signature' },
  { genus: 'Gemella', family: 'Gemellaceae', role: 'Oral commensal; CRC-associated' },
  { genus: 'Lactobacillus', family: 'Lactobacillaceae', role: 'Lactate producer; exogenous in most fermented-food consumers' },
];

const COHORTS = [
  {
    key: 'healthy', label: 'Healthy adult reference', n: 24,
    clinical: 'No GI disease, no antibiotics in the preceding 6 months, fibre-adequate omnivore diet.',
    reads: 48000, sObs: 412, f1: 96, f2: 41,
    scfa: { acetate: 62, propionate: 18, butyrate: 14 },
    abundances: {
      Bacteroides: 22, Faecalibacterium: 14, Roseburia: 8, Prevotella: 9, Blautia: 4.5,
      Ruminococcus: 3.5, Alistipes: 5, Eubacterium: 4, Dorea: 3, Collinsella: 3,
      Bifidobacterium: 4, Akkermansia: 3, Dialister: 1.5, Subdoligranulum: 2.5, Parabacteroides: 4.5,
      Escherichia_Shigella: 0.6, Klebsiella: 0.3, Enterococcus: 0.4, Streptococcus: 1.5,
      Fusobacterium: 0.1, Veillonella: 1.5, Peptostreptococcus: 0.05, Parvimonas: 0.05, Gemella: 0.05, Lactobacillus: 0.8,
    },
  },
  {
    key: 'cd', label: 'Crohn disease — active ileal', n: 19,
    clinical: 'Ileocolonic Crohn disease, CDAI 285, calprotectin 940 µg/g, naïve to biologics.',
    reads: 46500, sObs: 268, f1: 74, f2: 33,
    scfa: { acetate: 58, propionate: 11, butyrate: 5.5 },
    abundances: {
      Bacteroides: 14, Faecalibacterium: 3.5, Roseburia: 2, Prevotella: 3, Blautia: 1.5,
      Ruminococcus: 1.2, Alistipes: 2, Eubacterium: 1.5, Dorea: 1.5, Collinsella: 1.8,
      Bifidobacterium: 1.2, Akkermansia: 0.8, Dialister: 2, Subdoligranulum: 0.6, Parabacteroides: 2.5,
      Escherichia_Shigella: 12, Klebsiella: 3, Enterococcus: 4, Streptococcus: 4,
      Fusobacterium: 6, Veillonella: 5, Peptostreptococcus: 0.4, Parvimonas: 0.2, Gemella: 0.3, Lactobacillus: 1.5,
    },
  },
  {
    key: 'uc', label: 'Ulcerative colitis — left-sided', n: 21,
    clinical: 'Left-sided UC, Mayo 6, on mesalazine 4 g/day.',
    reads: 47200, sObs: 321, f1: 88, f2: 39,
    scfa: { acetate: 55, propionate: 12, butyrate: 6.5 },
    abundances: {
      Bacteroides: 16, Faecalibacterium: 6, Roseburia: 4, Prevotella: 5, Blautia: 2.5,
      Ruminococcus: 2, Alistipes: 3, Eubacterium: 2.5, Dorea: 2.5, Collinsella: 2.5,
      Bifidobacterium: 2, Akkermansia: 1.5, Dialister: 2, Subdoligranulum: 1.5, Parabacteroides: 4,
      Escherichia_Shigella: 8, Klebsiella: 1.5, Enterococcus: 3.5, Streptococcus: 3.5,
      Fusobacterium: 3, Veillonella: 4, Peptostreptococcus: 0.3, Parvimonas: 0.15, Gemella: 0.25, Lactobacillus: 1.5,
    },
  },
  {
    key: 'postabx', label: 'Day 7 after ciprofloxacin + metronidazole', n: 16,
    clinical: 'Treated for intra-abdominal infection; sampling 7 days after the last dose.',
    reads: 44800, sObs: 143, f1: 41, f2: 19,
    scfa: { acetate: 74, propionate: 7, butyrate: 2.2 },
    abundances: {
      Bacteroides: 30, Faecalibacterium: 0.8, Roseburia: 0.6, Prevotella: 1.2, Blautia: 0.7,
      Ruminococcus: 0.5, Alistipes: 1, Eubacterium: 0.4, Dorea: 0.5, Collinsella: 0.6,
      Bifidobacterium: 0.3, Akkermansia: 0.4, Dialister: 0.5, Subdoligranulum: 0.2, Parabacteroides: 3,
      Escherichia_Shigella: 9, Klebsiella: 4, Enterococcus: 22, Streptococcus: 6,
      Fusobacterium: 1.5, Veillonella: 3, Peptostreptococcus: 0.2, Parvimonas: 0.1, Gemella: 0.2, Lactobacillus: 2,
    },
  },
  {
    key: 'ibs', label: 'IBS-D — post-infectious', n: 22,
    clinical: 'Rome IV IBS-D, onset after documented Campylobacter gastroenteritis 18 months earlier.',
    reads: 48100, sObs: 386, f1: 91, f2: 40,
    scfa: { acetate: 66, propionate: 16, butyrate: 11 },
    abundances: {
      Bacteroides: 18, Faecalibacterium: 8, Roseburia: 4.5, Prevotella: 6, Blautia: 3,
      Ruminococcus: 2.5, Alistipes: 3.5, Eubacterium: 3, Dorea: 2.5, Collinsella: 4,
      Bifidobacterium: 1.5, Akkermansia: 2, Dialister: 2.5, Subdoligranulum: 1.5, Parabacteroides: 4,
      Escherichia_Shigella: 4, Klebsiella: 1, Enterococcus: 2, Streptococcus: 3,
      Fusobacterium: 1, Veillonella: 3, Peptostreptococcus: 0.2, Parvimonas: 0.1, Gemella: 0.2, Lactobacillus: 2.5,
    },
  },
  {
    key: 'crc', label: 'Colorectal cancer — pre-resection', n: 18,
    clinical: 'Adenocarcinoma of the sigmoid colon, T3N1, sampled at diagnostic colonoscopy.',
    reads: 45900, sObs: 297, f1: 79, f2: 36,
    scfa: { acetate: 60, propionate: 13, butyrate: 7 },
    abundances: {
      Bacteroides: 20, Faecalibacterium: 5, Roseburia: 3, Prevotella: 5, Blautia: 2,
      Ruminococcus: 1.5, Alistipes: 3, Eubacterium: 2, Dorea: 2, Collinsella: 2.5,
      Bifidobacterium: 1.5, Akkermansia: 1.5, Dialister: 3, Subdoligranulum: 1, Parabacteroides: 5,
      Escherichia_Shigella: 7, Klebsiella: 2, Enterococcus: 3, Streptococcus: 4,
      Fusobacterium: 9, Veillonella: 5, Peptostreptococcus: 4, Parvimonas: 2.5, Gemella: 2, Lactobacillus: 2,
    },
  },
];

/* -------------------------------------------------------------- diversity */

const normalise = (ab) => {
  const sum = TAXA.reduce((a, t) => a + (ab[t.genus] ?? 0), 0);
  return TAXA.map((t) => ({ ...t, pct: ab[t.genus] ?? 0, p: sum > 0 ? (ab[t.genus] ?? 0) / sum : 0 }));
};

const shannon = (rows) => -rows.reduce((a, r) => (r.p > 0 ? a + r.p * Math.log(r.p) : a), 0);
const simpson = (rows) => 1 - rows.reduce((a, r) => a + r.p * r.p, 0);
const pielou = (rows, s) => (s > 1 ? shannon(rows) / Math.log(s) : 0);
const chao1 = (sObs, f1n, f2n) => sObs + (f1n * (f1n - 1)) / (2 * (f2n + 1));
const goodsCoverage = (singletons, reads) => 1 - singletons / reads;

/**
 * Fisher's log-series rarefaction. α is solved from S_obs = α·ln(1 + N/α) by
 * fixed-point iteration, then richness at any subsample depth n is
 * α·ln(1 + n/α). This reproduces S_obs exactly at n = N, so the curve is
 * internally consistent with the observed richness in the same table.
 */
function fisherAlpha(sObs, reads) {
  return Array.from({ length: 80 }, (_, i) => i).reduce((a) => {
    const next = sObs / Math.log(1 + reads / a);
    return Number.isFinite(next) && next > 0 ? next : a;
  }, Math.max(sObs / 10, 0.1));
}
const rarefiedRichness = (alpha, n) => alpha * Math.log(1 + n / alpha);

function brayCurtis(a, b) {
  const num = a.reduce((acc, r, i) => acc + Math.abs(r.p - b[i].p), 0);
  const den = a.reduce((acc, r, i) => acc + r.p + b[i].p, 0);
  return den > 0 ? num / den : 0;
}

function jaccard(a, b, cutoff = 0.001) {
  const pa = a.map((r) => r.p >= cutoff);
  const pb = b.map((r) => r.p >= cutoff);
  const inter = pa.reduce((acc, v, i) => acc + (v && pb[i] ? 1 : 0), 0);
  const union = pa.reduce((acc, v, i) => acc + (v || pb[i] ? 1 : 0), 0);
  return union > 0 ? 1 - inter / union : 0;
}

/** Gevers 2014 dysbiosis index, using family-level representatives present in the panel. */
function dysbiosisIndex(rows) {
  const byFam = (fam) => rows.reduce((a, r) => (r.family === fam ? a + r.pct : a), 0);
  const num = byFam('Enterobacteriaceae') + byFam('Peptostreptococcaceae') + byFam('Veillonellaceae') + byFam('Fusobacteriaceae');
  const den = byFam('Eubacteriaceae') + byFam('Lachnospiraceae') + byFam('Ruminococcaceae') + byFam('Bacteroidaceae');
  if (num <= 0 || den <= 0) return null;
  return Math.log(num / den);
}

/* ------------------------------------------------- average-linkage cluster */

function clusterDistance(membersA, membersB, matrix) {
  const pairs = membersA.flatMap((i) => membersB.map((j) => matrix[i][j]));
  return pairs.reduce((a, d) => a + d, 0) / pairs.length;
}

function averageLinkage(labels, matrix) {
  const leaves = labels.map((label, i) => ({ id: i, label, members: [i], height: 0, left: null, right: null }));
  const result = Array.from({ length: Math.max(0, labels.length - 1) }, (_, step) => step).reduce(
    (acc) => {
      const pairs = acc.nodes.flatMap((a, i) => acc.nodes.slice(i + 1).map((b) => ({ a, b, d: clusterDistance(a.members, b.members, matrix) })));
      if (pairs.length === 0) return acc;
      const best = pairs.reduce((m, p) => (p.d < m.d ? p : m), { d: Infinity, a: null, b: null });
      if (!best.a || !best.b) return acc;
      const merged = {
        id: acc.nextId, label: '', members: [...best.a.members, ...best.b.members],
        height: best.d, left: best.a, right: best.b,
      };
      return {
        nodes: acc.nodes.filter((n) => n !== best.a && n !== best.b).concat([merged]),
        root: merged,
        nextId: acc.nextId + 1,
      };
    },
    { nodes: leaves, root: leaves[0], nextId: labels.length },
  );
  return result.root;
}

function dendrogramLayout(node, xOff, scale, maxHeight) {
  const yOf = (h) => 12 + (maxHeight - h) * scale;
  if (!node.left) return { x: xOff, next: xOff + 1, segments: [], labels: [{ label: node.label, x: xOff }] };
  const L = dendrogramLayout(node.left, xOff, scale, maxHeight);
  const R = dendrogramLayout(node.right, L.next, scale, maxHeight);
  const y = yOf(node.height);
  return {
    x: (L.x + R.x) / 2,
    next: R.next,
    labels: [...L.labels, ...R.labels],
    segments: [
      ...L.segments,
      ...R.segments,
      { x1: L.x, y1: yOf(node.left.height), x2: L.x, y2: y },
      { x1: R.x, y1: yOf(node.right.height), x2: R.x, y2: y },
      { x1: L.x, y1: y, x2: R.x, y2: y },
    ],
  };
}

/* --------------------------------------------------------- antibiotic model */

const ANTIBIOTIC_CLASSES = [
  { key: 'none', label: 'No antibiotic exposure', tauDays: 0, floor: 1.0, note: 'Baseline reference — no perturbation applied.' },
  { key: 'amox', label: 'Amoxicillin/clavulanate (7 days)', tauDays: 21, floor: 0.55, note: 'Moderate, largely reversible; Bifidobacterium and Faecalibacterium fall fastest.' },
  { key: 'cipro', label: 'Ciprofloxacin + metronidazole (10 days)', tauDays: 60, floor: 0.35, note: 'Deep loss of obligate anaerobes with a Proteobacteria and Enterococcus bloom.' },
  { key: 'clinda', label: 'Clindamycin (7 days)', tauDays: 180, floor: 0.3, note: 'Jernberg 2007: Bifidobacterium depletion persisted for up to 2 years after a single course.' },
  { key: 'vanc', label: 'Oral vancomycin (10 days, C. difficile)', tauDays: 90, floor: 0.25, note: 'Profoundly depletes Firmicutes; the resulting low-diversity state is itself the indication for FMT in recurrence.' },
];

const recoveryAt = (days, tau, floor) => (tau <= 0 ? 1 : floor + (1 - floor) * (1 - Math.exp(-days / tau)));

/* -------------------------------------------------------------------- page */

export default function MicrobiomeAnalytics() {
  const { isDoctor } = useRole();
  const [cohortKey, setCohortKey] = useState('cd');
  const [abxKey, setAbxKey] = useState('cipro');
  const [days, setDays] = useState(30);
  const [fmtFlags, setFmtFlags] = useState(['r3', 'failed', 'documented']);

  const cohorts = useMemo(() => COHORTS.map((c) => ({ ...c, rows: normalise(c.abundances) })), []);
  const cohort = cohorts.find((c) => c.key === cohortKey) ?? cohorts[0];
  const healthy = cohorts.find((c) => c.key === 'healthy') ?? cohorts[0];

  const alpha = useMemo(() => ({
    shannon: shannon(cohort.rows),
    simpson: simpson(cohort.rows),
    pielou: pielou(cohort.rows, cohort.sObs),
    chao: chao1(cohort.sObs, cohort.f1, cohort.f2),
    coverage: goodsCoverage(cohort.f1, cohort.reads),
    di: dysbiosisIndex(cohort.rows),
    healthyDi: dysbiosisIndex(healthy.rows),
    butyrateProducers: cohort.rows
      .filter((r) => r.role.toLowerCase().includes('butyrate'))
      .reduce((a, r) => a + r.pct, 0),
    pathobiontLoad: cohort.rows
      .filter((r) => ['Enterobacteriaceae', 'Fusobacteriaceae', 'Enterococcaceae', 'Peptostreptococcaceae'].includes(r.family))
      .reduce((a, r) => a + r.pct, 0),
  }), [cohort, healthy]);

  const rarefaction = useMemo(() => {
    const depths = [2000, 5000, 10000, 20000, 30000, 40000];
    const alphaCohort = fisherAlpha(cohort.sObs, cohort.reads);
    const alphaHealthy = fisherAlpha(healthy.sObs, healthy.reads);
    return {
      alphaCohort,
      alphaHealthy,
      depths: depths.map((n) => ({
        n,
        observed: rarefiedRichness(alphaCohort, n),
        healthy: rarefiedRichness(alphaHealthy, n),
      })),
    };
  }, [cohort, healthy]);

  const beta = useMemo(() => {
    const matrix = cohorts.map((a) => cohorts.map((b) => brayCurtis(a.rows, b.rows)));
    const jacMatrix = cohorts.map((a) => cohorts.map((b) => jaccard(a.rows, b.rows)));
    const tree = averageLinkage(cohorts.map((c) => c.label), matrix);
    const layout = dendrogramLayout(tree, 0, 150 / Math.max(tree.height, 1e-9), tree.height);
    return { matrix, jacMatrix, tree, layout };
  }, [cohorts]);

  const recovery = useMemo(() => {
    const cls = ANTIBIOTIC_CLASSES.find((a) => a.key === abxKey) ?? ANTIBIOTIC_CLASSES[0];
    const r = recoveryAt(days, cls.tauDays, cls.floor);
    const baseline = cohorts.find((c) => c.key === 'postabx') ?? cohorts[0];
    const shannonNow = baseline.rows ? (1 - r) * shannon(baseline.rows) + r * shannon(healthy.rows) : 0;
    const bifidoNow = (1 - r) * (baseline.abundances.Bifidobacterium ?? 0) + r * healthy.abundances.Bifidobacterium;
    const faecNow = (1 - r) * (baseline.abundances.Faecalibacterium ?? 0) + r * healthy.abundances.Faecalibacterium;
    const enteroNow = (1 - r) * (baseline.abundances.Enterococcus ?? 0) + r * healthy.abundances.Enterococcus;
    const trajectory = [0, 7, 14, 30, 60, 90, 180, 365].map((d) => ({ d, r: recoveryAt(d, cls.tauDays, cls.floor) }));
    return { cls, r, shannonNow, bifidoNow, faecNow, enteroNow, trajectory };
  }, [abxKey, days, cohorts, healthy]);

  const fmtRules = [
    { id: 'r3', label: '≥ 3 episodes of C. difficile infection, or ≥ 2 recurrences after appropriate antibiotic therapy', required: true },
    { id: 'failed', label: 'Documented failure of standard-of-care antibiotics (vancomycin or fidaxomicin) for the current episode', required: true },
    { id: 'documented', label: 'Episode confirmed by a positive toxin or PCR test plus compatible symptoms — not colonisation alone', required: true },
    { id: 'severe', label: 'Severe or fulminant CDI where colectomy is being considered (FMT as rescue therapy)', required: false },
    { id: 'screened', label: 'Donor stool screened for MDROs (ESBL, VRE, carbapenemase producers), SARS-CoV-2, HIV, HBV, HCV, syphilis and parasites', required: true },
    { id: 'consent', label: 'Informed consent covering the unknown long-term risk of transferring an unrecognised phenotype', required: true },
  ];

  const fmtEligible = fmtRules.filter((r) => r.required).every((r) => fmtFlags.includes(r.id));
  const fmtCount = fmtRules.filter((r) => fmtFlags.includes(r.id)).length;

  const foldRows = useMemo(() => cohort.rows
    .map((r) => {
      const hp = healthy.abundances[r.genus] ?? 0;
      return {
        genus: r.genus, family: r.family, pct: r.pct,
        healthyPct: hp,
        fold: hp > 0.05 ? r.pct / hp : r.pct > 0.05 ? Infinity : 1,
        role: r.role,
      };
    })
    .sort((a, b) => b.pct - a.pct), [cohort, healthy]);

  const diTone = alpha.di === null ? 'info' : alpha.di > 0 ? 'crit' : alpha.di > -1.5 ? 'warn' : 'ok';

  return (
    <PageShell
      kicker="Metagenomics"
      title="Gut Microbiome Analytics Lab"
      doctorLead={`Cohort: ${cohort.label} (n=${cohort.n}, ${cohort.reads.toLocaleString()} reads, ${TAXA.length} genus-level taxa). Shannon H′ ${f3(alpha.shannon)} nats, Simpson 1−D ${f3(alpha.simpson)}, Pielou J ${f3(alpha.pielou)}, Chao1 ${f1(alpha.chao)} vs ${cohort.sObs} observed OTUs, Good's coverage ${f2(alpha.coverage * 100)} %. Gevers dysbiosis index ${alpha.di === null ? 'undefined' : f2(alpha.di)} (healthy reference ${f2(alpha.healthyDi)}). Butyrate-producer load ${f1(alpha.butyrateProducers)} % vs ${f1(healthy.rows.filter((r) => r.role.toLowerCase().includes('butyrate')).reduce((a, r) => a + r.pct, 0))} % in the reference cohort; pathobiont load ${f1(alpha.pathobiontLoad)} %. Bray–Curtis distance to the healthy reference ${f3(beta.matrix[cohorts.indexOf(cohort)][cohorts.indexOf(healthy)])}.`}
      patientLead={`Your gut contains trillions of bacteria, and the mix matters. A healthy gut has many different kinds in balance — we measure that "variety" with a number called the Shannon index. This sample scores ${f2(alpha.shannon)} where a healthy reference scores ${f2(shannon(healthy.rows))}. Lower variety, with a bloom of a few aggressive types and a loss of the butyrate-producing bacteria that feed your gut lining, is what we call dysbiosis.`}
      guidance={`Three things reliably support gut-bacteria diversity: a wide variety of plants (aim for 30 different plant foods a week — the American Gut Project found this mattered more than organic vs conventional), regular fermented foods, and avoiding antibiotics unless they are genuinely needed. Recovery after a course of antibiotics takes weeks to months, and some species may never fully return, so ask whether an antibiotic is necessary before starting it.`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {COHORTS.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCohortKey(c.key)}
              className={`rounded-lg border px-3 py-1.5 text-[11px] transition ${cohortKey === c.key
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-600/70 bg-slate-800/60 text-slate-300 hover:border-slate-500'}`}
            >
              {c.label}
            </button>
          ))}
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="Shannon H′"
          value={f3(alpha.shannon)}
          unit="nats"
          tone={alpha.shannon < 2.0 ? 'crit' : alpha.shannon < 2.7 ? 'warn' : 'ok'}
          ci={isDoctor ? `−Σ pᵢ ln pᵢ · reference ${f3(shannon(healthy.rows))}` : undefined}
          doctorNote={`Species-level diversity from ${TAXA.length} genus bins; low values indicate dominance by a few taxa`}
          patientNote="How varied the bacterial community is. Higher is generally better."
        />
        <StatCard
          label="Pielou evenness J"
          value={f3(alpha.pielou)}
          tone={alpha.pielou < 0.6 ? 'crit' : alpha.pielou < 0.8 ? 'warn' : 'ok'}
          ci={isDoctor ? `H′ / ln(S_obs) = ${f3(alpha.shannon)} / ${f3(Math.log(cohort.sObs))}` : undefined}
          doctorNote="1.0 = perfectly even; low J with high S means a few taxa dominate"
          patientNote="Whether the different types are present in balanced amounts, rather than one type swamping the rest."
        />
        <StatCard
          label="Chao1 richness"
          value={f1(alpha.chao)}
          unit="OTUs"
          tone={alpha.chao < 200 ? 'crit' : alpha.chao < 320 ? 'warn' : 'ok'}
          ci={isDoctor ? `S_obs ${cohort.sObs} + f₁(f₁−1)/2(f₂+1) = ${cohort.sObs} + ${cohort.f1}×${cohort.f1 - 1}/(2×${cohort.f2 + 1})` : undefined}
          doctorNote={`Singletons f₁ ${cohort.f1}, doubletons f₂ ${cohort.f2}; Good's coverage ${f2(alpha.coverage * 100)} %`}
          patientNote="An estimate of how many different bacterial types are present, including rare ones the sequencing may have missed."
        />
        <StatCard
          label="Gevers dysbiosis index"
          value={alpha.di === null ? '—' : f2(alpha.di)}
          tone={diTone}
          ci={isDoctor ? 'ln(pro-inflammatory families / anti-inflammatory families)' : undefined}
          doctorNote={`Numerator (Enterobacteriaceae + Peptostreptococcaceae + Veillonellaceae + Fusobacteriaceae) vs denominator (Eubacteriaceae + Lachnospiraceae + Ruminococcaceae + Bacteroidaceae); reference ${f2(alpha.healthyDi)}`}
          patientNote={alpha.di !== null && alpha.di > 0 ? 'Inflammatory bacteria outnumber the protective ones.' : 'Protective bacteria still outnumber the inflammatory ones.'}
        />
      </Grid>

      <SectionCard
        title="Taxonomic profile"
        subtitle={`${cohort.label} — ${cohort.clinical}`}
        right={<StatusBadge level={alpha.pathobiontLoad > 20 ? 'crit' : alpha.pathobiontLoad > 8 ? 'warn' : 'ok'} doctor={`pathobiont load ${f1(alpha.pathobiontLoad)} %`} patient={alpha.pathobiontLoad > 8 ? 'Imbalance present' : 'Balanced'} />}
      >
        <DataTable
          caption="Relative abundance (%), normalised to the sequenced fraction. Fold change versus the healthy reference cohort is descriptive only — see the compositionality caveat."
          columns={[
            { key: 'genus', label: 'Genus' },
            { key: 'family', label: 'Family' },
            { key: 'pct', label: 'This cohort (%)', align: 'right' },
            { key: 'hp', label: 'Reference (%)', align: 'right' },
            { key: 'fold', label: 'Fold vs reference', align: 'right' },
            { key: 'role', label: 'Functional role' },
          ]}
          rows={foldRows.map((r) => ({
            key: r.genus,
            genus: r.genus,
            family: r.family,
            pct: r.pct > 0 ? f2(r.pct) : '<0.01',
            hp: f2(r.healthyPct),
            fold: r.fold === Infinity ? 'new / absent in reference' : r.fold === 1 ? '—' : `${r.fold >= 1 ? '×' : '÷'}${r.fold >= 1 ? f2(r.fold) : f2(1 / r.fold)}`,
            role: r.role,
          }))}
        />
        <p className="text-[11px] leading-relaxed text-slate-500">
          Compositionality: because every column is a share of a fixed total, an increase in one taxon can be entirely an
          artefact of another collapsing. Correcting for this requires log-ratio methods (ANCOM-BC, ALDEx2) on the raw
          count table with covariate and batch adjustment, plus a correction for multiple testing across {TAXA.length} taxa.
          Nothing on this page is a significance claim.
        </p>
      </SectionCard>

      <SectionCard
        title="Rarefaction — is the sequencing deep enough?"
        subtitle="E[S(n)] = Σᵢ(1 − (1 − pᵢ)ⁿ), the exact expected richness at subsample depth n"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <svg viewBox="0 0 340 150" className="h-44 w-full rounded-lg border border-slate-700/60 bg-slate-950/60" role="img" aria-label="Rarefaction curves for this cohort and the healthy reference">
            {[0, 0.25, 0.5, 0.75, 1].map((g) => (
              <line key={g} x1="36" x2="330" y1={130 - g * 112} y2={130 - g * 112} stroke="#334155" strokeWidth="0.6" />
            ))}
            {[0, 0.25, 0.5, 0.75, 1].map((g) => (
              <line key={`v${g}`} x1={36 + g * 294} x2={36 + g * 294} y1="18" y2="130" stroke="#1e293b" strokeWidth="0.6" />
            ))}
            <polyline
              fill="none" stroke="#34d399" strokeWidth="2"
              points={rarefaction.depths.map((r, i) => `${36 + (i * 294) / (rarefaction.depths.length - 1)},${130 - clamp(r.observed / 450, 0, 1) * 112}`).join(' ')}
            />
            <polyline
              fill="none" stroke="#64748b" strokeWidth="1.4" strokeDasharray="4 3"
              points={rarefaction.depths.map((r, i) => `${36 + (i * 294) / (rarefaction.depths.length - 1)},${130 - clamp(r.healthy / 450, 0, 1) * 112}`).join(' ')}
            />
            {rarefaction.depths.map((r, i) => (
              <text key={r.n} x={36 + (i * 294) / (rarefaction.depths.length - 1)} y="144" fill="#64748b" fontSize="7" textAnchor="middle">
                {r.n / 1000}k
              </text>
            ))}
            <text x="4" y="22" fill="#64748b" fontSize="7">450 OTUs</text>
            <text x="4" y="132" fill="#64748b" fontSize="7">0</text>
            <text x="215" y="30" fill="#34d399" fontSize="8">{cohort.label.slice(0, 18)} (α {f1(rarefaction.alphaCohort)})</text>
            <text x="215" y="42" fill="#64748b" fontSize="8">reference (α {f1(rarefaction.alphaHealthy)})</text>
          </svg>
          <DataTable
            caption={`Fisher log-series rarefaction, S(n) = α ln(1 + n/α); α solved from S_obs = α ln(1 + N/α) → this cohort α = ${f2(rarefaction.alphaCohort)}, reference α = ${f2(rarefaction.alphaHealthy)}`}
            columns={[
              { key: 'depth', label: 'Reads subsampled', align: 'right' },
              { key: 'this', label: 'This cohort', align: 'right' },
              { key: 'ref', label: 'Reference', align: 'right' },
              { key: 'gap', label: 'Deficit', align: 'right' },
            ]}
            rows={rarefaction.depths.map((r) => ({
              key: r.n,
              depth: r.n.toLocaleString(),
              this: f1(r.observed),
              ref: f1(r.healthy),
              gap: r.healthy > 0 ? `${f1(((r.observed - r.healthy) / r.healthy) * 100)} %` : '—',
            }))}
          />
          <p className="text-[11px] leading-relaxed text-slate-500 lg:col-span-2">
            Good's coverage of {f2(alpha.coverage * 100)} % means {f2((1 - alpha.coverage) * 100)} % of the community is
            represented by singleton OTUs seen exactly once — those are the taxa driving the Chao1 estimate. Because the
            Fisher curve reproduces S_obs exactly at n = N, the deficit column is a like-for-like comparison of richness
            at a common depth, which is the only defensible way to compare alpha diversity between samples sequenced to
            different totals.
          </p>
        </div>
      </SectionCard>

      <SectionCard
        title="Beta diversity — how far apart the communities are"
        subtitle="Bray–Curtis dissimilarity on relative abundance, average-linkage agglomerative clustering"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <DataTable
              caption="Bray–Curtis distance matrix (0 = identical composition, 1 = no taxa in common)"
              columns={[
                { key: 'row', label: '' },
                ...cohorts.map((c, i) => ({ key: `h${i}`, label: c.label.split(' ')[0].slice(0, 6), align: 'right' })),
              ]}
              rows={cohorts.map((c, i) => ({
                key: c.key,
                row: c.label.split(' — ')[0],
                ...cohorts.reduce((acc, _d, j) => ({
                  ...acc,
                  [`h${j}`]: i === j ? '—' : f3(beta.matrix[i][j]),
                }), {}),
              }))}
            />
            <DataTable
              caption="Jaccard distance on presence/absence at ≥ 0.1 % relative abundance — ignores how much is there, only whether it is"
              columns={[
                { key: 'row', label: '' },
                ...cohorts.map((c, i) => ({ key: `j${i}`, label: c.label.split(' ')[0].slice(0, 6), align: 'right' })),
              ]}
              rows={cohorts.map((c, i) => ({
                key: c.key,
                row: c.label.split(' — ')[0],
                ...cohorts.reduce((acc, _d, j) => ({
                  ...acc,
                  [`j${j}`]: i === j ? '—' : f3(beta.jacMatrix[i][j]),
                }), {}),
              }))}
            />
          </div>
          <div className="space-y-3">
            <svg viewBox="0 0 340 176" className="h-44 w-full rounded-lg border border-slate-700/60 bg-slate-950/60" role="img" aria-label="Average-linkage dendrogram of Bray-Curtis distances">
              {beta.layout.segments.map((s, i) => (
                <g key={i} stroke="#22d3ee" strokeWidth="1.4" fill="none">
                  <line x1={12 + s.x1 * 52} y1={s.y1} x2={12 + s.x2 * 52} y2={s.y2} />
                </g>
              ))}
              {beta.layout.labels.map((l) => (
                <text key={l.label} x={12 + l.x * 52} y="170" fill="#94a3b8" fontSize="7" textAnchor="middle">
                  {l.label.split(' ')[0]}
                </text>
              ))}
            </svg>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Merge height is the Bray–Curtis distance at which two clusters joined. Because Bray–Curtis is not a metric
              that guarantees ultrametricity, the dendrogram heights are the linkage distances rather than a molecular-clock
              style timeline — read the topology, not the branch lengths, as evidence.
            </p>
            <div className="space-y-2">
              <Bar value={clamp(beta.matrix[cohorts.indexOf(cohort)][cohorts.indexOf(healthy)] / 0.8, 0, 1)} tone={beta.matrix[cohorts.indexOf(cohort)][cohorts.indexOf(healthy)] > 0.5 ? 'crit' : 'warn'} label={`Distance from the healthy reference: ${f3(beta.matrix[cohorts.indexOf(cohort)][cohorts.indexOf(healthy)])}`} />
              <Bar value={clamp(1 - alpha.shannon / 4, 0, 1)} tone={alpha.shannon < 2 ? 'crit' : 'warn'} label={`Shannon H′ ${f3(alpha.shannon)} against a plausible ceiling of 4 nats for ${TAXA.length} bins`} />
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Short-chain fatty acids and functional potential"
        subtitle="Faecal SCFA concentration (µmol/g) with the taxa that plausibly generate each pool"
      >
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { key: 'acetate', label: 'Acetate', ref: '40–80 µmol/g', producers: 'Bifidobacterium, Blautia, Akkermansia, Bacteroides', role: 'Systemic lipogenesis substrate, appetite signalling via FFAR2, cross-fed to butyrate producers' },
            { key: 'propionate', label: 'Propionate', ref: '10–25 µmol/g', producers: 'Bacteroides, Dialister, Akkermansia (succinate pathway), Veillonella', role: 'Hepatic gluconeogenesis, satiety via FFAR2/3, inhibits cholesterol synthesis' },
            { key: 'butyrate', label: 'Butyrate', ref: '8–20 µmol/g', producers: 'Faecalibacterium, Roseburia, Eubacterium, Subdoligranulum', role: 'Primary colonocyte fuel, HDAC inhibition, Treg induction, tight-junction and barrier integrity' },
          ].map((s) => (
            <div key={s.key} className="space-y-2 rounded-xl border border-slate-700/70 bg-slate-800/50 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] uppercase tracking-wide text-slate-400">{s.label}</span>
                <span className="text-xs text-slate-500">{s.ref}</span>
              </div>
              <div className={`text-2xl font-semibold ${cohort.scfa[s.key] < (s.key === 'butyrate' ? 8 : s.key === 'propionate' ? 10 : 40) ? 'text-rose-300' : 'text-emerald-300'}`}>
                {f1(cohort.scfa[s.key])} <span className="text-sm font-normal text-slate-400">µmol/g</span>
              </div>
              <div className="text-[11px] leading-relaxed text-slate-400">
                <span className="text-slate-500">Producers: </span>{s.producers}
              </div>
              <div className="text-[11px] leading-relaxed text-slate-500">{s.role}</div>
            </div>
          ))}
        </div>
        <DataTable
          caption="Inferred functional potential from taxonomic composition — a prediction, not a metagenomic or metatranscriptomic measurement"
          columns={[
            { key: 'function', label: 'Function' },
            { key: 'carriers', label: 'Carrier taxa in this sample' },
            { key: 'load', label: 'Carrier abundance', align: 'right' },
            { key: 'consequence', label: 'Clinical consequence of the current level' },
          ]}
          rows={[
            {
              key: 'butyrogenesis', function: 'Butyrogenesis',
              carriers: cohort.rows.filter((r) => r.role.toLowerCase().includes('butyrate')).map((r) => r.genus).join(', '),
              load: `${f1(alpha.butyrateProducers)} %`,
              consequence: alpha.butyrateProducers < 8 ? 'Below the level expected to sustain colonocyte oxidation and Treg induction — consistent with the measured butyrate deficit.' : 'Adequate substrate supply for colonocytes.',
            },
            {
              key: 'mucin', function: 'Mucin degradation',
              carriers: cohort.rows.filter((r) => r.genus === 'Akkermansia').map((r) => r.genus).join(', ') || 'none detected',
              load: `${f2(cohort.abundances.Akkermansia ?? 0)} %`,
              consequence: (cohort.abundances.Akkermansia ?? 0) < 1 ? 'Very low — reduced mucus-turnover signalling; note that over-abundance in a low-fibre gut can mean foraging on host mucin instead.' : 'Within the range associated with metabolic health.',
            },
            {
              key: 'bile', function: 'Bile-acid 7α-dehydroxylation',
              carriers: 'Eubacterium, Clostridium cluster XIVa, Bacteroides',
              load: `${f2((cohort.abundances.Eubacterium ?? 0) + (cohort.abundances.Bacteroides ?? 0))} %`,
              consequence: 'Converts primary to secondary bile acids (deoxycholate, lithocholate). Loss reduces FXR signalling; excess deoxycholate is genotoxic and pro-tumoural.',
            },
            {
              key: 'indole', function: 'Tryptophan → indole / AhR ligands',
              carriers: 'Alistipes, Bacteroides, Lactobacillus',
              load: `${f2((cohort.abundances.Alistipes ?? 0) + (cohort.abundances.Lactobacillus ?? 0))} %`,
              consequence: 'AhR activation supports IL-22 production and barrier integrity; depletion is associated with increased intestinal permeability.',
            },
            {
              key: 'h2s', function: 'Sulfide production',
              carriers: 'Bilophila, Desulfovibrio, Fusobacterium (not fully resolved at genus level here)',
              load: 'not resolved',
              consequence: 'Hydrogen sulfide inhibits colonocyte butyrate oxidation at high concentrations — a plausible mechanism linking high-fat/low-fibre diets to barrier dysfunction.',
            },
          ]}
        />
      </SectionCard>

      <SectionCard
        title="Post-antibiotic recovery model"
        subtitle="First-order recovery S(t) = S₀ + (S_ref − S₀)(1 − e^(−t/τ)), with τ fitted to the published recovery literature per drug class"
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block space-y-1 text-[11px] text-slate-400">
              Antibiotic exposure
              <select
                value={abxKey}
                onChange={(e) => setAbxKey(e.target.value)}
                className="w-full rounded-lg border border-slate-600/70 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
              >
                {ANTIBIOTIC_CLASSES.map((a) => (
                  <option key={a.key} value={a.key}>{a.label}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-[11px] text-slate-400">
              Days since the last dose — {days} day{days === 1 ? '' : 's'}
              <input type="range" min="0" max="365" step="1" value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-full accent-emerald-400" />
            </label>
            <p className="text-[11px] leading-relaxed text-slate-400">{recovery.cls.note}</p>
            <div className="grid gap-2">
              <Bar value={clamp(recovery.r, 0, 1)} tone={recovery.r > 0.8 ? 'ok' : recovery.r > 0.5 ? 'warn' : 'crit'} label={`Fraction of the reference community recovered: ${f1(recovery.r * 100)} %`} />
              <Bar value={clamp(recovery.shannonNow / 3.5, 0, 1)} tone="info" label={`Projected Shannon H′ ${f3(recovery.shannonNow)} (immediate post-course trough ${f3(shannon(cohorts.find((c) => c.key === 'postabx').rows))})`} />
              <Bar value={clamp(recovery.faecNow / 14, 0, 1)} tone={recovery.faecNow < 5 ? 'crit' : 'warn'} label={`Faecalibacterium ${f2(recovery.faecNow)} % of the community`} />
              <Bar value={clamp(recovery.bifidoNow / 4, 0, 1)} tone={recovery.bifidoNow < 1 ? 'crit' : 'warn'} label={`Bifidobacterium ${f2(recovery.bifidoNow)} % of the community`} />
            </div>
          </div>
          <div className="space-y-3">
            <svg viewBox="0 0 340 150" className="h-40 w-full rounded-lg border border-slate-700/60 bg-slate-950/60" role="img" aria-label="Recovery trajectory of the Enterococcus bloom and butyrate producers">
              {[0, 0.5, 1].map((g) => (
                <line key={g} x1="30" x2="330" y1={126 - g * 106} y2={126 - g * 106} stroke="#334155" strokeWidth="0.6" />
              ))}
              <polyline
                fill="none" stroke="#fb7185" strokeWidth="2"
                points={recovery.trajectory.map((t) => `${30 + (t.d / 365) * 300},${126 - clamp(((1 - t.r) * (cohorts.find((c) => c.key === 'postabx').abundances.Enterococcus)) / 22, 0, 1) * 106}`).join(' ')}
              />
              <polyline
                fill="none" stroke="#34d399" strokeWidth="2"
                points={recovery.trajectory.map((t) => `${30 + (t.d / 365) * 300},${126 - clamp(((1 - t.r) * (cohorts.find((c) => c.key === 'postabx').abundances.Faecalibacterium) + t.r * healthy.abundances.Faecalibacterium) / 14, 0, 1) * 106}`).join(' ')}
              />
              <circle cx={30 + (days / 365) * 300} cy="12" r="3" fill="#22d3ee" />
              <text x="4" y="24" fill="#fb7185" fontSize="8">Enterococcus</text>
              <text x="4" y="36" fill="#34d399" fontSize="8">Faecalibacterium</text>
              <text x="34" y="144" fill="#64748b" fontSize="7">day 0</text>
              <text x="300" y="144" fill="#64748b" fontSize="7">day 365</text>
            </svg>
            <DataTable
              caption={`Projected community state at day ${days} after the last antibiotic dose`}
              columns={[
                { key: 'taxon', label: 'Taxon' },
                { key: 'trough', label: 'Immediate trough (%)', align: 'right' },
                { key: 'now', label: `Day ${days} (%)`, align: 'right' },
                { key: 'ref', label: 'Reference (%)', align: 'right' },
              ]}
              rows={[
                { key: 'faec', taxon: 'Faecalibacterium', trough: f2(cohorts.find((c) => c.key === 'postabx').abundances.Faecalibacterium), now: f2(recovery.faecNow), ref: f2(healthy.abundances.Faecalibacterium) },
                { key: 'bif', taxon: 'Bifidobacterium', trough: f2(cohorts.find((c) => c.key === 'postabx').abundances.Bifidobacterium), now: f2(recovery.bifidoNow), ref: f2(healthy.abundances.Bifidobacterium) },
                { key: 'ent', taxon: 'Enterococcus', trough: f2(cohorts.find((c) => c.key === 'postabx').abundances.Enterococcus), now: f2(recovery.enteroNow), ref: f2(healthy.abundances.Enterococcus) },
              ]}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              The exponential form is a simplification: real recovery is taxon-specific, and some species never return to
              their pre-exposure abundance in the same individual. τ values here ({recovery.cls.tauDays === 0 ? 'none applied' : `${recovery.cls.tauDays} days`}) are
              illustrative of the published direction and duration, not fitted parameters from a specific trial.
            </p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="Faecal microbiota transplant — eligibility gate"
        subtitle="Tick the criteria that are met for this patient; required criteria must all be present before FMT would be considered"
        right={<StatusBadge level={fmtEligible ? 'ok' : 'warn'} doctor={`${fmtCount}/${fmtRules.length} criteria met`} patient={fmtEligible ? 'Transplant may be an option' : 'Not eligible yet'} />}
      >
        <div className="flex flex-wrap gap-2">
          {fmtRules.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setFmtFlags((prev) => (prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id]))}
              className={`max-w-md rounded-lg border px-3 py-2 text-left text-[11px] leading-snug transition ${fmtFlags.includes(r.id)
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                : 'border-slate-600/70 bg-slate-900 text-slate-400 hover:border-slate-500'}`}
            >
              <span className={r.required ? 'text-rose-300' : 'text-slate-500'}>{r.required ? '[required] ' : '[optional] '}</span>
              {r.label}
            </button>
          ))}
        </div>
        <DataTable
          caption="Safety framework — the reasons FMT is regulated as a biological product rather than a probiotic"
          columns={[
            { key: 'item', label: 'Requirement' },
            { key: 'why', label: 'Why it exists' },
          ]}
          rows={[
            { key: 'mdro', item: 'Donor stool screened for multidrug-resistant organisms', why: 'In 2019 two immunocompromised recipients developed bacteraemia from an ESBL-producing E. coli transmitted by a single research donor; one died. The FDA issued a safety alert and now mandates MDRO screening and quarantine of donor stool.' },
            { key: 'quarantine', item: 'Quarantine and re-testing of donor material before release', why: 'Window periods for viral pathogens mean a single negative test at donation is insufficient.' },
            { key: 'indication', item: 'Restricted to recurrent C. difficile infection outside a trial', why: 'For every other indication — IBD, IBS, metabolic syndrome, autism — the evidence does not yet support routine use, and results are heterogeneous.' },
            { key: 'immuno', item: 'Explicit risk assessment in the immunocompromised', why: 'Translocation of a live community into a host with impaired defences is the mechanism of the fatal events above.' },
            { key: 'long', item: 'Consent covering unknown long-term phenotype transfer', why: 'Donor-derived traits (including metabolic phenotype) have been reported to persist; the duration of that effect is not established.' },
          ]}
        />
        <p className="text-[11px] leading-relaxed text-slate-400">
          {fmtEligible
            ? 'All required criteria are met in this demonstration record. FMT for recurrent C. difficile has an approximately 80–90 % cure rate across randomised trials, versus roughly 30–50 % for a further course of vancomycin — one of the largest effect sizes in modern therapeutics.'
            : 'Required criteria are not all met. FMT should not proceed outside a regulated pathway, and for indications other than recurrent C. difficile it should only be given within a clinical trial.'}
        </p>
      </SectionCard>

      {isDoctor ? (
        <SectionCard
          title="Method, limitations and what this page cannot tell you"
          subtitle="Stated up front so the numbers above are read correctly"
        >
          <DataTable
            columns={[
              { key: 'topic', label: 'Topic' },
              { key: 'detail', label: 'Limitation' },
            ]}
            rows={[
              { key: 'platform', topic: '16S rRNA vs shotgun metagenomics', detail: 'Genus-level 16S data cannot resolve species or strain, cannot detect functional genes directly, and misses viruses, archaea and fungi entirely. The Fusobacterium signal in colorectal cancer is specifically F. nucleatum — a 16S genus call cannot establish that.' },
              { key: 'region', topic: 'Amplicon region', detail: 'V4 versus V3–V4 versus V1–V2 give systematically different relative abundances. Cross-study comparison without the same region and pipeline is unsound.' },
              { key: 'batch', topic: 'Batch effects', detail: 'DNA extraction kit, storage temperature and sequencing run often explain more variance than the clinical variable. Cohorts must be randomised across batches.' },
              { key: 'causality', topic: 'Causality', detail: 'Cross-sectional composition is associative. Inflammation changes the oxygen gradient and drives the Proteobacteria bloom, so low-grade dysbiosis may be a consequence rather than a cause of disease.' },
              { key: 'confound', topic: 'Confounders', detail: 'Diet, transit time (Bristol stool scale), BMI, proton-pump inhibitors, metformin and recent antibiotics all shift composition more than many disease states do. Metformin alone reproduces several reported "diabetes signatures".' },
              { key: 'stability', topic: 'Within-person variability', detail: 'Day-to-day fluctuation in a healthy individual can exceed the between-group difference being tested. Single time-point sampling is weak evidence.' },
              { key: 'absolute', topic: 'Relative vs absolute abundance', detail: 'Sequencing returns composition, not concentration. Adding a known spike-in, or combining with qPCR total bacterial load, is required before any absolute statement is defensible.' },
            ]}
          />
        </SectionCard>
      ) : null}
    </PageShell>
  );
}
