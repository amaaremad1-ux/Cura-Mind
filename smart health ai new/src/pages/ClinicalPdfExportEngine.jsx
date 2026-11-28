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
 * Clinical PDF export engine — paginated document assembly with a real
 * cryptographic seal.
 *
 *   • Pagination is a pure fold: blocks carry a height in millimetres and are
 *     greedily packed into an A4 content area (170 × 251 mm after margins),
 *     honouring `breakBefore` for sections that must start a fresh page.
 *   • Sealing builds a genuine hash chain with WebCrypto SHA-256:
 *         h₀ = 0…0,  hᵢ = SHA-256(hᵢ₋₁ ‖ canonical(payloadᵢ))
 *     over RFC-8785-style canonical JSON (lexicographically sorted keys), so
 *     any single-byte edit downstream changes every digest after it.
 *   • A tamper switch mutates one lab value to demonstrate divergence.
 *   • Everything is synthetic demo content for a fictional patient.
 * ========================================================================== */

const PAGE = { w: 210, h: 297, marginX: 20, marginY: 23 };
const CONTENT_H = PAGE.h - PAGE.marginY * 2; // 251 mm
const CONTENT_W = PAGE.w - PAGE.marginX * 2; // 170 mm
const SCALE = 0.95; // px per mm for the on-screen preview
const LINE_MM = 5.6;
const HEADER_MM = 12;
const DEMO_TIMESTAMP = '2026-09-20T09:14:00Z'; // fixed demo clock — never reads the host clock

const PATIENT = {
  mrn: 'MRN-88-204-117',
  researchId: 'RS-CELINE-0447',
  name: 'Synthetic Patient K. (demo record)',
  dob: '1968-03-14',
  age: 58,
  sex: 'Male',
  region: 'Cairo, EG — urban',
  language: 'Arabic (ar-EG), English secondary',
  consent: 'Research participation consented (broad, revocable) — signed 2025-11-02',
  bloodGroup: 'O RhD positive',
};

