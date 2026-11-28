/**
 * Endocrinology module (`/modules/endocrinology`) — the diabetes, thyroid and
 * metabolic-emergency module of the 13-module clinical suite, expanded into a
 * standalone page.
 *
 * WHAT IS ACTUALLY COMPUTED, AND THE PUBLISHED SOURCE OF EVERY COEFFICIENT
 * ========================================================================
 *
 * 1. HbA1c <-> estimated average glucose (eAG)
 *      eAG (mg/dL)  = 28.7 x HbA1c(%) - 46.7
 *      eAG (mmol/L) = 1.59 x HbA1c(%) - 2.59
 *      mg/dL / 18 = mmol/L (glucose molar mass 180.16 g/mol, /10 for dL->L)
 *    Source: the ADAG study, Nathan DM et al., Diabetes Care 2008;31:1479-84
 *    (n = 507: 269 type 1, 159 type 2, 79 non-diabetic; 12 international
 *    centres; roughly 2700 paired A1c / dense-glucose measurements; r = 0.92).
 *    The two published coefficient pairs were rounded independently, so
 *    (28.7 x A1c - 46.7)/18 and (1.59 x A1c - 2.59) disagree in the second
 *    decimal. That residual is shown rather than hidden.
 *    The A1c-validity checklist is deliberately NOT a score. It is the
 *    red-cell-lifespan argument: A1c is a weighted integral of glycaemia over
 *    a red-cell population with a mean lifespan of about 120 days, weighted
 *    disproportionately toward the most recent 30 days. Anything that shortens
 *    or lengthens that lifespan, or that interferes with the assay, breaks the
 *    mapping, and no arithmetic can repair it.
 *
 * 2. Continuous-glucose metrics
 *      GMI(%) = 3.31 + 0.02392 x mean glucose (mg/dL)
 *    Source: Beck RW et al., Diabetes Care 2019;42:391-5, derived from
 *    continuous-glucose records in adults with type 1 diabetes. The derivation
 *    cohort is a few hundred people, not thousands, so the individual-level
 *    confidence band on GMI is wide.
 *    Targets: the 2019 ATTD international consensus on clinical glucose
 *    metrics, Battelino T et al., Diabetes Care 2019;42:1593-1603, reproduced
 *    as ADA Standards of Care Table 6.2. THREE published target sets are
 *    evaluated against the same record and shown side by side:
 *      - standard adult, not pregnant: TIR 70-180 mg/dL >= 70 %, TBR < 70
 *        mg/dL < 4 %, TBR < 54 mg/dL < 1 %, TAR > 180 mg/dL < 25 %, CV < 36 %
 *      - older / high-risk adult (>= 65 y, frailty, hypoglycaemia unawareness,
 *        multiple comorbidity, limited life expectancy): TIR > 50 %, TBR < 1 %.
 *        The published row contains ONLY those two numbers; the TBR<54, TAR
 *        and CV cells are genuinely sparse and are labelled as such.
 *      - pregnancy in type 1 diabetes: TIR >= 70 %, TBR < 70 mg/dL < 2 %,
 *        TBR < 54 mg/dL < 0.4 %.
 *
 * 3. Rate tables used to convert a metric into a decision
 *    a) DCCT severe hypoglycaemia. DCCT Research Group, N Engl J Med
 *       1993;329:977-86, n = 1441 adults and adolescents with type 1 diabetes,
 *       mean follow-up 6.5 years. Severe hypoglycaemia (an event requiring
 *       third-party assistance): 62 episodes per 100 patient-years on
 *       intensive therapy versus 19 per 100 patient-years on conventional
 *       therapy, bought alongside a 76 % relative reduction in incident
 *       retinopathy in the primary-prevention cohort. COHORT AVERAGE.
 *       The excess is computed here as 43 episodes per 100 patient-years, i.e.
 *       one additional severe event per 2.3 patient-years of intensive
 *       therapy. It is NOT randomised evidence about a 70 % TIR target; it is
 *       randomised evidence about the price of tightening control, which is
 *       the question a TIR target actually raises.
 *    b) ACCORD mortality. Action to Control Cardiovascular Risk in Diabetes,
 *       N Engl J Med 2008;358:2560-72, n = 10251 adults with type 2 diabetes
 *       and high cardiovascular risk, stopped early at a median 3.5 years.
 *       Intensive glycaemic targeting (median achieved HbA1c 6.4 % versus
 *       7.5 %) gave all-cause mortality HR 1.22 (95 % CI 1.01-1.46).
 *       COHORT AVERAGE. This is the single strongest published argument
 *       against applying the standard target to the high-risk patient.
 *    c) Suppressed TSH and atrial fibrillation. Sawin CT et al., N Engl J Med
 *       1994;331:1249-52, Framingham Heart Study, 1216 participants aged >= 60
 *       years, 10 years of follow-up. Atrial fibrillation developed in 17 of
 *       61 (27.9 %) with TSH < 0.1 mU/L versus 121 of 1155 (10.5 %) with a
 *       normal TSH. COHORT AVERAGE, OBSERVATIONAL, never randomised. The
 *       absolute risk difference and its reciprocal are computed here; the
 *       NNT that falls out is an observational NNT and is labelled as one.
 *       The intermediate band (TSH 0.1-0.5 mU/L) is reported in the paper but
 *       the cell is small; it is marked sparse and is not reproduced.
 *    d) Hyperglycaemic-crisis case fatality. Kitabchi AE et al., Diabetes Care
 *       2009;32:1335-43 (ADA consensus statement). DKA case fatality < 1 % in
 *       patients under 40 without major comorbidity, roughly 5 % in the
 *       elderly with life-threatening comorbidity; HHS 5-20 %. COHORT
 *       AVERAGES pooled across series of very different vintage.
 *       Cerebral oedema in paediatric DKA: Glaser N et al., N Engl J Med
 *       2001;344:347-54, n = 6977 episodes, incidence 0.87 %; roughly one in
 *       five of those children died and a similar proportion survived with
 *       permanent neurological deficit.
 *    e) Subclinical hypothyroidism and symptoms. TRUST, Stott DJ et al.,
 *       N Engl J Med 2017;376:2534-44, n = 737 adults aged >= 65 with TSH
 *       4.6-19.9 mU/L (mean 6.4). Levothyroxine versus placebo produced no
 *       difference in hypothyroid symptoms or tiredness at 12 months; both
 *       differences sat inside +/- 2.5 points on a 0-100 symptom scale. A null
 *       result is a number: the treatment effect here is indistinguishable
 *       from zero, so the NNT is not finite and no number-needed-to-treat is
 *       printed.
 *
 * 4. Type 1 insulin dosing
 *      carbohydrate ratio (g per unit)   = 500 / total daily dose
 *      correction factor, mg/dL per unit = 1800 / total daily dose
 *      correction factor, mmol/L per unit = 100 / total daily dose
 *    Source: Walsh J, Roberts R, "Pumping Insulin" — clinical heuristics
 *    distilled from pump practice, NOT pharmacokinetic measurement. The 450
 *    rule is used by some centres for rapid-acting analogues and the 400 rule
 *    for some patients on regular insulin; the spread between 450 and 500 for
 *    the same patient is 10 %, which is larger than most of the arithmetic
 *    precision on this page.
 *      meal bolus = carbs / ICR + (current glucose - target glucose) / ISF - IOB
 *    clamped at zero. The clamp is surfaced as a clinical statement because a
 *    negative correction means "do not bolus, and review the basal".
 *    Insulin on board uses an EXPLICIT STATED ASSUMPTION, not a published
 *    curve: a trapezoidal activity profile rising linearly over 1 hour to a
 *    peak, then declining linearly to zero at the end of the tail (default
 *    5 hours). IOB(t) = remaining area under that profile / total area, which
 *    is integrated in closed form below. The naive linear model
 *    IOB = dose x (duration - elapsed)/duration is computed alongside it so
 *    that the reader can see the two models disagree by more than a unit for
 *    the same bolus. Published analogue profiles (euglycaemic clamp studies in
 *    small numbers of volunteers) are population means; exercise, illness,
 *    injection site, lipohypertrophy and gastroparesis all move an
 *    individual's curve by more than the difference between the two models.
 *    Hypoglycaemia classification: ADA/EASD International Hypoglycaemia Study
 *    Group, Diabetes Care 2017;40:631-7. Level 1 alert value < 3.9 mmol/L
 *    (70 mg/dL); level 2 clinically significant < 3.0 mmol/L (54 mg/dL);
 *    level 3 severe, defined by altered mental or physical functioning
 *    requiring external assistance and therefore NOT derivable from a glucose
 *    number — it is a toggle here for exactly that reason.
 *
 * 5. DKA versus HHS
 *    Diagnostic and severity thresholds: Kitabchi AE et al., Diabetes Care
 *    2009;32:1335-43 (ADA) with the Joint British Diabetes Societies 2013
 *    inpatient guideline. DKA: glucose > 13.9 mmol/L (250 mg/dL), arterial
 *    pH < 7.30, bicarbonate < 18 mmol/L, ketonaemia >= 3.0 mmol/L or
 *    moderate-to-large ketonuria, anion gap > 10-12. Mild pH 7.25-7.30 with
 *    bicarbonate 15-18 and alert; moderate pH 7.00-7.24 with bicarbonate 10 to
 *    under 15 and alert or drowsy; severe pH < 7.00 with bicarbonate < 10 and
 *    stupor or coma. HHS: glucose > 33.3 mmol/L (600 mg/dL), pH > 7.30,
 *    bicarbonate > 18, effective osmolality > 320 mOsm/kg, small ketonuria
 *    only, stupor or coma. Where the criteria disagree the WORST criterion
 *    sets the grade, which is how both guidelines read.
 *      effective osmolality = 2 x Na + glucose (mmol/L)
 *                           = 2 x Na + glucose (mg/dL) / 18
 *    Urea is deliberately EXCLUDED from effective osmolality because it
 *    crosses cell membranes freely and generates no osmotic gradient across
 *    them; total osmolality includes it and both are printed so the difference
 *    is visible.
 *      anion gap = Na - (Cl + HCO3)          (potassium omitted)
 *      delta ratio = (AG - 12) / (24 - HCO3)
 *    The 12 and the 24 are population midpoints, not this laboratory's
 *    reference values, and the modern ion-selective-electrode chloride normal
 *    range makes the whole-gap threshold 3-11 in many labs rather than 10-12.
 *    Corrected sodium, two published factors shown side by side:
 *      Katz  MA, N Engl J Med 1973;289:843-6: +1.6 mmol/L per 100 mg/dL
 *        (5.6 mmol/L) of glucose above 100 mg/dL (5.5 mmol/L)
 *      Hillier TA et al., Am J Med 1999;106:399-403: +2.4 mmol/L per
 *        100 mg/dL, preferred at very high glucose where the relationship is
 *        non-linear.
 *    Fluid caution: WATERFALL, Shapiro NI et al., N Engl J Med
 *    2022;387:1851-62, n = 1563 adults aged >= 60 presenting with infection,
 *    found a restrictive strategy produced less new organ failure and a
 *    shorter stay than liberal 30 mL/kg. DKA is NOT WATERFALL — these patients
 *    are younger and carry a real 100 mL/kg osmotic deficit — but the lesson
 *    that unmeasured liberal fluid causes harm transfers, and transfers worst
 *    to the elderly, the pregnant and those with cardiac or renal disease.
 *
 * 6. Thyroid function as a decision grid
 *    TSH, free T4 and free T3 against laboratory reference ranges, producing
 *    the six classical patterns plus explicit escape hatches for assay
 *    interference and non-thyroidal illness. Unit conversions used: free T4
 *    pmol/L / 12.87 = ng/dL; free T3 pmol/L / 1.536 = pg/mL; TSH mU/L is
 *    numerically identical to uIU/mL.
 *    The pituitary-thyroid axis is inverse log-linear: as a widely-quoted
 *    order of magnitude, halving free T4 raises TSH roughly 100-fold. The
 *    exact slope varies between individuals, which is precisely why a TSH
 *    cannot be back-calculated into an FT4 and why the page prints log10(TSH)
 *    next to TSH instead of pretending the relationship is arithmetic.
 *    Levothyroxine half-life about 7 days, so 5 half-lives is 35 days; adding
 *    pituitary equilibration gives the 6-8 week interval every guideline
 *    quotes for re-testing after a dose change. That arithmetic is shown.
 *
 * 7. Levothyroxine dosing
 *      full replacement = 1.6 ug/kg/day on IDEAL body weight
 *    Source: ATA/AATC/ETA hypothyroidism guideline, Jonklaas J et al., Thyroid
 *    2014;24:1670-751; 1.6 ug/kg/day in young healthy adults, closer to
 *    1.0 ug/kg/day in the elderly. Ideal rather than actual weight is used in
 *    obesity because thyroxine distributes into lean mass.
 *      ideal body weight = 45.5 + 2.3 kg per inch over 5 feet (women)
 *                        = 50.0 + 2.3 kg per inch over 5 feet (men)
 *    implemented in centimetres as 45.5 + 0.9 x (cm - 152) and
 *    50.0 + 0.9 x (cm - 152), since 2.3 kg/inch = 0.905 kg/cm and 5 feet is
 *    152.4 cm. Source: Devine BJ 1974, originally derived for gentamicin
 *    dosing, which is worth remembering because it was never derived against
 *    thyroid outcomes.
 *    Start-low-go-slow at 25-50 ug/day (or 12.5-25 ug/day in established
 *    ischaemic heart disease) above age 60-65 and in anyone with ischaemic
 *    heart disease, because thyroxine raises myocardial oxygen demand and can
 *    precipitate angina, infarction or arrhythmia.
 *
 * 8. Bone density
 *      T-score = (BMD - young adult reference mean) / young adult reference SD
 *      Z-score = (BMD - age-matched reference mean) / age-matched reference SD
 *    WHO thresholds, Kanis JA and the WHO Study Group 1994: T >= -1.0 normal,
 *    -1.0 to -2.5 low bone mass, <= -2.5 osteoporosis, and severe or
 *    established osteoporosis at T <= -2.5 with a fragility fracture.
 *    ISCD 2019 official positions: T-scores are validated only for
 *    postmenopausal women and men aged 50 and over. In premenopausal women,
 *    men under 50 and children the Z-score must be used, with <= -2.0 read as
 *    "below the expected range for age", and the word "osteoporosis" must not
 *    be applied on densitometry alone in those groups. DXA T-scores are also
 *    not interchangeable between manufacturers or between skeletal sites.
 *    The reference means and SDs are therefore SLIDERS, not constants: they
 *    are printed on the individual DXA report, they are manufacturer- and
 *    database-specific, and hard-coding one vendor's young-adult database into
 *    this page would silently mis-T-score every patient scanned elsewhere.
 *
 * WHAT IS DELIBERATELY NOT COMPUTED HERE
 * ======================================
 *  - FRAX. It is a licensed proprietary algorithm of the University of
 *    Sheffield and its coefficients are not reproduced here, so this page does
 *    NOT print a FRAX probability. Its inputs and its two known limitations
 *    are described instead. Faking a FRAX number would be the worst failure
 *    mode available on this page.
 *  - Burch-Wartofsky thyroid-storm score and myxoedema-coma scoring. Both
 *    require inputs this page does not collect (temperature, precipitant,
 *    GI-hepatic dysfunction, CNS grade) and both weightings are expert
 *    consensus rather than derived from a cohort, so they are described
 *    qualitatively only.
 *  - Paediatric DKA cerebral-oedema risk scores. The PECARN-derived rules
 *    were never externally validated, so a computed number would overstate
 *    what is known.
 *  - Type 1 diabetes staging from autoantibodies and C-peptide, HOMA-IR,
 *    Matsuda index, closed-loop pump control algorithms, thyroid ultrasound
 *    or fine-needle aspiration cytology, TRAb and Graves' disease activity,
 *    the calcium-PTH-vitamin D axis, adrenal and pituitary crisis pathways,
 *    and obesity pharmacotherapy. Each needs data this page does not hold.
 *  - No individual glycation rate is estimated. The ADAG relationship carries
 *    a residual standard deviation of about 0.5 % HbA1c at any given mean
 *    glucose ("high glycaators" versus "low glycautors"), and that is stated
 *    as an uncertainty rather than corrected for.
 *
 * HONESTY CONSTRAINTS. Every patient, lab value and glucose record on this
 * page is synthetic. Every rate is a cohort average transcribed from a
 * published table and applied to one invented person. Nothing here is
 * validated on this platform's data. No insulin dose, no levothyroxine dose
 * and no fluid or potassium prescription produced here may be administered
 * without a clinician. The DKA and HHS pathways require real blood gases,
 * real ketones and continuous monitoring. Nothing here replaces an
 * endocrinologist.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../../components/ux/UxKit.jsx';
import { useRole } from '../../context/RoleContext.jsx';

/* ------------------------------------------------------------- formatting */