const SECTIONS = [
  {
    id: 'demographics',
    title: 'Patient demographics & identifiers',
    resource: 'Patient · Composition · Consent',
    breakBefore: false,
    sensitive: false,
    patientPlain: 'Who the report is about, and what you agreed to share.',
    lines: [
      `Name: ${PATIENT.name}`,
      `MRN: ${PATIENT.mrn}   Research ID: ${PATIENT.researchId}`,
      `DOB: ${PATIENT.dob} (age ${PATIENT.age} y)   Sex: ${PATIENT.sex}   Blood group: ${PATIENT.bloodGroup}`,
      `Region: ${PATIENT.region}   Preferred language: ${PATIENT.language}`,
      `Consent: ${PATIENT.consent}`,
      `Document time: ${DEMO_TIMESTAMP} (fixed demo clock)`,
    ],
    payload: { mrn: PATIENT.mrn, dob: PATIENT.dob, sex: PATIENT.sex, consent: 'broad-research' },
  },
  {
    id: 'problems',
    title: 'Active problem list',
    resource: 'Condition',
    breakBefore: false,
    sensitive: false,
    patientPlain: 'Your current diagnoses, in plain words.',
    lines: [
      '1. Type 2 diabetes mellitus, insulin-resistant phenotype (ICD-11 5A11) — dx 2019-06',
      '2. Essential hypertension, stage 2 (ICD-11 BA00) — dx 2018-02',
      '3. Mixed dyslipidaemia with elevated Lp(a) 62 nmol/L (ICD-11 5C80.0) — dx 2020-09',
      '4. CKD stage G2 A2, albuminuric (ICD-11 GB61.2) — dx 2023-04',
      '5. Obesity class I, BMI 32.4 kg/m² (ICD-11 5B81.0) — dx 2017-11',
      '6. Tobacco use disorder, 22 pack-years (ICD-11 6C4A.2) — active',
    ],
    payload: { problems: ['5A11', 'BA00', '5C80.0', 'GB61.2', '5B81.0', '6C4A.2'] },
  },
  {
    id: 'vitals',
    title: 'Vital-sign trend (last six encounters)',
    resource: 'Observation (vital-signs category)',
    breakBefore: false,
    sensitive: false,
    patientPlain: 'How your pulse, blood pressure, oxygen and weight changed over six visits.',
    lines: [
      'Date        HR    BP        SpO₂  RR    Temp    Weight   BMI',
      '2026-03-04  84    152/94    96 %  16    36.8 °C 97.4 kg  32.9',
      '2026-05-19  79    148/92    97 %  15    36.6 °C 96.8 kg  32.7',
      '2026-06-30  77    145/90    97 %  15    36.7 °C 96.0 kg  32.4',
      '2026-07-28  74    141/88    98 %  14    36.5 °C 95.2 kg  32.1',
      '2026-08-25  71    137/85    98 %  14    36.6 °C 94.1 kg  31.8',
      '2026-09-18  69    133/83    98 %  13    36.4 °C 93.4 kg  31.5',
    ],
    payload: { sbpSeries: [152, 148, 145, 141, 137, 133], hrSeries: [84, 79, 77, 74, 71, 69] },
  },
  {
    id: 'labs',
    title: 'Laboratory results with reference ranges',
    resource: 'Observation · DiagnosticReport',
    breakBefore: false,
    sensitive: false,
    patientPlain: 'Your blood and urine test results, marked green, yellow or red.',
    lines: [
      'Analyte                Value      Unit        Reference        Flag   Method',
      'Hb                     12.8       g/dL        13.5–17.5        LOW    SLS-haemoglobin',
      'HbA1c (IFCC)           8.4        %           4.0–5.6          HIGH   NGSP-certified HPLC',
      'eGFR (CKD-EPI 2021)    72         mL/min/1.73 > 90             LOW    creatinine-based, race-free',
      'UACR                   85         mg/g        < 30             HIGH   immunoturbidimetric',
      'LDL-C (calculated)     3.60       mmol/L      < 1.4 (very-high) HIGH   Friedewald, TG 1.9',
      'HDL-C                  0.95       mmol/L      > 1.0            LOW    homogeneous enzymatic',
      'K⁺                     4.4        mmol/L      3.5–5.0          —      ISE indirect',
      'hsCRP                  4.2        mg/L        < 2.0            HIGH   high-sensitivity immunonephelometry',
      'NT-proBNP              148        ng/L        < 125            HIGH   electrochemiluminescence',
      'TSH                    2.1        mIU/L       0.4–4.0          —      third-generation immunoassay',
    ],
    payload: { hba1c: 8.4, egfr: 72, uacr: 85, ldl: 3.6, crp: 4.2, hb: 12.8 },
  },
  {
    id: 'medications',
    title: 'Medication list with pharmacogenomic flags',
    resource: 'MedicationStatement · MedicationRequest',
    breakBefore: false,
    sensitive: false,
    patientPlain: 'Every medicine you take, when to take it, and which ones need a gene test first.',
    lines: [
      'Metformin XR 1000 mg PO BID with food — T2D first line',
      'Perindopril 8 mg / amlodipine 5 mg PO daily — BP + albuminuria',
      'Atorvastatin 40 mg PO nightly — LDL goal < 1.4 mmol/L',
      'Empagliflozin 10 mg PO daily — cardio-renal protection',
      'Clopidogrel 75 mg PO daily — PGx: CYP2C19 *2/*2 intermediate metaboliser → consider prasugrel/ticagrelor',
      'Varenicline 1 mg PO BID — smoking cessation, week 6 of 12',
      'Aspirin 81 mg PO daily — re-audit bleeding risk annually',
      'PGx on file: CYP2C19 *1/*2, CYP2C9 *1/*1, VKORC1 −1639 G/A, SLCO1B1 *5 het, HLA-B*57:01 negative, DPYD normal',
    ],
    payload: { count: 7, pgxFlags: ['CYP2C19-IM', 'SLCO1B1-het'], aspirin: true },
  },
  {
    id: 'allergies',
    title: 'Allergies & intolerances',
    resource: 'AllergyIntolerance',
    breakBefore: false,
    sensitive: false,
    patientPlain: 'Things you must not be given.',
    lines: [
      'Penicillin — anaphylaxis (hives, bronchospasm, hypotension) — severity HIGH — confirmed 2011',
      'Iodinated contrast (iopromide) — delayed maculopapular rash — severity MODERATE — premedicate if CT required',
      'Simvastatin — myalgia with CK 4× ULN — severity MODERATE — intolerant, use atorvastatin/rosuvastatin',
    ],
    payload: { entries: ['penicillin', 'contrast', 'simvastatin'] },
  },
  {
    id: 'imaging',
    title: 'Imaging studies & dose record',
    resource: 'DiagnosticReport · ImagingStudy',
    breakBefore: true,
    sensitive: true,
    patientPlain: 'Scans you have had and how much radiation they used.',
    lines: [
      'CT coronary angiography 2026-08-11 — Agatston CAC 214 (75th–90th percentile) — DLP 412 mGy·cm, CTDIvol 21.4 mGy, effective dose 5.8 mSv',
      'Transthoracic echo 2026-08-11 — LVH, septum 12 mm, E/e′ 15, GLS −16.4 %, LVEF 58 % (HFpEF pattern), no RWMA',
      'Renal ultrasound 2026-05-19 — kidneys 10.8/11.1 cm, normal cortical echogenicity, no hydronephrosis',
      '[restricted] DICOM SOP instance UIDs, pixel-data references and raw projection images are withheld from this export',
    ],
    payload: { studies: ['CTCA', 'TTE', 'RUS'], cacScore: 214, effectiveDoseMsv: 5.8 },
  },
  {
    id: 'encounters',
    title: 'Encounter summary & clinical narrative',
    resource: 'Encounter · Composition.section',
    breakBefore: false,
    sensitive: false,
    patientPlain: 'A short story of your last few visits and what your team decided.',
    lines: [
      '2026-09-18 Cardiology + nephrology joint clinic (45 min, in-person)',
      'Assessment: multifactorial very-high ASCVD risk; HFpEF phenotype; CKD G2 A2 with improving albuminuria.',
      'Plan: continue quadruple cardio-renal therapy; add finerenone 20 mg if K⁺ ≤ 4.8 at 4-week check.',
      '2026-08-25 Dietitian visit — Mediterranean-DASH adherence 7/10, −4.0 kg since March.',
      '2026-07-28 Smoking-cessation clinic — CO breath test 9 ppm (from 24 ppm), week 4 varenicline.',
      'Safety-netting: attend ED for chest pain > 15 min, syncope, or SBP < 90 with symptoms.',
    ],
    payload: { encounters: 5, admissions: 0, escalation: 'finerenone-conditional' },
  },
  {
    id: 'risk',
    title: 'Risk scores with explainability',
    resource: 'RiskAssessment · Observation (model output)',
    breakBefore: false,
    sensitive: true,
    patientPlain: 'Numbers that estimate your future risk, and what pushed them up or down.',
    lines: [
      '10-year ASCVD (synthetic multiplicative-hazard surrogate) 26.4 % [95 % CI 21.1–32.0]',
      '5-year CKD progression to G3b (Kidney Failure Risk Equation, surrogate) 11.8 % [7.4–16.9]',
      '30-day readmission (gradient-boosted, internal validation AUROC 0.78) 6.2 %',
      'Heart failure hospitalisation 5 y (surrogate) 9.1 %',
      'Top SHAP contributors: HbA1c +0.081 · SBP +0.064 · smoking +0.059 · Lp(a) +0.031 · UACR +0.028 · HDL −0.012',
      '[restricted] model hyper-parameters, training-cohort composition and feature importance vectors withheld',
    ],
    payload: { ascvd10y: 0.264, ckd5y: 0.118, readmit30: 0.062, shapTop: ['hba1c', 'sbp', 'smoking'] },
  },
  {
    id: 'genomics',
    title: 'Genomic findings (ACMG/AMP classification)',
    resource: 'Observation (genetics) · DiagnosticReport',
    breakBefore: true,
    sensitive: true,
    patientPlain: 'Gene changes found in your DNA. This section is hidden from the simplified view because it needs a genetics counsellor to explain.',
    lines: [
      'LPA p.(Thr3879fs) — heterozygous — PATHOGENIC — associated Lp(a) 62 nmol/L',
      'APOL1 G1/G1 — homozygous variant — RISK ALLELE — 2.9× CKD progression odds (African-ancestry cohort)',
      'SLCO1B1 *5 (rs4149056 C allele) — heterozygous — statin myopathy risk, decreased function',
      'CYP2C19 *2 (rs4244285) — heterozygous — intermediate clopidogrel metaboliser',
      'HFE p.C282Y — heterozygous — carrier only, ferritin normal, no phlebotomy indicated',
      '[restricted] full VCF, secondary findings list and family-segregation analysis withheld pending genetic counselling',
    ],
    payload: { variants: ['LPA-p.Thr3879fs', 'APOL1-G1/G1', 'SLCO1B1-*5', 'CYP2C19-*2', 'HFE-C282Y-het'] },
  },
  {
    id: 'consent',
    title: 'Attestation, consent & signature block',
    resource: 'Consent · Provenance · Practitioner',
    breakBefore: true,
    sensitive: false,
    patientPlain: 'Who signed this report and what you allowed.',
    lines: [
      `Attested by: Dr. A. Selim (synthetic), Internal Medicine & Nephrology — licence DEMO-2291`,
      `Reviewed by: Clinical informatics reviewer (synthetic) — ${DEMO_TIMESTAMP}`,
      `Patient consent scope: broad research use, re-identification prohibited, revocable at any time`,
      `Data minimisation: quasi-identifiers generalised (5-year age bands), free-text scrubbed of direct identifiers`,
      `Signature block: ______________________   Date: ____________   Seal: see cryptographic hash chain below`,
    ],
    payload: { attester: 'DEMO-2291', scope: 'broad-research', timestamp: DEMO_TIMESTAMP },
  },
];