const f0 = (n) => (Number.isFinite(n) ? Number(n).toFixed(0) : '—');
const f1 = (n) => (Number.isFinite(n) ? Number(n).toFixed(1) : '—');
const f2 = (n) => (Number.isFinite(n) ? Number(n).toFixed(2) : '—');
const f3 = (n) => (Number.isFinite(n) ? Number(n).toFixed(3) : '—');

/* ------------------------------------------------- published unit factors */

const MGDL_PER_MMOL = 18; // glucose only; 180.16 g/mol / 10
const FT4_PMOL_PER_NGDL = 12.87;
const FT3_PMOL_PER_PGML = 1.536;
const CREAT_UMOL_PER_MGDL = 88.4;

/* -------------------------------------------- published threshold sets */

/**
 * ATTD 2019 international consensus (Battelino, Diabetes Care 2019;42:1593-
 * 1603), reproduced as ADA Standards of Care Table 6.2. `null` means the
 * guideline publishes no number for that cell — a genuine gap, not a zero.
 * The high-risk row publishes only two numbers in the original table.
 */
const TARGET_SETS = [
  {
    key: 'standard',
    name: 'Standard adult, type 1 or type 2, not pregnant',
    applies: 'Adults who are not frail, have no hypoglycaemia unawareness and no limiting comorbidity',
    evidence: 'ATTD 2019 consensus / ADA Table 6.2. The supporting trials enrolled predominantly younger, healthier people than those the target is now applied to.',
    tirMin: 70, tirText: '≥ 70 %',
    tbr70Max: 4, tbr70Text: '< 4 %',
    tbr54Max: 1, tbr54Text: '< 1 %',
    tar180Max: 25, tar180Text: '< 25 %',
    cvMax: 36, cvText: '< 36 %',
  },
  {
    key: 'highrisk',
    name: 'Older or high-risk adult',
    applies: 'Age ≥ 65, frailty, hypoglycaemia unawareness, multiple comorbidities, cognitive impairment or limited life expectancy',
    evidence: 'ATTD 2019 / ADA Table 6.2 relaxed row, and ACCORD (n = 10251), where intensive targeting raised mortality HR 1.22 (95 % CI 1.01–1.46) and the trial was stopped early.',
    tirMin: 50, tirText: '> 50 %',
    tbr70Max: 1, tbr70Text: '< 1 %',
    tbr54Max: null, tbr54Text: 'not separately published',
    tar180Max: null, tar180Text: 'not published',
    cvMax: null, cvText: 'not published',
  },
  {
    key: 'pregnancy',
    name: 'Pregnancy in type 1 diabetes',
    applies: 'Pregnant, or conceiving, with type 1 diabetes',
    evidence: 'ATTD 2019 pregnancy row / ADA Standards of Care. Hypoglycaemia awareness falls in the first trimester while the targets tighten, which is the central conflict of diabetic pregnancy.',
    tirMin: 70, tirText: '≥ 70 %',
    tbr70Max: 2, tbr70Text: '< 2 %',
    tbr54Max: 0.4, tbr54Text: '< 0.4 %',
    tar180Max: 25, tar180Text: '< 25 %',
    cvMax: null, cvText: 'not published',
  },
];

/**
 * Severe hypoglycaemia, DCCT (N Engl J Med 1993;329:977-86, n = 1441, mean
 * follow-up 6.5 y). Episodes requiring third-party assistance per 100
 * patient-years. COHORT AVERAGE, pre-analogue and pre-CGM era.
 */
const DCCT_HYPO = [
  { key: 'conv', arm: 'Conventional therapy', a1c: '9.1 %', rate: 19 },
  { key: 'int', arm: 'Intensive therapy', a1c: '7.2 %', rate: 62 },
];

/**
 * Atrial fibrillation over 10 years by admission TSH, Framingham Heart Study
 * (Sawin, N Engl J Med 1994;331:1249-52, n = 1216 aged ≥ 60 y).
 * COHORT AVERAGE, OBSERVATIONAL. The 0.1–0.5 mU/L band is reported in the
 * paper but the cell is small; it is marked sparse and deliberately not
 * reproduced as a number.
 */
const SAWIN_AF = [
  { key: 'sup', band: 'TSH < 0.1 mU/L (suppressed)', n: 61, events: 17, sparse: false },
  { key: 'slight', band: 'TSH 0.1–0.5 mU/L (slightly low)', n: null, events: null, sparse: true },
  { key: 'normal', band: 'TSH 0.5–5.0 mU/L (normal)', n: 1155, events: 121, sparse: false },
];

/**
 * Hyperglycaemic-crisis case fatality. Kitabchi, Diabetes Care 2009;32:1335-43
 * (ADA consensus), pooled across series of very different vintage and case
 * mix. COHORT AVERAGES, not age- or comorbidity-standardised.
 */
const CRISIS_FATALITY = [
  { key: 'dkaYoung', dx: 'DKA, age < 40, no major comorbidity', fatality: '< 1 %', driver: 'Cerebral oedema and refractory acidosis; both rare in this group.' },
  { key: 'dkaOld', dx: 'DKA, age > 60–65 with comorbidity', fatality: '≈ 5 %', driver: 'Death is usually from the precipitating illness — sepsis, infarction, stroke — not from the ketoacidosis.' },
  { key: 'hhs', dx: 'HHS', fatality: '5–20 %', driver: 'Older, comorbid, profoundly volume-depleted, often with thrombo-embolism. Roughly an order of magnitude worse than DKA.' },
  { key: 'mixed', dx: 'Mixed DKA/HHS (features of both)', fatality: 'between the two', driver: 'Up to ≈ 30 % of hyperglycaemic crises carry features of both; the osmotic and the acidotic injury are additive.' },
  { key: 'paeds', dx: 'Paediatric DKA, cerebral oedema', fatality: '0.87 % of episodes develop it; ≈ 1 in 5 of those die', driver: 'Glaser 2001, n = 6977 episodes. A similar proportion survive with permanent neurological deficit.' },
];

/* ------------------------------------------- local UI atoms (not exported) */