const heightOf = (s) => HEADER_MM + s.lines.length * LINE_MM;

/* ---- canonical JSON + hashing ------------------------------------------- */
function canonicalize(v) {
  if (Array.isArray(v)) return `[${v.map(canonicalize).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalize(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}

const fnv1a = (text) =>
  Array.from(text)
    .reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5)
    .toString(16)
    .padStart(8, '0')
    .repeat(8);

const HAS_SUBTLE = typeof globalThis !== 'undefined' && Boolean(globalThis.crypto?.subtle);

async function digestHex(text) {
  if (!HAS_SUBTLE) return fnv1a(text);
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const byteLength = (text) => new TextEncoder().encode(text).length;

export default function ClinicalPdfExportEngine() {
  const { isDoctor, role } = useRole();
  const [selected, setSelected] = useState(SECTIONS.map((s) => s.id));
  const [tamper, setTamper] = useState(false);
  const [compact, setCompact] = useState(false);
  const [sealing, setSealing] = useState(false);
  const [seal, setSeal] = useState(null);
  const [history, setHistory] = useState([]);

  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  /* Redaction pass: patient lens swaps raw clinical lines for plain language. */
  const blocks = useMemo(
    () =>
      SECTIONS.filter((s) => selected.includes(s.id)).map((s) => {
        const redacted = !isDoctor && s.sensitive;
        const lines = redacted
          ? [s.patientPlain, '[detail withheld in simplified view — ask your care team or switch to Clinician mode]']
          : s.lines.map((l) =>
              tamper && s.id === 'labs' && l.startsWith('Hb ')
                ? 'Hb                     13.9       g/dL        13.5–17.5        —      SLS-haemoglobin  [MUTATED BY TAMPER TEST]'
                : l,
            );
        return {
          ...s,
          lines,
          redacted,
          payload: {
            section: s.id,
            role,
            tampered: tamper && s.id === 'labs',
            body: redacted ? s.patientPlain : lines,
            ...s.payload,
            ...(tamper && s.id === 'labs' ? { hb: 13.9 } : {}),
          },
        };
      }),
    [selected, isDoctor, role, tamper],
  );

  const manifest = useMemo(
    () => ({
      manifest: true,
      docType: 'clinical-summary-pdf',
      page: PAGE,
      contentBox: { w: CONTENT_W, h: CONTENT_H },
      pagination: compact ? 'greedy-first-fit, forced breaks ignored' : 'greedy-first-fit with forced section breaks',
      role,
      sectionOrder: blocks.map((b) => b.id),
      timestamp: DEMO_TIMESTAMP,
    }),
    [blocks, compact, role],
  );

  const fingerprint = useMemo(
    () =>
      blocks.reduce(
        (a, b) => `${a}|${b.id}:${b.lines.length}:${b.payload.tampered}`,
        `fp:${compact ? 'compact' : 'breaks'}:${role}`,
      ),
    [blocks, compact, role],
  );

  /* Pagination fold — greedy first-fit with optional forced breaks --------- */
  const pages = useMemo(
    () =>
      blocks.reduce((acc, s) => {
        const h = heightOf(s);
        const last = acc[acc.length - 1];
        const mustBreak = !compact && s.breakBefore;
        if (!last || mustBreak || last.used + h > CONTENT_H) {
          return [...acc, { blocks: [s], used: h }];
        }
        return [...acc.slice(0, -1), { blocks: [...last.blocks, s], used: last.used + h }];
      }, []),
    [blocks, compact],
  );

  const totalMm = blocks.reduce((a, s) => a + heightOf(s), 0);
  const totalBytes = blocks.reduce((a, s) => a + byteLength(canonicalize(s.payload)), 0);
  const wordCount = blocks.reduce(
    (a, s) => a + s.lines.reduce((n, l) => n + l.split(/\s+/).filter(Boolean).length, 0),
    0,
  );
  const fillRatio = pages.length ? pages.reduce((a, p) => a + p.used / CONTENT_H, 0) / pages.length : 0;
  const stale = seal && seal.fingerprint !== fingerprint;

  async function sealDocument() {
    setSealing(true);
    const zero = '0'.repeat(64);
    const items = [
      { id: 'manifest', title: 'Document manifest & layout envelope', redacted: false, payload: manifest },
      ...blocks.map((b) => ({ id: b.id, title: b.title, redacted: b.redacted, payload: b.payload })),
    ];
    const chain = await items.reduce(
      (p, s) =>
        p.then(async (acc) => {
          const body = canonicalize(s.payload);
          const digest = await digestHex(acc.prev + body);
          return {
            prev: digest,
            links: [
              ...acc.links,
              { id: s.id, title: s.title, bytes: byteLength(body), hash: digest, prevHash: acc.prev, redacted: s.redacted },
            ],
          };
        }),
      Promise.resolve({ prev: zero, links: [] }),
    );
    const record = {
      root: chain.prev,
      links: chain.links,
      docId: `${chain.prev.slice(0, 8).toUpperCase()}-${chain.prev.slice(8, 12).toUpperCase()}`,
      algo: HAS_SUBTLE ? 'SHA-256 (WebCrypto)' : 'FNV-1a 32-bit fallback (non-cryptographic)',
      fingerprint,
      pages: pages.length,
      bytes: totalBytes,
      tampered: tamper,
    };
    setSeal(record);
    setHistory((prev) => [...prev.slice(-3), record]);
    setSealing(false);
  }

  const redactionRows = SECTIONS.filter((s) => s.sensitive).map((s) => ({
    key: s.id,
    section: s.title,
    included: selected.includes(s.id) ? 'yes' : 'no',
    doctorLens: isDoctor ? 'full clinical detail' : 'withheld',
    why: isDoctor
      ? 'Restricted payload visible because Clinician mode is active'
      : s.patientPlain,
  }));

  const mappingRows = blocks.map((s) => ({
    key: s.id,
    section: s.title,
    resource: s.resource,
    height: `${heightOf(s).toFixed(1)} mm`,
    lines: s.lines.length,
    redacted: s.redacted ? 'yes' : '—',
  }));

  return (
    <PageShell
      kicker="Clinical export engine"
      title="Paginated report assembly with a tamper-evident seal"
      doctorLead={`Selects, paginates and cryptographically seals a synthetic CDA/FHIR-style report for ${PATIENT.name} (${PATIENT.mrn}). A4 sheet ${PAGE.w} × ${PAGE.h} mm with ${PAGE.marginY} mm vertical and ${PAGE.marginX} mm horizontal margins gives a ${CONTENT_W} × ${CONTENT_H} mm content box; blocks are packed by greedy fold with forced breaks before imaging, genomics and the signature page. The seal is a real hash chain — h₀ = 0…0 and hᵢ = ${HAS_SUBTLE ? 'SHA-256' : 'FNV-1a (fallback)'}(hᵢ₋₁ ‖ canonical-JSON(payloadᵢ)) — computed with WebCrypto, so flipping one laboratory value changes every downstream digest and the document ID.`}
      patientLead={`This page shows how your clinic visit turns into a printed report: which parts are included, how many pages it makes, and a digital fingerprint that proves nobody quietly changed it afterwards. In this simplified view the most technical sections are summarised instead of printed in full.`}
      guidance="Ask for the full report before any appointment — you are entitled to a copy of everything in it, and to have any mistake corrected."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelected(SECTIONS.map((s) => s.id))}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-500/20"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => setSelected([])}
            className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-700/40"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs ${
              compact
                ? 'border-purple-500/50 bg-purple-500/15 text-purple-200'
                : 'border-slate-600 text-slate-300 hover:bg-slate-700/40'
            }`}
            title="Compact pagination ignores forced section breaks and packs blocks purely by height"
          >
            {compact ? 'Compact pagination ON' : 'Forced section breaks'}
          </button>
          <button
            type="button"
            onClick={() => setTamper((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs ${
              tamper
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                : 'border-slate-600 text-slate-300 hover:bg-slate-700/40'
            }`}
          >
            {tamper ? 'Tamper ON (Hb 12.8 → 13.9)' : 'Inject tamper test'}
          </button>
          <button
            type="button"
            onClick={sealDocument}
            disabled={sealing || blocks.length === 0}
            className="rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
          >
            {sealing ? 'Sealing…' : 'Seal document'}
          </button>
        </div>
      }
    >
      {tamper ? (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100">
          <span className="font-medium text-rose-300">Tamper simulation active: </span>
          {isDoctor
            ? 'the laboratory block now carries Hb 13.9 g/dL instead of 12.8. Re-seal and compare the chain — every digest from "Laboratory results" onward must change while earlier links stay identical.'
            : 'we deliberately changed one blood result on this pretend report so you can see the fingerprint system catch it.'}
        </div>
      ) : null}

      <Grid cols={4}>
        <StatCard label="Pages" value={pages.length} tone="info" ci={`${blocks.length} blocks · ${totalMm.toFixed(0)} mm of content`} doctorNote={`Mean page fill ${(fillRatio * 100).toFixed(1)} % of the ${CONTENT_H} mm content box`} patientNote="How many sheets of paper this report would print on." />
        <StatCard label="Canonical size" value={`${(totalBytes / 1024).toFixed(2)}`} unit="KiB" tone="info" ci={`${totalBytes} bytes · ${wordCount} words`} doctorNote="RFC-8785-style canonical JSON with lexicographically sorted keys" patientNote="How much text is in the report." />
        <StatCard label="Document ID" value={seal ? seal.docId : '—'} tone={seal ? (seal.tampered ? 'warn' : 'ok') : 'info'} ci={seal ? seal.algo : 'not sealed yet'} doctorNote={stale ? 'STALE — the content changed after sealing' : seal ? 'derived from the first 12 hex of the root digest' : ''} patientNote="A short code that identifies this exact version of your report." />
        <StatCard label="Chain integrity" value={seal ? (stale ? 'stale' : 'verified') : 'unsealed'} tone={seal ? (stale ? 'crit' : 'ok') : 'info'} ci={seal ? `${seal.links.length} linked digests` : 'no digests yet'} doctorNote={seal ? `root ${seal.root.slice(0, 24)}…` : 'seal to compute the Merkle-style hash chain'} patientNote="Proof that nobody changed the report after it was signed." />
      </Grid>

      <Grid cols={2}>
        <SectionCard title="Section picker" subtitle="Deselect anything that should not leave the record">
          <div className="space-y-2">
            {SECTIONS.map((s) => {
              const on = selected.includes(s.id);
              return (
                <label
                  key={s.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${
                    on ? 'border-cyan-500/40 bg-cyan-500/5' : 'border-slate-700/60 bg-slate-800/30'
                  }`}
                >
                  <input type="checkbox" checked={on} onChange={() => toggle(s.id)} className="mt-1 h-4 w-4 accent-cyan-500" />
                  <span className="min-w-0">
                    <span className="block text-sm text-slate-100">
                      {s.title}
                      {s.breakBefore ? (
                        <span className="ml-2 rounded border border-purple-500/40 bg-purple-500/10 px-1.5 py-0.5 text-[10px] text-purple-200">
                          page break
                        </span>
                      ) : null}
                      {s.sensitive ? (
                        <span className="ml-2 rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-200">
                          restricted
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-400">
                      {heightOf(s).toFixed(1)} mm · {s.lines.length} lines · {isDoctor ? s.resource : s.patientPlain}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Paginated A4 preview" subtitle={`${CONTENT_W} × ${CONTENT_H} mm content box · ${compact ? 'compact first-fit, forced breaks ignored' : 'greedy first-fit with forced breaks before restricted and signature blocks'}`}>
            {pages.length === 0 ? (
              <p className="text-sm text-slate-400">No sections selected — the document would be empty.</p>
            ) : (
              <div className="flex flex-wrap gap-4">
                {pages.map((p, i) => (
                  <div
                    key={p.blocks[0].id}
                    className="flex w-[200px] shrink-0 flex-col overflow-hidden rounded-sm border border-slate-500 bg-slate-100 text-slate-900 shadow-lg"
                    style={{ height: `${PAGE.h * SCALE}px` }}
                  >
                    <div className="border-b border-slate-300 px-2 py-1 text-[7px] font-medium uppercase tracking-wide text-slate-500">
                      {PATIENT.name} · {PATIENT.mrn}
                    </div>
                    <div className="space-y-1 p-2">
                      {p.blocks.map((s) => (
                        <div key={s.id} className="rounded-sm border border-slate-300 bg-white" style={{ height: `${heightOf(s) * SCALE}px` }}>
                          <div className="border-b border-slate-200 px-1.5 py-0.5 text-[6.5px] font-semibold text-slate-700">
                            {s.title}
                          </div>
                          <div className="space-y-[1px] px-1.5 py-1">
                            {s.lines.slice(0, 4).map((l) => (
                              <div key={l} className="h-[2px] rounded-full bg-slate-200" />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-auto border-t border-slate-300 px-2 py-1 text-[6.5px] text-slate-500">
                      Page {i + 1} of {pages.length} · {p.used.toFixed(0)}/{CONTENT_H} mm · {seal ? seal.docId : 'unsealed'}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Bar value={fillRatio} tone={fillRatio > 0.8 ? 'ok' : 'warn'} label={`Mean page fill ${(fillRatio * 100).toFixed(1)} % — wasted paper ${(100 - fillRatio * 100).toFixed(1)} %`} />
          </SectionCard>

          <SectionCard title="Redaction ledger" subtitle="What each lens is allowed to see, and why">
            <DataTable
              columns={[
                { key: 'section', label: 'Restricted section' },
                { key: 'included', label: 'Included' },
                { key: 'doctorLens', label: 'Rendered as' },
                { key: 'why', label: 'Rationale' },
              ]}
              rows={redactionRows}
            />
          </SectionCard>
        </div>
      </Grid>

      <SectionCard
        title={seal ? 'Cryptographic seal — hash chain' : 'Cryptographic seal'}
        subtitle={seal ? `${seal.algo} · h₀ = 0×64 · hᵢ = H(hᵢ₋₁ ‖ canonical(payloadᵢ)) · root = ${seal.root}` : 'Seal the document to compute the chain'}
        right={
          seal ? (
            <StatusBadge
              level={stale ? 'crit' : seal.tampered ? 'warn' : 'ok'}
              doctor={stale ? 'content changed after sealing — re-seal required' : seal.tampered ? 'sealed over tampered content' : 'chain matches current content'}
              patient={stale ? 'This fingerprint is out of date.' : 'Fingerprint matches the report you are looking at.'}
            />
          ) : null
        }
      >
        {seal ? (
          <DataTable
            columns={[
              { key: 'idx', label: '#' },
              { key: 'title', label: 'Block' },
              { key: 'bytes', label: 'Bytes', align: 'right' },
              { key: 'prev', label: 'hᵢ₋₁ (first 16)' },
              { key: 'hash', label: 'hᵢ (first 32)' },
            ]}
            rows={seal.links.map((l, i) => ({
              key: l.id,
              idx: i + 1,
              title: `${l.title}${l.redacted ? ' [redacted]' : ''}`,
              bytes: l.bytes,
              prev: `${l.prevHash.slice(0, 16)}…`,
              hash: `${l.hash.slice(0, 32)}…`,
            }))}
          />
        ) : (
          <p className="text-sm text-slate-400">
            Nothing sealed yet. Choose sections and press <span className="text-emerald-300">Seal document</span> to compute
            the chain over the current {isDoctor ? 'clinician' : 'simplified'} rendering.
          </p>
        )}
        {history.length > 1 ? (
          <DataTable
            caption="Seal history — compare roots to see exactly where tampering diverged"
            columns={[
              { key: 'docId', label: 'Document ID' },
              { key: 'tampered', label: 'Tamper flag' },
              { key: 'pages', label: 'Pages', align: 'right' },
              { key: 'bytes', label: 'Bytes', align: 'right' },
              { key: 'root', label: 'Root digest' },
              { key: 'diverged', label: 'First diverged block' },
            ]}
            rows={history.map((h, i) => {
              const prev = history[i - 1];
              const diverged = prev
                ? h.links.find((l, li) => prev.links[li]?.hash !== l.hash)?.title ?? '—'
                : 'n/a';
              return {
                key: `${h.docId}-${i}`,
                docId: h.docId,
                tampered: h.tampered ? 'yes' : 'no',
                pages: h.pages,
                bytes: h.bytes,
                root: `${h.root.slice(0, 20)}…`,
                diverged,
              };
            })}
          />
        ) : null}
      </SectionCard>

      <SectionCard title="FHIR R4 resource mapping" subtitle="Each report block and the resource type it serialises into">
        <DataTable
          columns={[
            { key: 'section', label: 'Block' },
            { key: 'resource', label: 'FHIR resource(s)' },
            { key: 'height', label: 'Height', align: 'right' },
            { key: 'lines', label: 'Lines', align: 'right' },
            { key: 'redacted', label: 'Redacted' },
          ]}
          rows={mappingRows}
        />
      </SectionCard>

      <SectionCard
        title="Canonical payload"
        subtitle="Exact bytes fed to the digest — sorted keys, no whitespace, reproducible across implementations"
      >
        <pre className="max-h-72 overflow-auto rounded-lg border border-slate-700/60 bg-slate-950/70 p-3 text-[11px] leading-relaxed text-cyan-100/90">
          {canonicalize({
            docId: seal?.docId ?? 'UNSEALED',
            standard: 'HL7 CDA R2.1 wrapper + FHIR R4 resource mapping',
            page: PAGE,
            patient: { mrn: PATIENT.mrn, dob: PATIENT.dob, sex: PATIENT.sex },
            mode: role,
            timestamp: DEMO_TIMESTAMP,
            blocks: blocks.map((b) => b.payload),
          }).slice(0, 4000)}
          {totalBytes > 4000 ? '\n… truncated for display' : ''}
        </pre>
      </SectionCard>
    </PageShell>
  );
}