function Toggle({ label, value, onChange, hint }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={`flex w-full items-start gap-2 rounded-lg border p-2 text-left transition ${value ? 'border-cyan-400/60 bg-cyan-400/10' : 'border-slate-700/60 bg-slate-900/50 hover:border-slate-500/60'}`}
    >
      <span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${value ? 'bg-cyan-300' : 'bg-slate-600'}`} aria-hidden="true" />
      <span>
        <span className="block text-[11px] text-slate-200">{label}</span>
        {hint ? <span className="block text-[10px] text-slate-500">{hint}</span> : null}
      </span>
    </button>
  );
}

function Slider({ label, unit, value, min, max, step, onChange }) {
  return (
    <label className="block text-[11px] text-slate-400">
      {label} {value}{unit ? ` ${unit}` : ''}
      <input
        type="range"
        min={min}
        max={max}
        step={step ?? 1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full"
      />
    </label>
  );
}

function Segmented({ label, options, value, onChange }) {
  return (
    <div>
      <div className="mb-1 text-[10px] uppercase tracking-[0.18em] text-slate-500">{label}</div>
      <div className="flex gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-lg border px-2 py-1 text-[11px] transition ${value === o.value ? 'border-cyan-400/60 bg-cyan-400/10 text-cyan-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- component */

export default function EndocrinologyModule() {
  const { isDoctor } = useRole();

  /* shared synthetic patient */
  const [age, setAge] = useState(34);
  const [sex, setSex] = useState('female');
  const [weight, setWeight] = useState(68);
  const [height, setHeight] = useState(165);
  const [creatinine, setCreatinine] = useState(96);

  /* glycaemia: laboratory */
  const [hba1c, setHba1c] = useState(8.2);
  const [ironDeficiency, setIronDeficiency] = useState(true);
  const [haemolysis, setHaemolysis] = useState(false);
  const [ckdEpo, setCkdEpo] = useState(false);
  const [pregnancy, setPregnancy] = useState(false);
  const [hbVariant, setHbVariant] = useState(false);
  const [ckdShortSurvival, setCkdShortSurvival] = useState(false);
  const [dapsoneRibavirin, setDapsoneRibavirin] = useState(false);

  /* glycaemia: continuous glucose record */
  const [typeOne, setTypeOne] = useState(true);
  const [meanGlucose, setMeanGlucose] = useState(176);
  const [cv, setCv] = useState(41);
  const [tbr54, setTbr54] = useState(2);
  const [tbr70, setTbr70] = useState(6);
  const [tir, setTir] = useState(71);
  const [tar180, setTar180] = useState(23);
  const [tar250, setTar250] = useState(5);
  const [unawareness, setUnawareness] = useState(true);
  const [frailty, setFrailty] = useState(false);
  const [limitedExpectancy, setLimitedExpectancy] = useState(false);

  /* insulin dosing */
  const [tdd, setTdd] = useState(48);
  const [icrOverride, setIcrOverride] = useState(0);
  const [currentGlucose, setCurrentGlucose] = useState(214);
  const [targetGlucose, setTargetGlucose] = useState(120);
  const [carbs, setCarbs] = useState(65);
  const [lastBolus, setLastBolus] = useState(6);
  const [hoursSince, setHoursSince] = useState(2.5);
  const [tailHours, setTailHours] = useState(5);
  const [exerciseSoon, setExerciseSoon] = useState(false);
  const [lipohypertrophy, setLipohypertrophy] = useState(false);
  const [gastroparesis, setGastroparesis] = useState(false);
  const [intercurrent, setIntercurrent] = useState(false);
  const [severeHypoEvent, setSevereHypoEvent] = useState(false);

  /* acute: DKA / HHS */
  const [glucose, setGlucose] = useState(21.4);
  const [ph, setPh] = useState(7.22);
  const [bicarb, setBicarb] = useState(13);
  const [ketones, setKetones] = useState(4.2);
  const [sodium, setSodium] = useState(132);
  const [potassium, setPotassium] = useState(3.1);
  const [chloride, setChloride] = useState(96);
  const [urea, setUrea] = useState(14.5);
  const [mentalStatus, setMentalStatus] = useState('drowsy');
  const [oliguria, setOliguria] = useState(false);
  const [sglt2, setSglt2] = useState(false);
  const [infectionPrecipitant, setInfectionPrecipitant] = useState(true);

  /* thyroid */
  const [logTsh, setLogTsh] = useState(0.87);
  const [ft4, setFt4] = useState(11.4);
  const [ft3, setFt3] = useState(4.1);
  const [acutelyUnwell, setAcutelyUnwell] = useState(false);
  const [amiodarone, setAmiodarone] = useState(false);
  const [lithium, setLithium] = useState(false);
  const [iodineContrast, setIodineContrast] = useState(false);
  const [steroidHighDose, setSteroidHighDose] = useState(false);
  const [dopamineInfusion, setDopamineInfusion] = useState(false);
  const [biotin, setBiotin] = useState(false);
  const [ischaemicHeart, setIschaemicHeart] = useState(false);

  /* bone */
  const [bmd, setBmd] = useState(0.68);
  const [youngMean, setYoungMean] = useState(0.92);
  const [youngSd, setYoungSd] = useState(0.13);
  const [ageMean, setAgeMean] = useState(0.9);
  const [ageSd, setAgeSd] = useState(0.13);
  const [menopausal, setMenopausal] = useState(false);
  const [fragilityFracture, setFragilityFracture] = useState(false);
  const [glucocorticoids, setGlucocorticoids] = useState(false);
  const [parentHipFx, setParentHipFx] = useState(false);
  const [smoker, setSmoker] = useState(false);
  const [alcoholHeavy, setAlcoholHeavy] = useState(false);
  const [rheumatoid, setRheumatoid] = useState(false);

  const female = sex === 'female';

  /* ------------------------------------------------------ kidney and body */

  const body = useMemo(() => {
    const bmi = height > 0 ? weight / ((height / 100) ** 2) : NaN;
    /* Devine 1974, in centimetres: 2.3 kg/inch = 0.905 kg/cm ≈ 0.9, and 5 ft
       = 152.4 cm ≈ 152. Clamped so a short stature cannot produce a
       non-positive or absurd lean mass. */
    const idealRaw = (female ? 45.5 : 50) + 0.9 * (height - 152);
    const ideal = Math.min(Math.max(idealRaw, 35), 150);
    const scr = creatinine / CREAT_UMOL_PER_MGDL;
    const k = female ? 0.7 : 0.9;
    const alpha = female ? -0.241 : -0.302;
    const sexFactor = female ? 1.012 : 1;
    const egfr = scr > 0
      ? 142 * (Math.min(scr / k, 1) ** alpha) * (Math.max(scr / k, 1) ** -1.2) * (0.9938 ** age) * sexFactor
      : NaN;
    return { bmi, ideal, idealRaw, scr, egfr };
  }, [weight, height, female, creatinine, age]);

  /* ---------------------------------------------- HbA1c <-> eAG and validity */

  const a1c = useMemo(() => {
    const eagMgdl = 28.7 * hba1c - 46.7;
    const eagMmolFromMgdl = eagMgdl / MGDL_PER_MMOL;
    const eagMmolPublished = 1.59 * hba1c - 2.59;
    const impliedFromCgm = (meanGlucose + 46.7) / 28.7;
    const cgmMeanMmol = meanGlucose / MGDL_PER_MMOL;

    const rows = [
      {
        key: 'iron',
        item: 'Iron-deficiency anaemia',
        active: ironDeficiency,
        bias: 'raises',
        mechanism: 'Impaired erythropoiesis lengthens the mean age of the circulating red-cell pool. Older cells have had longer to glycate, so A1c reads high at any given mean glucose.',
      },
      {
        key: 'haem',
        item: 'Haemolysis, acute blood loss, or transfusion within 3 months',
        active: haemolysis,
        bias: 'lowers',
        mechanism: 'Shortened red-cell survival truncates the averaging window; transfusion replaces it with donor cells carrying somebody else\'s glycation history.',
      },
      {
        key: 'epo',
        item: 'CKD on erythropoiesis-stimulating therapy',
        active: ckdEpo,
        bias: 'lowers',
        mechanism: 'A bolus of new, unglycated red cells dilutes the pool. Separately, carbamylated haemoglobin in uraemia co-elutes with HbA1c on some ion-exchange HPLC assays and can falsely RAISE it — the two errors run in opposite directions.',
      },
      {
        key: 'preg',
        item: 'Pregnancy',
        active: pregnancy,
        bias: 'lowers',
        mechanism: 'Expanded plasma volume, increased red-cell turnover and dilutional iron deficiency all shorten effective red-cell age. In the second and third trimesters A1c systematically under-reads, and capillary or CGM metrics must be used instead.',
      },
      {
        key: 'variant',
        item: 'Haemoglobin variant (HbS, HbC, HbE, HbD)',
        active: hbVariant,
        bias: 'either',
        mechanism: 'Entirely assay-dependent. Boronate-affinity methods are largely unaffected; ion-exchange HPLC and some immunoassays give falsely low, falsely high or frankly unreportable results. A lab that has not verified its method against the variant cannot be trusted.',
      },
      {
        key: 'ckd',
        item: 'CKD with shortened red-cell survival',
        active: ckdShortSurvival || body.egfr < 45,
        bias: 'lowers',
        mechanism: body.egfr < 45
          ? `Flagged from the record, not from a toggle: eGFR ${f1(body.egfr)} mL/min/1.73 m². Uraemia shortens red-cell survival and lowers A1c independently of glycaemia.`
          : 'Uraemia shortens red-cell survival, so A1c under-reads the true mean glucose in advanced CKD.',
      },
      {
        key: 'drug',
        item: 'Dapsone or ribavirin',
        active: dapsoneRibavirin,
        bias: 'lowers',
        mechanism: 'Both cause dose-dependent haemolysis, and dapsone additionally shortens red-cell lifespan without overt haemolysis. A falling A1c on dapsone may be the drug, not the diabetes.',
      },
    ];

    const active = rows.filter((r) => r.active);
    const raisers = active.filter((r) => r.bias === 'raises').length;
    const lowers = active.filter((r) => r.bias === 'lowers').length;
    const eithers = active.filter((r) => r.bias === 'either').length;
    const netBias = raisers > 0 && (lowers > 0 || eithers > 0)
      ? 'opposing biases — net direction unpredictable'
      : raisers > 0
        ? 'falsely raised relative to true mean glucose'
        : lowers > 0
          ? 'falsely lowered relative to true mean glucose'
          : eithers > 0
            ? 'direction depends on the assay method used'
            : 'no red-cell or assay confounder entered';

    return {
      rows,
      activeCount: active.length,
      interpretable: active.length === 0,
      netBias,
      raisers,
      lowers,
      eithers,
      eagMgdl,
      eagMmolFromMgdl,
      eagMmolPublished,
      coefficientResidual: Math.abs(eagMmolFromMgdl - eagMmolPublished),
      impliedFromCgm,
      cgmMeanMmol,
      a1cGap: hba1c - impliedFromCgm,
    };
  }, [hba1c, meanGlucose, ironDeficiency, haemolysis, ckdEpo, pregnancy, hbVariant, ckdShortSurvival, dapsoneRibavirin, body.egfr]);

  /* ------------------------------------------------- continuous glucose */

  const cgm = useMemo(() => {
    const gmi = 3.31 + 0.02392 * meanGlucose;
    const meanMmol = meanGlucose / MGDL_PER_MMOL;
    const tbr54to70 = Math.max(0, tbr70 - tbr54);
    const tar180to250 = Math.max(0, tar180 - tar250);
    const bandSum = tbr70 + tir + tar180;
    const partitionOk = Math.abs(bandSum - 100) < 0.5;
    const discordanceGmi = hba1c - gmi;
    const discordanceAdag = hba1c - ((meanGlucose + 46.7) / 28.7);
    const modelGap = Math.abs(gmi - ((meanGlucose + 46.7) / 28.7));

    const highRisk = age >= 65 || frailty || unawareness || limitedExpectancy;
    const pregnantSet = pregnancy && typeOne;

    const evaluated = TARGET_SETS.map((set) => {
      const applies = set.key === 'pregnancy'
        ? pregnantSet
        : set.key === 'highrisk'
          ? highRisk && !pregnantSet
          : !highRisk && !pregnantSet;
      const cells = [
        { key: 'tir', metric: 'Time in range 70–180 mg/dL (3.9–10.0 mmol/L)', target: set.tirText, value: f1(tir), limit: set.tirMin, ok: set.tirMin === null ? null : tir >= set.tirMin },
        { key: 'tbr70', metric: 'Time below 70 mg/dL (3.9 mmol/L)', target: set.tbr70Text, value: f1(tbr70), limit: set.tbr70Max, ok: set.tbr70Max === null ? null : tbr70 < set.tbr70Max },
        { key: 'tbr54', metric: 'Time below 54 mg/dL (3.0 mmol/L)', target: set.tbr54Text, value: f1(tbr54), limit: set.tbr54Max, ok: set.tbr54Max === null ? null : tbr54 < set.tbr54Max },
        { key: 'tar180', metric: 'Time above 180 mg/dL (10.0 mmol/L)', target: set.tar180Text, value: f1(tar180), limit: set.tar180Max, ok: set.tar180Max === null ? null : tar180 < set.tar180Max },
        { key: 'cv', metric: 'Coefficient of variation', target: set.cvText, value: f1(cv), limit: set.cvMax, ok: set.cvMax === null ? null : cv < set.cvMax },
      ];
      return { ...set, applies, cells, metCount: cells.filter((c) => c.ok === true).length, failedCount: cells.filter((c) => c.ok === false).length, sparseCount: cells.filter((c) => c.ok === null).length };
    });

    /* DCCT: the published price of tightening control. 62 vs 19 severe
       hypoglycaemic episodes per 100 patient-years. */
    const intensive = DCCT_HYPO[1].rate;
    const conventional = DCCT_HYPO[0].rate;
    const excessPer100py = intensive - conventional;
    const nnhPatientYears = excessPer100py > 0 ? 100 / excessPer100py : Infinity;

    /* Sawin / Framingham: suppressed TSH and atrial fibrillation over 10 y. */
    const afSup = SAWIN_AF[0].events / SAWIN_AF[0].n;
    const afNorm = SAWIN_AF[2].events / SAWIN_AF[2].n;
    const afArr = (afSup - afNorm) * 100;
    const afExcessPerYear = afArr / 10;
    const afNnt = afArr > 0 ? 100 / afArr : Infinity;

    return {
      gmi, meanMmol, tbr54to70, tar180to250, bandSum, partitionOk,
      discordanceGmi, discordanceAdag, modelGap,
      highRisk, pregnantSet, evaluated,
      intensive, conventional, excessPer100py, nnhPatientYears,
      afSup, afNorm, afArr, afExcessPerYear, afNnt,
    };
  }, [meanGlucose, tbr54, tbr70, tir, tar180, tar250, cv, hba1c, age, frailty, unawareness, limitedExpectancy, pregnancy, typeOne]);

  /* --------------------------------------------------- insulin on board */

  const dosing = useMemo(() => {
    /* The 500 and 1800 rules. TDD = 0 is reachable from the slider, so every
       division is guarded and the guards are surfaced as text, not swallowed. */
    const ruleIcr = tdd > 0 ? 500 / tdd : 0;
    const icr = icrOverride > 0 ? icrOverride : ruleIcr;
    const isfMgdl = tdd > 0 ? 1800 / tdd : 0;
    const isfMmol = tdd > 0 ? 100 / tdd : 0;
    const rule450 = tdd > 0 ? 450 / tdd : 0;

    const carbDose = icr > 0 ? carbs / icr : 0;
    const correction = isfMgdl > 0 ? (currentGlucose - targetGlucose) / isfMgdl : 0;
    const currentMmol = currentGlucose / MGDL_PER_MMOL;
    const targetMmol = targetGlucose / MGDL_PER_MMOL;

    /* Trapezoidal activity profile: linear rise over `rise` hours to a peak of
       1, then linear decline to zero at `tailHours`. IOB(t) is the remaining
       area under that profile divided by the total area, integrated in closed
       form. This is a STATED MODELLING ASSUMPTION, not a published curve. */
    const tail = Math.max(tailHours, 0.5);
    const rise = Math.min(1, tail * 0.5);
    const declineSpan = Math.max(tail - rise, 1e-9);
    const totalArea = 0.5 * rise + 0.5 * declineSpan;
    const activityAt = (t) => (t <= 0 ? 1 : t < rise ? t / rise : t >= tail ? 0 : (tail - t) / declineSpan);
    const remainingArea = (t) => {
      if (t <= 0) return totalArea;
      if (t >= tail) return 0;
      if (t < rise) return 0.5 * (tail - (t * t) / rise);
      return 0.5 * ((tail - t) ** 2) / declineSpan;
    };
    const elapsed = Math.max(0, Math.min(hoursSince, tail));
    const iobFraction = totalArea > 0 ? remainingArea(elapsed) / totalArea : 0;
    const iob = lastBolus * iobFraction;
    const linearFraction = tail > 0 ? Math.max(0, (tail - elapsed) / tail) : 0;
    const iobLinear = lastBolus * linearFraction;

    const rawBolus = carbDose + correction - iob;
    const bolus = Math.max(0, rawBolus);
    const clamped = rawBolus < 0;
    const rounded = Math.round(bolus * 10) / 10;
    const rawLinear = carbDose + correction - iobLinear;
    const modelDifference = Math.abs(bolus - Math.max(0, rawLinear));

    /* Hypoglycaemia hierarchy. Level 3 is a clinical event, not a threshold,
       so it can only be entered, never derived. */
    const level = severeHypoEvent ? 3 : currentMmol < 3.0 ? 2 : currentMmol < 3.9 ? 1 : 0;
    const levels = [
      { key: 'l0', n: 0, name: 'No hypoglycaemia', threshold: 'glucose ≥ 3.9 mmol/L (70 mg/dL)', tone: 'ok', action: 'No acute treatment. Review patterns, not single readings.', patient: 'Your sugar is in a safe range right now.' },
      { key: 'l1', n: 1, name: 'Level 1 — alert value', threshold: 'glucose < 3.9 mmol/L (70 mg/dL)', tone: 'warn', action: '15-15 rule: 15 g fast-acting carbohydrate, recheck in 15 minutes, repeat until above 4.0 mmol/L. Do not drive. Re-treating aggressively overshoots.', patient: 'Low but you can treat it yourself: 15 g of fast sugar, wait 15 minutes, check again.' },
      { key: 'l2', n: 2, name: 'Level 2 — clinically significant', threshold: 'glucose < 3.0 mmol/L (54 mg/dL)', tone: 'crit', action: 'Treat now with 15-20 g carbohydrate and recheck at 15 minutes. A level-2 event mandates a review of the BASAL RATE and the CORRECTION FACTOR, not just a sugar fix — at this level counter-regulation and awareness are already failing.', patient: 'This is a serious low. Treat it now and tell your diabetes team, because your insulin settings need reviewing.' },
      { key: 'l3', n: 3, name: 'Level 3 — severe, assistance required', threshold: 'altered mental or physical functioning requiring third-party help — no glucose cut-off defines it', tone: 'crit', action: 'Glucagon 1 mg IM or SC, or 3 mg intranasal. Do not give anything by mouth to a person who cannot swallow safely. Call emergency services. Afterwards the entire regimen is reviewed.', patient: 'Someone else has to treat this. Use the glucagon kit and call for emergency help.' },
    ];
    const hypo = levels[Math.min(level, 3)];

    const modifiers = [
      { key: 'ex', on: exerciseSoon, text: 'Exercise within the activity window of a bolus increases insulin sensitivity for 2-24 hours. The correction and the carbohydrate dose both need reducing; there is no reliable coefficient for how much, which is why this page prints a warning instead of a number.' },
      { key: 'lipo', on: lipohypertrophy, text: 'Lipohypertrophy at the injection or infusion site delays and reduces absorption unpredictably, and injecting into it is the commonest single cause of unexplained variability. Rotate sites and palpate; a bolus calculator cannot model it.' },
      { key: 'gastro', on: gastroparesis, text: 'Gastroparesis decouples carbohydrate entry from insulin peak — the bolus acts before the food arrives. Split or extended boluses and post-meal dosing are used; the 500 rule assumes normal gastric emptying.' },
      { key: 'ill', on: intercurrent, text: 'Intercurrent illness raises counter-regulatory hormones and insulin resistance, so requirements typically rise while appetite falls. Never omit basal insulin; check ketones even when glucose is unremarkable.' },
      { key: 'severe', on: severeHypoEvent, text: 'A level-3 event has occurred. Driving, occupation, living alone and glucagon availability all need review, and hypoglycaemia awareness should be formally re-assessed rather than assumed.' },
    ].filter((m) => m.on);

    return {
      ruleIcr, icr, usingOverride: icrOverride > 0, isfMgdl, isfMmol, rule450,
      carbDose, correction, currentMmol, targetMmol,
      tail, rise, declineSpan, totalArea, elapsed, iobFraction, iob,
      linearFraction, iobLinear, activityPeakNow: activityAt(elapsed),
      rawBolus, bolus, clamped, rounded, rawLinear, modelDifference,
      level, hypo, levels, modifiers,
    };
  }, [tdd, icrOverride, carbs, currentGlucose, targetGlucose, lastBolus, hoursSince, tailHours, severeHypoEvent, exerciseSoon, lipohypertrophy, gastroparesis, intercurrent]);

  /* ---------------------------------------------------- DKA versus HHS */

  const acute = useMemo(() => {
    const glucoseMgdl = glucose * MGDL_PER_MMOL;
    const effOsm = 2 * sodium + glucose;
    const totalOsm = effOsm + urea;
    const anionGap = sodium - (chloride + bicarb);
    const anionGapK = sodium + potassium - (chloride + bicarb);
    const excessGlucose = Math.max(0, glucose - 5.5);
    const correctedKatz = sodium + 1.6 * (excessGlucose / 5.6);
    const correctedHillier = sodium + 2.4 * (excessGlucose / 5.6);
    const deltaRatio = 24 - bicarb !== 0 ? (anionGap - 12) / (24 - bicarb) : NaN;

    const stupor = mentalStatus === 'stupor';
    const drowsy = mentalStatus === 'drowsy';

    const dkaCriteria = [
      { key: 'g', item: 'Plasma glucose > 13.9 mmol/L (250 mg/dL)', met: glucose > 13.9, shown: `${f1(glucose)} mmol/L = ${f0(glucoseMgdl)} mg/dL`, note: 'Can be absent: euglycaemic DKA occurs with SGLT2 inhibitors, starvation, pregnancy and recent insulin.' },
      { key: 'p', item: 'Arterial pH < 7.30', met: ph < 7.30, shown: f2(ph), note: 'Venous pH runs about 0.03 below arterial, so a venous 7.22 is an arterial ≈ 7.25. JBDS accepts venous sampling.' },
      { key: 'b', item: 'Serum bicarbonate < 18 mmol/L', met: bicarb < 18, shown: `${f1(bicarb)} mmol/L`, note: 'Calculated bicarbonate from a blood gas and measured venous bicarbonate differ by 1-2 mmol/L.' },
      { key: 'k', item: 'Ketonaemia ≥ 3.0 mmol/L, or moderate-to-large ketonuria', met: ketones >= 3.0, shown: `${f1(ketones)} mmol/L β-hydroxybutyrate`, note: 'Urine dipstick detects acetoacetate only and misses β-hydroxybutyrate, which dominates in severe DKA and as it resolves.' },
      { key: 'a', item: 'Anion gap > 10–12 mmol/L', met: anionGap > 12, shown: `${f1(anionGap)} mmol/L (with K⁺: ${f1(anionGapK)})`, note: 'The normal range is assay-dependent: 10-12 historically, 3-11 with modern ion-selective chloride electrodes.' },
    ];
    const dkaMetCount = dkaCriteria.reduce((a, r) => (r.met ? a + 1 : a), 0);
    const isDka = glucose > 13.9 && ph < 7.30 && bicarb < 18 && ketones >= 3.0;
    const euglycaemicDka = sglt2 && ph < 7.30 && bicarb < 18 && ketones >= 3.0 && glucose <= 13.9;

    const hhsCriteria = [
      { key: 'g', item: 'Plasma glucose > 33.3 mmol/L (600 mg/dL)', met: glucose > 33.3, shown: `${f1(glucose)} mmol/L` },
      { key: 'o', item: 'Effective osmolality > 320 mOsm/kg', met: effOsm > 320, shown: `${f1(effOsm)} mOsm/kg` },
      { key: 'p', item: 'Arterial pH > 7.30 (no significant acidosis)', met: ph > 7.30, shown: f2(ph) },
      { key: 'b', item: 'Bicarbonate > 18 mmol/L', met: bicarb > 18, shown: `${f1(bicarb)} mmol/L` },
      { key: 'k', item: 'Small ketonuria / ketonaemia only', met: ketones < 3.0, shown: `${f1(ketones)} mmol/L` },
      { key: 'm', item: 'Stupor or coma', met: stupor, shown: stupor ? 'present' : drowsy ? 'drowsy — not stupor' : 'alert' },
    ];
    const hhsMetCount = hhsCriteria.reduce((a, r) => (r.met ? a + 1 : a), 0);
    const isHhs = glucose > 33.3 && effOsm > 320 && ph > 7.30 && bicarb > 18;

    /* Severity: the WORST of pH, bicarbonate and mental status sets the grade,
       which is how both the ADA table and the JBDS guideline are read. */
    const severe = ph < 7.00 || bicarb < 10 || stupor;
    const moderate = !severe && (ph < 7.25 || bicarb < 15 || drowsy);
    const severity = severe
      ? { grade: 'Severe DKA', tone: 'crit', bands: 'pH < 7.00, bicarbonate < 10 mmol/L, stupor or coma', care: 'HDU or ICU level care, continuous cardiac monitoring, arterial or capillary blood gas, hourly ketones and glucose, and a senior clinician involved from the start.' }
      : moderate
        ? { grade: 'Moderate DKA', tone: 'crit', bands: 'pH 7.00–7.24, bicarbonate 10 to under 15 mmol/L, alert or drowsy', care: 'Admit to a monitored bed. Hourly glucose and ketones, potassium at least every 2 hours, an indwelling catheter or strict fluid balance if drowsy.' }
        : { grade: 'Mild DKA', tone: 'warn', bands: 'pH 7.25–7.30, bicarbonate 15–18 mmol/L, alert', care: 'Can often be managed on a general medical ward with a protocol, or in selected adult cases with subcutaneous rapid-acting insulin under close observation.' };

    const diagnosis = isDka && isHhs
      ? { label: 'Mixed DKA and HHS', tone: 'crit', text: 'Both the ketoacidotic and the hyperosmolar injury are present. Manage as the more severe of the two, which in practice means the HHS fluid strategy constrained by the DKA potassium and insulin rules.' }
      : euglycaemicDka
        ? { label: 'Euglycaemic DKA', tone: 'crit', text: 'Acidosis with ketonaemia at a glucose that does not meet the DKA threshold, on an SGLT2 inhibitor. The glucose criterion is a screening convenience, not a definition of ketoacidosis — the acidosis is real and the drug must be stopped.' }
        : isDka
          ? { label: severity.grade, tone: severity.tone, text: 'Diagnostic criteria for DKA are met. HHS criteria are not.' }
          : isHhs
            ? { label: 'HHS', tone: 'crit', text: 'Hyperosmolar hyperglycaemic state without significant ketoacidosis. Mortality is an order of magnitude higher than DKA and the deficit is largely free water.' }
            : effOsm > 320
              ? { label: 'Hyperosmolar state, not frank HHS', tone: 'warn', text: 'Effective osmolality exceeds 320 mOsm/kg without the full HHS picture. Treat the osmolal threat and the volume deficit; do not wait for a label.' }
              : ketones >= 3.0 && ph >= 7.30
                ? { label: 'Ketosis without ketoacidosis', tone: 'warn', text: 'Significant ketonaemia with a preserved pH. This is the stage at which DKA is preventable — carbohydrate, insulin and fluids now.' }
                : { label: 'No hyperglycaemic crisis on these values', tone: 'ok', text: 'None of the diagnostic combinations is met. That does not exclude an evolving crisis: the trend of pH, ketones and osmolality matters more than a single snapshot.' };

    /* The management sequence, gated. */
    const potassiumGate = potassium < 3.3;
    const fluidLow = 15 * weight;
    const fluidHigh = 20 * weight;
    const insulinRate = 0.1 * weight;

    const steps = [
      {
        n: 1,
        title: 'Fluids first — before any insulin',
        gated: false,
        tone: 'info',
        verdict: `Isotonic (0.9 %) sodium chloride ${f0(fluidLow)}–${f0(fluidHigh)} mL over the first hour (15–20 mL/kg at ${weight} kg), then 250–500 mL/h adjusted to the volume state.`,
        detail: 'The osmotic diuresis has removed water and sodium together, with water in excess. Once corrected sodium rises above 145 mmol/L, switch to 0.45 % saline; once glucose falls below 14 mmol/L, add 5–10 % dextrose and CONTINUE the insulin — the ketoacidosis needs insulin, not glucose control.',
        caution: 'WATERFALL (n = 1563, adults ≥ 60 with infection) found liberal fluid caused more new organ failure than a restrictive strategy. DKA is not WATERFALL and the deficit is real, but unmeasured liberal fluid harms the elderly, the pregnant and anyone with cardiac or renal disease.',
      },
      {
        n: 2,
        title: 'HARD GATE — potassium before insulin',
        gated: true,
        tone: potassiumGate ? 'crit' : 'ok',
        verdict: potassiumGate
          ? `STOP. Serum potassium ${f1(potassium)} mmol/L is below 3.3. Do NOT start insulin.`
          : `Potassium ${f1(potassium)} mmol/L is at or above 3.3 — the insulin gate is open.`,
        detail: potassiumGate
          ? 'Insulin drives potassium intracellularly, and correction of the acidosis drives it again. Starting an infusion at this potassium can precipitate a fatal arrhythmia within minutes. Replace potassium at 20–30 mmol/h (use 40 mmol/L in the replacement fluid below 3.5 mmol/L) under continuous ECG monitoring, recheck hourly, and start insulin only once potassium is ≥ 3.3.'
          : 'Insulin may be started. Potassium will still fall, so it must be rechecked at least every 2 hours regardless of how reassuring the first value looks.',
        caution: potassiumGate ? 'This gate is absolute. No acidosis is corrected fast enough to justify an arrhythmia.' : '',
      },
      {
        n: 3,
        title: 'Fixed-rate intravenous insulin',
        gated: potassiumGate,
        tone: potassiumGate ? 'crit' : 'info',
        verdict: potassiumGate
          ? 'WITHHELD by the potassium gate.'
          : `0.1 units/kg/h = ${f1(insulinRate)} units/h at ${weight} kg.`,
        detail: 'A fixed rate beats a sliding scale: the aim is to suppress lipolysis and ketogenesis, not to normalise glucose. Fall the glucose by no more than about 3 mmol/L (54 mg/dL) per hour to reduce the risk of cerebral oedema and of an osmotic overshoot. Do not stop the infusion when the glucose reaches target — switch the fluid, keep the insulin.',
        caution: 'Never stop insulin abruptly in type 1 diabetes. Basal insulin must be on board before the infusion is discontinued.',
      },
      {
        n: 4,
        title: 'Potassium replacement in the maintenance fluid',
        gated: false,
        tone: potassium < 5.3 && !oliguria ? 'info' : 'warn',
        verdict: potassium >= 5.3
          ? `Withheld — potassium ${f1(potassium)} mmol/L is at or above 5.3. Recheck before adding any.`
          : oliguria
            ? `Withheld — there is no confirmed urine output. Potassium in the fluid of an anuric patient is how iatrogenic hyperkalaemia happens.`
            : `Add 20–30 mmol potassium per litre of fluid (40 mmol/L below 3.5 mmol/L), target 4–5 mmol/L.`,
        detail: 'Total body potassium is depleted by 3–5 mmol/kg in DKA even when the presenting serum level looks normal or high, because acidosis and insulin deficiency shift it out of cells. The serum value is therefore a poor measure of stores and falls rapidly once treatment starts.',
        caution: '',
      },
      {
        n: 5,
        title: 'Bicarbonate',
        gated: false,
        tone: ph < 6.9 ? 'warn' : 'ok',
        verdict: ph < 6.9
          ? `Consider — pH ${f2(ph)} is below 6.9. Give briefly and recheck.`
          : `NOT indicated — pH ${f2(ph)} is above 6.9.`,
        detail: 'Above pH 6.9 bicarbonate has no demonstrated benefit and causes harm: paradoxical intracellular and CSF acidosis, delayed ketone clearance, hypokalaemia, hypernatraemia and, in children, an association with cerebral oedema. Below 6.9 the published regimen is 100 mmol sodium bicarbonate with 20 mmol potassium chloride in 400 mL sterile water over 2 hours, repeated until pH exceeds 7.0.',
        caution: '',
      },
      {
        n: 6,
        title: 'Phosphate',
        gated: false,
        tone: 'ok',
        verdict: 'Not routine.',
        detail: 'Routine phosphate replacement has not improved outcomes and can cause symptomatic hypocalcaemia. Consider only for a level below about 0.32 mmol/L (1 mg/dL), or where hypophosphataemia is causing cardiac or respiratory muscle compromise or haemolysis.',
        caution: '',
      },
      {
        n: 7,
        title: 'Overlap with subcutaneous basal insulin',
        gated: false,
        tone: 'info',
        verdict: 'Give the first subcutaneous basal dose 1–2 hours BEFORE stopping the infusion.',
        detail: 'Intravenous insulin has a half-life of minutes. Stopping the drip without subcutaneous basal already absorbed lets lipolysis restart and DKA recurs within hours — this is one of the commonest causes of readmission for a second episode. Continue the dextrose-containing fluid through the overlap so the basal can be given without hypoglycaemia.',
        caution: '',
      },
      {
        n: 8,
        title: 'Resolution, and what happens next',
        gated: false,
        tone: 'info',
        verdict: 'Glucose < 11.1 mmol/L AND at least two of: bicarbonate ≥ 18 mmol/L, pH > 7.3, anion gap ≤ 12 mmol/L.',
        detail: 'Once resolved and the patient is eating, convert to the usual subcutaneous regimen — in type 1 diabetes that means basal-bolus, restarted at a dose informed by the pre-admission total daily dose and the insulin requirement observed during the crisis. Then look for the precipitant, educate, and arrange follow-up.',
        caution: '',
      },
    ];

    const resolution = [
      { key: 'g', item: 'Glucose < 11.1 mmol/L (200 mg/dL)', met: glucose < 11.1, shown: `${f1(glucose)} mmol/L`, mandatory: true },
      { key: 'b', item: 'Bicarbonate ≥ 18 mmol/L', met: bicarb >= 18, shown: `${f1(bicarb)} mmol/L`, mandatory: false },
      { key: 'p', item: 'Venous pH > 7.3', met: ph > 7.3, shown: f2(ph), mandatory: false },
      { key: 'a', item: 'Anion gap ≤ 12 mmol/L', met: anionGap <= 12, shown: `${f1(anionGap)} mmol/L`, mandatory: false },
    ];
    const optionalMet = resolution.filter((r) => !r.mandatory && r.met).length;
    const resolved = resolution[0].met && optionalMet >= 2;

    return {
      glucoseMgdl, effOsm, totalOsm, anionGap, anionGapK, excessGlucose,
      correctedKatz, correctedHillier, deltaRatio, stupor, drowsy,
      dkaCriteria, dkaMetCount, isDka, euglycaemicDka,
      hhsCriteria, hhsMetCount, isHhs,
      severity, diagnosis, steps, potassiumGate, fluidLow, fluidHigh, insulinRate,
      resolution, optionalMet, resolved,
    };
  }, [glucose, ph, bicarb, ketones, sodium, potassium, chloride, urea, mentalStatus, oliguria, sglt2, weight]);

  /* ------------------------------------------------- thyroid decision grid */

  const thyroid = useMemo(() => {
    const tsh = 10 ** logTsh;
    const tshSuppressed = tsh < 0.4;
    const tshGrade2 = tsh < 0.1;
    const tshHigh = tsh > 4.0;
    const tshMarked = tsh > 10;
    const ft4Low = ft4 < 10;
    const ft4High = ft4 > 22;
    const ft4Normal = !ft4Low && !ft4High;
    const ft3Low = ft3 < 3.5;
    const ft3High = ft3 > 6.5;
    const ft3Normal = !ft3Low && !ft3High;

    const rules = [
      {
        key: 'biotin',
        test: biotin,
        p: {
          label: 'UNINTERPRETABLE — biotin immunoassay interference',
          tone: 'crit',
          mechanism: 'Biotin is not a thyroid problem, it is an assay problem. In a sandwich assay (TSH) excess biotin prevents complex formation and reads falsely LOW; in a competitive assay (free T4, free T3) it reads falsely HIGH. The combination is a perfect biochemical mimic of primary thyrotoxicosis.',
          action: 'Stop biotin for 2–3 days before sampling — longer in renal impairment, and up to a week after the 5–10 g intravenous doses used in some neuroimaging protocols — then repeat. Treating this result would mean giving antithyroid drugs to a euthyroid patient.',
          patient: 'A common hair-and-nail supplement is breaking the blood test itself. Stop it for a few days and repeat the test before anyone acts on this result.',
        },
      },
      {
        key: 'interference',
        test: tshHigh && ft4High,
        p: {
          label: 'TSH raised WITH a raised free T4 — not primary thyroid disease',
          tone: 'crit',
          mechanism: 'A high TSH and a high free T4 together break the negative-feedback loop. Either the measurement is wrong (assay interference, heterophile or anti-ruthenium antibodies, macro-TSH, or the biotin pattern above) or the pituitary is genuinely driving the thyroid.',
          action: 'Repeat on a different assay platform and request heterophile-antibody blocking. If it reproduces, image the pituitary and consider a TSH-secreting adenoma versus resistance to thyroid hormone — distinguished by the alpha-subunit/TSH molar ratio, SHBG, and the family history. Do not start antithyroid drugs on this pattern.',
          patient: 'These two results do not fit together. The laboratory needs to re-test them a different way before any treatment decision is made.',
        },
      },
      {
        key: 'overtHypo',
        test: ft4Low && tshMarked,
        p: {
          label: 'Primary overt hypothyroidism',
          tone: 'warn',
          mechanism: 'The thyroid gland itself is failing. Falling free T4 removes negative feedback on the pituitary thyrotroph, and because that axis is inverse log-linear a modest fall in free T4 produces a very large rise in TSH. Hashimoto thyroiditis, post-ablative and post-surgical disease, and iodine excess or deficiency all land here.',
          action: 'Full replacement levothyroxine, dosed on ideal body weight at about 1.6 µg/kg/day, rechecked at 6–8 weeks. Check thyroid peroxidase antibodies once to establish the cause, and check for co-existing autoimmune disease — coeliac, type 1 diabetes, Addison disease, premature ovarian insufficiency.',
          patient: 'Your thyroid gland is underactive. One tablet a day replaces the hormone it is not making, and the dose is adjusted every couple of months by a blood test.',
        },
      },
      {
        key: 'central',
        test: ft4Low && !tshMarked,
        p: {
          label: 'Central (secondary or tertiary) hypothyroidism — the pattern a TSH-first algorithm MISSES',
          tone: 'crit',
          mechanism: 'Free T4 is low but the TSH is low, normal, or only mildly raised — it is not appropriately elevated for the free T4. Either the pituitary is not secreting TSH (secondary) or the hypothalamus is not secreting TRH (tertiary). Mildly bioinactive TSH can even read within the reference range.',
          action: 'THIS IS THE SINGLE MOST IMPORTANT INTERPRETIVE POINT ON THE PAGE. A TSH-first reflex algorithm reports "normal thyroid function" and the patient is left with untreated hypopituitarism. Order the rest of the pituitary axis: 09:00 cortisol or a short Synacthen test (adrenal insufficiency MUST be excluded and treated BEFORE levothyroxine, or thyroxine will precipitate an adrenal crisis), LH/FSH/oestradiol or testosterone, IGF-1, prolactin, and pituitary MRI. Dose levothyroxine against FREE T4 in the upper half of its range, never against TSH, because TSH is uninformative here.',
          patient: 'The problem is not your thyroid gland — it is the signal from the pituitary gland that tells the thyroid what to do. This needs specialist hormone testing, including a check of your adrenal glands before any thyroid treatment starts.',
        },
      },
      {
        key: 'overtHyper',
        test: tshSuppressed && (ft4High || ft3High),
        p: {
          label: ft3High && !ft4High ? 'Primary overt hyperthyroidism — T3 toxicosis' : 'Primary overt hyperthyroidism',
          tone: 'crit',
          mechanism: 'Autonomous thyroid hormone secretion suppresses TSH below the assay\'s functional sensitivity. Graves disease (with TSH-receptor antibodies), toxic multinodular goitre and a solitary toxic adenoma are the common causes; thyroiditis produces the same biochemistry by leakage rather than overproduction, and that distinction changes treatment completely.',
          action: 'Establish the cause before treating: TSH-receptor antibodies, thyroid ultrasound with Doppler, and a radionuclide uptake scan where available. Graves disease is treated with an antithyroid drug (carbimazole or methimazole; propylthiouracil in the first trimester and in thyroid storm), radioiodine or surgery. Thyroiditis is self-limiting and antithyroid drugs do not work on a leak. Beta-blockade for symptoms, and warn every patient on a thionamide about agranulocytosis — a sore throat means stop and check a full blood count immediately.',
          patient: 'Your thyroid is overactive. The next step is finding out why, because the different causes need different treatments.',
        },
      },
      {
        key: 'subclinHyper',
        test: tshSuppressed && ft4Normal && ft3Normal,
        p: {
          label: tshGrade2
            ? 'Subclinical hyperthyroidism, GRADE 2 (TSH < 0.1 mU/L)'
            : 'Subclinical hyperthyroidism, GRADE 1 (TSH 0.1–0.4 mU/L)',
          tone: tshGrade2 ? 'warn' : 'info',
          mechanism: 'TSH is suppressed but the peripheral hormones have not yet risen above their reference ranges. The grade is not a formality: the excess atrial-fibrillation, bone-loss and mortality risk in the published cohorts is concentrated almost entirely in grade 2.',
          action: tshGrade2
            ? 'Grade 2 warrants treatment in most patients over 65 and in anyone with atrial fibrillation, osteoporosis, heart failure or unexplained weight loss, and warrants investigation of the cause in everyone. Repeat at 3–6 months first to exclude a transient thyroiditis, then a uptake scan. Atrial-fibrillation risk should be scored and anticoagulation considered on its own merits.'
            : 'Grade 1: confirm persistence at 3–6 months, look for a cause, and treat selectively — usually only if there is a nodular goitre, cardiovascular risk, osteoporosis or symptoms. Many grade 1 results revert spontaneously, particularly the destructive thyroiditides.',
          patient: tshGrade2
            ? 'Your thyroid is slightly overactive in a way that matters, especially for your heart rhythm and your bones. It needs follow-up and probably treatment.'
            : 'Your thyroid shows a mild overactivity signal. It often settles on its own, so the usual plan is to repeat the test in a few months.',
        },
      },
      {
        key: 'subclinHypo',
        test: tshHigh && ft4Normal && ft3Normal,
        p: {
          label: tshMarked
            ? 'Subclinical hypothyroidism, TSH > 10 mU/L — treat as overt'
            : 'Subclinical hypothyroidism, TSH 4.5–10 mU/L',
          tone: tshMarked ? 'warn' : 'info',
          mechanism: 'The pituitary is having to shout to keep free T4 inside its reference range. It is a biochemical staging point, not a disease in itself, and it is not reliably symptomatic.',
          action: tshMarked
            ? 'Above 10 mU/L most guidelines treat, because progression to overt disease, cardiovascular risk and symptom burden all rise. Full or near-full replacement, rechecked at 6–8 weeks.'
            : 'Below 10 mU/L the decision is genuinely contested — see the trial evidence beside this grid. Treat if there are clear symptoms, a goitre, positive TPO antibodies, dyslipidaemia, or pregnancy or planned pregnancy (where the target is different again). Otherwise observe with 6–12 monthly TSH.',
          patient: tshMarked
            ? 'Your thyroid is working harder than it should to keep up. Treatment is usually advised at this level.'
            : 'Your thyroid is a little sluggish but still keeping your hormone level normal. Whether to treat at this stage is a real judgement call, and the best trial evidence says treatment often makes no difference to how people feel.',
        },
      },
      {
        key: 'isolatedFt3',
        test: ft3High || ft3Low,
        p: {
          label: 'Isolated free T3 abnormality',
          tone: 'info',
          mechanism: 'Free T3 assays are less precise than free T4 assays, and T3 is the first thing to fall in non-thyroidal illness and in starvation because peripheral 5′-deiodinase activity drops. An isolated abnormal T3 with a normal TSH and free T4 is more often an assay or illness artefact than thyroid disease.',
          action: 'Do not diagnose on an isolated free T3. Recheck with the TSH and free T4 once the patient is well, and consider whether a drug is inhibiting deiodinase — amiodarone, high-dose glucocorticoids and propylthiouracil all do.',
          patient: 'One of the three thyroid numbers is outside range on its own. On its own that usually does not mean a thyroid problem, and it is worth repeating.',
        },
      },
      {
        key: 'euthyroid',
        test: !tshSuppressed && !tshHigh && ft4Normal && ft3Normal,
        p: {
          label: 'Euthyroid — no biochemical thyroid disease',
          tone: 'ok',
          mechanism: 'TSH, free T4 and free T3 are all inside their laboratory reference ranges and mutually consistent.',
          action: 'No thyroid action indicated. Remember that a normal TSH does not exclude recent change (6–8 weeks are needed to reach steady state after any dose or illness change), early central disease, or assay interference.',
          patient: 'Your thyroid blood tests look normal.',
        },
      },
      {
        key: 'atypical',
        test: true,
        p: {
          label: 'Does not fit one of the classical patterns',
          tone: 'warn',
          mechanism: 'Mixed or evolving disease, recovery from non-thyroidal illness, assay interference, or treatment in progress can all produce a pattern with no tidy name.',
          action: 'Repeat once the clinical context is stable, on the same assay platform, and interpret against the trend rather than a single sample. Involve an endocrinologist if it persists.',
          patient: 'These results do not fit a standard pattern. The safest next step is to repeat them when you are well and compare with your previous results.',
        },
      },
    ];

    const matched = rules.find((r) => r.test);
    const pattern = matched.p;
    const patternKey = matched.key;

    const confounders = [
      { key: 'amio', on: amiodarone, drug: 'Amiodarone', effect: 'raises TSH (first 1–3 months), raises free T4, LOWERS free T3', detail: 'About 37 % iodine by weight: a 200 mg tablet delivers roughly 75 mg of iodine per day, several hundred times the 150 µg daily requirement. It also blocks 5′-deiodinase, so T4 to T3 conversion falls. It causes BOTH a destructive thyrotoxicosis (type 2, in a normal gland, treated with glucocorticoids) and an iodine-driven blocking thyrotoxicosis (type 1, in a nodular or Graves gland, treated with thionamide and perchlorate) — and the two can coexist. Baseline and 6-monthly TSH is mandatory.' },
      { key: 'li', on: lithium, drug: 'Lithium', effect: 'raises TSH, low free T4', detail: 'Inhibits colloid formation and thyroid hormone release, causing goitre and, in published series, hypothyroidism in roughly 6–20 % of long-term users. Check TSH before starting, at 6 months, then annually. Treat the hypothyroidism — do not stop the lithium, which is usually the more important drug.' },
      { key: 'iodine', on: iodineContrast, drug: 'Iodinated contrast', effect: 'either direction, delayed by weeks to months', detail: 'A single CT contrast load can deliver grams of iodine. It may cause a Wolff-Chaikoff block (hypothyroidism, usually transient) or a Jod-Basedow phenomenon (iodine-driven hyperthyroidism, dangerous in an autonomous nodule or a Graves gland). It also invalidates radioactive iodine uptake scanning and radioiodine treatment for several weeks.' },
      { key: 'steroid', on: steroidHighDose, drug: 'High-dose glucocorticoids', effect: 'LOWERS TSH and free T3', detail: 'Suppresses TRH and TSH secretion directly and inhibits peripheral T4 to T3 conversion. A suppressed TSH in a patient on dexamethasone or high-dose prednisolone is not thyrotoxicosis.' },
      { key: 'dopa', on: dopamineInfusion, drug: 'Dopamine infusion (also dobutamine, octreotide, rexinoids)', effect: 'LOWERS TSH', detail: 'Dopaminergic agonists suppress TSH secretion centrally and can take a critically ill patient\'s TSH below the reference range with completely normal thyroid function. This is one of the mechanisms behind the sick-euthyroid pattern.' },
      { key: 'biotin', on: biotin, drug: 'Biotin (vitamin B7) supplements', effect: 'falsely LOW TSH with falsely HIGH free T4 and free T3', detail: 'Interferes with the biotin-streptavidin chemistry of most modern immunoassays — it does not affect the patient, only the tube. The pattern mimics primary hyperthyroidism so closely that it has been reported as a cause of inappropriate antithyroid drug and radioiodine treatment. Stop 2–3 days before sampling.' },
    ];
    const activeConfounders = confounders.filter((c) => c.on);

    /* Half-life arithmetic for the 6–8 week retest interval. */
    const halfLives = 5;
    const t4HalfLifeDays = 7;
    const steadyStateDays = halfLives * t4HalfLifeDays;

    /* Subclinical hyperthyroidism grade boundary differs between publications:
       0.4, 0.44 and 0.5 mU/L are all in use. */
    const gradeBoundaryAmbiguous = tsh >= 0.4 && tsh <= 0.5;

    return {
      tsh, tshSuppressed, tshGrade2, tshHigh, tshMarked,
      ft4Low, ft4High, ft4Normal, ft3Low, ft3High, ft3Normal,
      pattern, patternKey, confounders, activeConfounders,
      ntieOverlay: acutelyUnwell,
      steadyStateDays, steadyStateWeeks: steadyStateDays / 7,
      gradeBoundaryAmbiguous,
      log10tsh: logTsh,
    };
  }, [logTsh, ft4, ft3, biotin, amiodarone, lithium, iodineContrast, steroidHighDose, dopamineInfusion, acutelyUnwell]);

  /* -------------------------------------------------- levothyroxine dose */

  const levo = useMemo(() => {
    const ideal = body.ideal;
    const fullIdeal = 1.6 * ideal;
    const fullActual = 1.6 * weight;
    const excessFromActualWeight = fullActual - fullIdeal;
    const elderly = 1.0 * ideal; // ATA: closer to 1.0 µg/kg/day in the elderly
    const startLow = age >= 65 || ischaemicHeart;
    const strengths = [12.5, 25, 37.5, 50, 62.5, 75, 88, 100, 112, 125, 137, 150, 175, 200];
    const nearestTo = (target) => strengths.reduce(
      (best, s) => (Math.abs(s - target) < Math.abs(best - target) ? s : best),
      strengths[0],
    );
    const partialLow = ideal > 0 ? 25 / ideal : NaN;
    const partialHigh = ideal > 0 ? 50 / ideal : NaN;
    const pregnancyTarget = pregnancy || thyroid.patternKey === 'central';

    return {
      ideal, fullIdeal, fullActual, excessFromActualWeight, elderly, startLow,
      nearestIdeal: nearestTo(fullIdeal),
      nearestActual: nearestTo(fullActual),
      nearestElderly: nearestTo(elderly),
      partialLow, partialHigh, pregnancyTarget, strengths,
    };
  }, [body.ideal, weight, age, ischaemicHeart, pregnancy, thyroid.patternKey]);

  /* --------------------------------------------------------- bone density */

  const bone = useMemo(() => {
    const tScore = youngSd > 0 ? (bmd - youngMean) / youngSd : NaN;
    const zScore = ageSd > 0 ? (bmd - ageMean) / ageSd : NaN;
    const tValid = (female && (age >= 50 || menopausal)) || (!female && age >= 50);
    const reportable = tValid ? tScore : zScore;

    const whoClass = tScore >= -1.0
      ? { label: 'Normal BMD (WHO)', tone: 'ok', text: 'T-score at or above −1.0.' }
      : tScore > -2.5
        ? { label: 'Low bone mass / osteopenia', tone: 'info', text: 'T-score between −1.0 and −2.5. A descriptive band, not a disease, and most fractures in the population actually occur in this band simply because it is much larger than the osteoporotic one.' }
        : fragilityFracture
          ? { label: 'Severe (established) osteoporosis', tone: 'crit', text: 'T-score at or below −2.5 WITH a fragility fracture. This is the category where treatment is least negotiable.' }
          : { label: 'Osteoporosis (WHO)', tone: 'crit', text: 'T-score at or below −2.5.' };

    const zClass = zScore > -2.0
      ? { label: 'Within the expected range for age', tone: 'ok' }
      : { label: 'Below the expected range for age', tone: 'warn' };

    const fraxInputs = [
      { key: 'age', item: 'Age and sex', entered: `${age} y, ${sex}`, on: true },
      { key: 'bmi', item: 'Weight and height (→ BMI)', entered: `${weight} kg, ${height} cm, BMI ${f1(body.bmi)}`, on: body.bmi < 21 },
      { key: 'fx', item: 'Prior fragility fracture', entered: fragilityFracture ? 'yes' : 'no', on: fragilityFracture },
      { key: 'parent', item: 'Parental hip fracture', entered: parentHipFx ? 'yes' : 'no', on: parentHipFx },
      { key: 'smoke', item: 'Current smoking', entered: smoker ? 'yes' : 'no', on: smoker },
      { key: 'steroid', item: 'Glucocorticoids ≥ 5 mg prednisolone-equivalent daily for ≥ 3 months', entered: glucocorticoids ? 'yes' : 'no', on: glucocorticoids },
      { key: 'ra', item: 'Rheumatoid arthritis', entered: rheumatoid ? 'yes' : 'no', on: rheumatoid },
      { key: 'sec', item: 'Secondary osteoporosis (type 1 diabetes, premature menopause, malabsorption, chronic liver or kidney disease, hyperthyroidism, hyperparathyroidism)', entered: (typeOne || (menopausal && age < 45)) ? 'yes' : 'no', on: typeOne || (menopausal && age < 45) },
      { key: 'alc', item: 'Alcohol ≥ 3 units per day', entered: alcoholHeavy ? 'yes' : 'no', on: alcoholHeavy },
      { key: 'bmd', item: 'Femoral-neck BMD (optional; FRAX runs with and without it)', entered: `${f2(bmd)} g/cm²`, on: true },
    ];

    return { tScore, zScore, tValid, reportable, whoClass, zClass, fraxInputs, entered: fraxInputs.filter((i) => i.on).length };
  }, [bmd, youngMean, youngSd, ageMean, ageSd, age, female, menopausal, fragilityFracture, parentHipFx, smoker, glucocorticoids, rheumatoid, alcoholHeavy, typeOne, weight, height, body.bmi]);

  /* ------------------------------------------------------------- headline */

  const acuteHeadline = acute.potassiumGate
    ? `${acute.diagnosis.label} · K⁺ gate CLOSED`
    : acute.diagnosis.label;

  return (
    <PageShell
      kicker="Module · Endocrinology"
      title="Endocrinology — glycaemia, thyroid axis and metabolic emergencies"
      doctorLead="Six decision problems worked end to end on one synthetic patient: HbA1c converted to estimated average glucose and then audited for the red-cell conditions that invalidate it; continuous-glucose metrics scored against three published ATTD target sets that disagree about the same record; type 1 bolus arithmetic from the 500 and 1800 rules with two competing insulin-on-board models shown side by side; a full DKA/HHS diagnostic, severity and gated-management engine with effective osmolality, anion gap and dual corrected sodium; a six-pattern thyroid decision grid that catches central hypothyroidism; levothyroxine dosing on ideal body weight; and T/Z-score densitometry with the FRAX boundary stated rather than faked."
      patientLead="This page works out what an hormone specialist thinks about: how your average blood sugar really compares with your blood test, what your continuous glucose monitor is telling us, how much insulin a meal needs, what happens in a diabetic emergency, whether your thyroid is underactive or overactive, how much thyroid tablet you need, and how strong your bones are. Every number is shown with its working."
      guidance="You can move the sliders to see how each decision changes. Nothing on this page starts, stops or doses a medicine. Insulin, thyroid tablets and emergency fluids must be prescribed by a clinician who can examine you and see your real blood tests. If you are vomiting, breathing deeply, confused or very drowsy with high sugars, that is an emergency — call for help now rather than reading further."
      actions={
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">ADAG eAG</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">GMI · TIR (ATTD)</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">500 / 1800 rules · IOB</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">DKA vs HHS</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">TSH / FT4 grid</span>
          <span className="rounded-full border border-slate-600/60 bg-slate-800/60 px-3 py-1">T- and Z-score</span>
        </div>
      }
    >
      {/* CARDS */}
    </PageShell>
  );
}
