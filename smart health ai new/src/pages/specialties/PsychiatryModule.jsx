/**
 * Psychiatry module (`/modules/psychiatry`) — one of the specialty clinical
 * modules, expanded into a standalone page.
 *
 * WHAT IS COMPUTED, AND FROM WHERE
 * --------------------------------
 * PHQ-9 — nine items, each 0 (not at all) to 3 (nearly every day), summed to a
 *   0–27 total. Bands: 0–4 minimal, 5–9 mild, 10–14 moderate, 15–19
 *   moderately severe, 20–27 severe (Kroenke 2001, J Gen Intern Med 16:606–13).
 *   At a cut-off of 10 or more: sensitivity ≈ 88 %, specificity ≈ 88 % in the
 *   derivation cohorts. The post-test probability shown is computed live from
 *   those operating characteristics plus a STATED assumed prevalence of major
 *   depression of 10 % in primary care — a cohort assumption, never an
 *   individual prediction. Response (a fall of at least 50 % from baseline)
 *   and remission (total below 5) are computed from a baseline-total slider.
 * GAD-7 — seven items 0–3, total 0–21. Bands 0–4 minimal, 5–9 mild, 10–14
 *   moderate, 15–21 severe; at 10 or more sensitivity ≈ 89 %, specificity
 *   ≈ 82 % (Spitzer 2006, Arch Intern Med 166:1092–7). Same live arithmetic
 *   with a stated assumed GAD prevalence of 5 %.
 * C-SSRS — the Columbia-Suicide Severity Rating Scale FRAMEWORK only (Posner
 *   2011, Am J Psychiatry 168:1266–77): the five-level ideation continuum,
 *   the behaviour subscale, and three intensity modifiers. The output is a
 *   structured formulation, never a number. No validated cut-point turns this
 *   instrument into a risk category, and this page refuses to invent one.
 *   Against risk prediction generally: Belsher 2019 (JAMA Psychiatry
 *   76:642–51) reviewed 365 models and found poor positive predictive value;
 *   Quinlivan 2016 (Lancet Psychiatry 3:1119–26) found that only about 3 % of
 *   people who died by suicide had been categorised high-risk at last contact.
 *   NICE CG16/NG225 advises against using risk-prediction tools to decide who
 *   receives treatment. Post-discharge remains the highest-risk period
 *   (Chung 2017, JAMA Psychiatry 74:247–55).
 * AUDIT — WHO instrument (Babor et al., AUDIT handbook 2001). Items 1–8 are
 *   scored 0–4; items 9 and 10 (injury, concern of others) are scored 0, 2 or
 *   4 ONLY. Total 0–40. Cut-offs: 8 or more hazardous/harmful, 16 or more
 *   harmful, 20 or more probable dependence. AUDIT-C is items 1–3 (0–12),
 *   positive at 4 or more in men and 3 or more in women (Bush 1998; Bradley
 *   2007). Wording is paraphrased; AUDIT is WHO copyright but free to use with
 *   attribution.
 * CIWA-Ar — Sullivan 1989 (Arch Intern Med 149:810–4). Ten items; nine scored
 *   0–7 and orientation/clouding of sensorium scored 0–4, total 0–67. Bands
 *   used here: below 8 minimal, 8–15 moderate (many protocols treat 8–10 as the
 *   dosing threshold), 16–20 severe, above 20 severe with delirium-tremens
 *   risk. The symptom-triggered chlordiazepoxide strategy is Saitz 1994 (JAMA
 *   272:1790–5, n = 101): equivalent outcomes with substantially less
 *   medication and a median 9 h versus 68 h of treatment. This page does not
 *   compute a weight-based dose nomogram; the trial did not use one, and dose
 *   selection remains a local-protocol decision.
 * Antipsychotic dose equivalence — Woods 2003 (J Clin Psychiatry 64:1362–71):
 *   chlorpromazine 100 mg ≈ haloperidol 2 mg, risperidone 2 mg, olanzapine
 *   5 mg, quetiapine 75 mg, ziprasidone 20 mg. Aripiprazole (7.5 mg) and
 *   clozapine (50 mg) are appended from later consensus work (Gardner 2010,
 *   Am J Psychiatry 167:686–93; Leucht DDD-based tables) and flagged as such.
 * Lithium — therapeutic ranges per NICE/Maudsley convention: acute 0.8–1.0
 *   mmol/L, maintenance 0.6–0.8 (0.4–0.6 in the elderly), toxicity generally
 *   above 1.5, severe above 2.5. Twelve-hour post-dose trough after steady
 *   state (about 5 half-lives). Cockcroft-Gault 1976 (Nephron 16:31–41)
 *   creatinine clearance from age, sex, weight and serum creatinine. The
 *   extracorporeal-treatment decision follows EXTRIP 2015 (Decker et al., Am J
 *   Kidney Dis 66:677–88): recommended above 5.0 mmol/L, or above 4.0 with
 *   impaired kidney function, or at ANY level with decreased consciousness,
 *   seizures or life-threatening dysrhythmias; suggested if the level keeps
 *   rising despite fluids. Thiazides raise lithium by roughly 25–40 %;
 *   other interactions are shown directionally, without invented coefficients.
 *   Teratogenicity: Ebstein association is real but the absolute risk is small
 *   — about 2.4 % versus 1.2 % cardiac malformations unexposed in the largest
 *   US Medicaid pregnancy cohort (Patorno 2017, BMJ). SILENT (irreversible
 *   cerebellar dysfunction) follows severe toxicity.
 * Clozapine — haematological schedule: weekly FBC for the first 18 weeks
 *   (UK/CPMS) or first 6 months (US REMS), then fortnightly (UK to 1 year; US
 *   months 6–12), then monthly; dispensing is conditional on a current ANC.
 *   UK-style action table: continue at 1.5 or above; 1.0–1.5 increase
 *   surveillance and repeat; below 1.0 stop and refer urgently. Benign ethnic
 *   neutropenia uses lower accepted ranges (continue at 1.0 or above,
 *   surveillance 0.5–1.0, stop below 0.5). The 2021 US REMS permits
 *   continuation with intensified monitoring at 1.0–1.5 and reserves mandatory
 *   interruption for severe neutropenia below 0.5. The two systems genuinely
 *   disagree for the same count and are shown side by side. Agranulocytosis is
 *   about 0.8 % in year 1 (Alvir 1993, NEJM 329:162–7, n = 11 555). Myocarditis
 *   is concentrated in the first 4 weeks (Kilian 1999; Ronaldson 2011):
 *   troponin and CRP are checked weekly in that window, and troponin above
 *   twice the upper limit of normal — or CRP above 100 mg/L with a troponin
 *   rise — requires urgent assessment and usually stopping the drug. Seizure
 *   risk is dose-dependent: about 1 % at 300 mg/day or less, 2.7 % at
 *   300–600 mg/day, 4.4 % above 600 mg/day (Devinsky 1991). Gastrointestinal
 *   hypomotility is an under-recognised cause of death (Every-Palmer 2018):
 *   prophylactic laxatives, never dismiss constipation. Smoking induces
 *   CYP1A2, so stopping smoking can raise clozapine levels by roughly 50–70 %
 *   within days and requires dose review.
 * QT — three corrections from measured QT (ms) and heart rate (bpm): Bazett
 *   (QT / √RR, 1920), Fridericia (QT / ∛RR, 1920) and Hodges
 *   (QT + 1.75 × (HR − 60), 1983). Bazett over-corrects at high rates and
 *   under-corrects at low ones, so all three are displayed. Prolonged is above
 *   450 ms in men and above 470 ms in women; above 500 ms, or a rise of more
 *   than 60 ms from baseline, carries torsades risk (AHA/ACCF/HRS 2009).
 *   Citalopram is capped at 40 mg/day (20 mg if over 60, hepatic impairment,
 *   CYP2C19 poor metaboliser, cimetidine or a CYP2C19 inhibitor) per FDA 2011
 *   and MHRA 2011; escitalopram at 20 mg (10 mg in the same groups).
 *   Antipsychotic QT ranking follows published reviews (Tisdale 2010 AHA
 *   statement; Reilly 2000; CredibleMeds).
 * Serotonin toxicity — Hunter Serotonin Toxicity Criteria (Dunkley 2003, QJM
 *   96:635–42, n = 2222; ≈ 84 % sensitivity, ≈ 97 % specificity against
 *   toxicologist adjudication), implemented as the real five-combination
 *   decision rule over toggles. It is a clinical diagnosis, not a lab test.
 * 4AT — free to use (4at.net; Bellelli 2014, CMAJ 186:E467–E474, n = 785:
 *   sensitivity ≈ 89.7 %, specificity ≈ 84.1 % for delirium). Four items with
 *   the published anchors: alertness 0 or 4; AMT4 0/1/2; attention 0/1/2;
 *   acute change 0 or 4. Total 0–12 — the maximum is 12 precisely because AMT4
 *   and attention each max at 2. Some summaries mis-quote AMT4 "unable" as 4,
 *   which would wrongly make the maximum 14. Bands: 0 delirium/severe cognitive
 *   impairment unlikely (but 0 does not exclude delirium in a reduced
 *   conscious level); 1–3 possible delirium or other cognitive impairment;
 *   4 or more possible delirium with or without cognitive impairment. Live
 *   likelihood-ratio arithmetic with a stated 20 % prevalence in older acute
 *   admissions. Dementia antipsychotic mortality: FDA boxed warning 2005, about
 *   1.6–1.7-fold relative increase; absolute excess roughly one to two deaths
 *   per 100 patients treated over 10–12 weeks (Schneider 2005, JAMA
 *   293:1526–35). Agar 2017 (JAMA Intern Med 177:1474–82) found haloperidol plus
 *   lorazepam was worse than placebo for agitation in palliative dementia care.
 *   HELP (Inouye 1999, JAMA 281:669–75) reduced delirium incidence with a
 *   multicomponent non-pharmacological protocol.
 *
 * DELIBERATELY NOT COMPUTED
 * -------------------------
 * No diagnosis of any kind. No individual suicide-risk score or category. No
 * clozapine/norclozapine plasma-level interpretation. No benzodiazepine taper
 * calculator. No Child-Pugh/MELD (the hepatology module owns liver function).
 * No thyroid or adrenal workup. No ECG waveform analysis — QT is hand-entered.
 * No pharmacogenomics beyond a CYP2C19 flag. No paediatric or pregnancy dosing
 * arithmetic. Every probability is a cohort average under a stated prevalence
 * assumption, never an individual prediction. Nothing here is validated on this
 * platform's data; the synthetic record is deliberately comorbid so every
 * calculator has something to say, which no real patient would be.
 */
import { useMemo, useState } from 'react';
import {
  PageShell, SectionCard, StatCard, StatusBadge, DataTable, Bar, Grid,
} from '../../components/ux/UxKit.jsx';

const f0 = (n) => Math.round(Number(n));
const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const RANGE03 = range(0, 3);
const RANGE04 = range(0, 4);
const RANGE07 = range(0, 7);
const AUDIT_HARM_VALUES = [0, 2, 4];
const AT4_ONOFF = [0, 4];
const AT4_SMALL = [0, 1, 2];
const CSSRS_INTENSITY = [1, 2, 3, 4, 5];

/* ------------------------------------- published operating characteristics */

const PHQ9_SENS = 0.88;
const PHQ9_SPEC = 0.88;
const MDD_PREVALENCE = 0.10;
const GAD7_SENS = 0.89;
const GAD7_SPEC = 0.82;
const GAD_PREVALENCE = 0.05;
const AT4_SENS = 0.897;
const AT4_SPEC = 0.841;
const DELIRIUM_PREVALENCE = 0.20;

/** Live post-test probability from sens/spec plus a stated prevalence. */
function postTestProb(sens, spec, prevalence, positive) {
  const lr = positive ? sens / (1 - spec) : (1 - sens) / spec;
  const priorOdds = prevalence / (1 - prevalence);
  const postOdds = priorOdds * lr;
  return postOdds / (1 + postOdds);
}

/* --------------------------------------------------------- item word banks */

const PHQ9_ITEMS = [
  { key: 'p1', text: 'Little interest or pleasure in doing things' },
  { key: 'p2', text: 'Feeling down, depressed or hopeless' },
  { key: 'p3', text: 'Trouble falling or staying asleep, or sleeping too much' },
  { key: 'p4', text: 'Feeling tired or having little energy' },
  { key: 'p5', text: 'Poor appetite or overeating' },
  { key: 'p6', text: 'Feeling bad about yourself — or that you are a failure, or have let yourself or your family down' },
  { key: 'p7', text: 'Trouble concentrating on things such as reading or watching television' },
  { key: 'p8', text: 'Moving or speaking slowly enough that others have noticed — or the opposite, being fidgety or restless' },
  { key: 'p9', text: 'Thoughts that you would be better off dead, or of hurting yourself in some way' },
];
const PHQ9_ANCHOR_NOTE = '0 not at all · 1 several days · 2 more than half the days · 3 nearly every day';

const GAD7_ITEMS = [
  { key: 'g1', text: 'Feeling nervous, anxious or on edge' },
  { key: 'g2', text: 'Not being able to stop or control worrying' },
  { key: 'g3', text: 'Worrying too much about different things' },
  { key: 'g4', text: 'Trouble relaxing' },
  { key: 'g5', text: 'Being so restless that it is hard to sit still' },
  { key: 'g6', text: 'Becoming easily annoyed or irritable' },
  { key: 'g7', text: 'Feeling afraid, as if something awful might happen' },
];

const AUDIT_ITEMS = [
  { key: 'a1', text: 'How often do you have a drink containing alcohol', values: RANGE04, note: 'never 0 · monthly or less 1 · 2–4×/month 2 · 2–3×/week 3 · 4+/week 4' },
  { key: 'a2', text: 'How many standard drinks on a typical drinking day', values: RANGE04, note: '1–2 → 0 · 3–4 → 1 · 5–6 → 2 · 7–9 → 3 · 10+ → 4' },
  { key: 'a3', text: 'How often do you have six or more drinks on one occasion', values: RANGE04, note: 'never 0 · less than monthly 1 · monthly 2 · weekly 3 · daily or almost daily 4' },
  { key: 'a4', text: 'In the past year, how often were you unable to stop drinking once started', values: RANGE04, note: 'never 0 → daily or almost daily 4' },
  { key: 'a5', text: 'How often did drinking stop you meeting normal responsibilities', values: RANGE04, note: 'never 0 → daily or almost daily 4' },
  { key: 'a6', text: 'How often did you need a morning drink to get going', values: RANGE04, note: 'never 0 → daily or almost daily 4' },
  { key: 'a7', text: 'How often did you feel guilt or remorse after drinking', values: RANGE04, note: 'never 0 → daily or almost daily 4' },
  { key: 'a8', text: 'How often could you not remember the night before because of drinking', values: RANGE04, note: 'never 0 → daily or almost daily 4' },
  { key: 'a9', text: 'Have you or someone else been injured because of your drinking', values: AUDIT_HARM_VALUES, note: 'no 0 · yes, but not in the past year 2 · yes, in the past year 4' },
  { key: 'a10', text: 'Has a relative, friend, doctor or other professional expressed concern about your drinking', values: AUDIT_HARM_VALUES, note: 'no 0 · yes, but not in the past year 2 · yes, in the past year 4' },
];

const CIWA_ITEMS = [
  { key: 'c1', text: 'Nausea and vomiting', max: 7 },
  { key: 'c2', text: 'Tremor', max: 7 },
  { key: 'c3', text: 'Paroxysmal sweats', max: 7 },
  { key: 'c4', text: 'Anxiety', max: 7 },
  { key: 'c5', text: 'Agitation', max: 7 },
  { key: 'c6', text: 'Tactile disturbances', max: 7 },
  { key: 'c7', text: 'Auditory disturbances', max: 7 },
  { key: 'c8', text: 'Visual disturbances', max: 7 },
  { key: 'c9', text: 'Headache', max: 7 },
  { key: 'c10', text: 'Orientation and clouding of sensorium', max: 4 },
];

const CSSRS_IDEATION = [
  { level: 1, text: 'Wish to be dead' },
  { level: 2, text: 'Non-specific active suicidal thoughts' },
  { level: 3, text: 'Active ideation with any methods, without a specific plan and without intent to act' },
  { level: 4, text: 'Active ideation with some intent to act, without a specific plan' },
  { level: 5, text: 'Active ideation with a specific plan and intent' },
];

const CSSRS_BEHAVIOURS = [
  { key: 'actual', text: 'Actual attempt' },
  { key: 'interrupted', text: 'Interrupted attempt' },
  { key: 'aborted', text: 'Aborted or self-interrupted attempt' },
  { key: 'preparatory', text: 'Preparatory acts or rehearsal' },
];

/* ------------------------------------------------------ antipsychotic tables */

const AP_AGENTS = [
  { key: 'haloperidol', label: 'Haloperidol', eq: 2, note: 'Woods 2003' },
  { key: 'risperidone', label: 'Risperidone', eq: 2, note: 'Woods 2003' },
  { key: 'olanzapine', label: 'Olanzapine', eq: 5, note: 'Woods 2003' },
  { key: 'quetiapine', label: 'Quetiapine', eq: 75, note: 'Woods 2003' },
  { key: 'ziprasidone', label: 'Ziprasidone', eq: 20, note: 'Woods 2003' },
  { key: 'aripiprazole', label: 'Aripiprazole', eq: 7.5, note: 'Later consensus — Gardner 2010' },
  { key: 'clozapine', label: 'Clozapine', eq: 50, note: 'Later consensus — Leucht DDD tables' },
];

/* --------------------------------------------------------------- local UI */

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

function NumberField({ label, unit, value, min, max, step, onChange }) {
  return (
    <label className="block text-[11px] text-slate-400">
      {label}{unit ? ` (${unit})` : ''}
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step ?? 1}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full rounded-lg border border-slate-600/70 bg-slate-900/70 px-2 py-1.5 text-sm text-slate-100 outline-none focus:border-cyan-400/60"
      />
    </label>
  );
}

function Toggle({ label, value, onChange, hint }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      aria-pressed={value}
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

function Choice({ label, options, value, onChange, hint }) {
  return (
    <div>
      <div className="text-[11px] text-slate-400">{label}</div>
      <div className="mt-1 flex flex-wrap gap-1">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={value === o.value}
            className={`rounded-md border px-2 py-1 text-[11px] transition ${value === o.value ? 'border-cyan-400/70 bg-cyan-400/15 text-cyan-200' : 'border-slate-700/60 bg-slate-900/50 text-slate-300 hover:border-slate-500/60'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {hint ? <div className="mt-1 text-[10px] text-slate-500">{hint}</div> : null}
    </div>
  );
}

function ScoreRow({ index, text, value, onChange, values, note }) {
  return (
    <div className="rounded-lg border border-slate-700/50 bg-slate-900/40 p-2">
      <div className="flex items-start justify-between gap-3">
        <div className="text-[11px] leading-snug text-slate-300">
          <span className="mr-1 text-slate-500">{index}.</span>
          {text}
        </div>
        <div className="flex shrink-0 gap-1">
          {values.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onChange(v)}
              aria-pressed={value === v}
              className={`h-6 w-6 rounded border text-[11px] tabular-nums transition ${value === v ? 'border-cyan-400/70 bg-cyan-400/20 text-cyan-100' : 'border-slate-700/60 bg-slate-900/60 text-slate-400 hover:border-slate-500/60'}`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      {note ? <div className="mt-1 text-[10px] leading-snug text-slate-500">{note}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------ score helpers */

function phqBand(total) {
  if (total >= 20) return { label: 'Severe', tone: 'crit' };
  if (total >= 15) return { label: 'Moderately severe', tone: 'crit' };
  if (total >= 10) return { label: 'Moderate', tone: 'warn' };
  if (total >= 5) return { label: 'Mild', tone: 'info' };
  return { label: 'Minimal', tone: 'ok' };
}

function gadBand(total) {
  if (total >= 15) return { label: 'Severe', tone: 'crit' };
  if (total >= 10) return { label: 'Moderate', tone: 'warn' };
  if (total >= 5) return { label: 'Mild', tone: 'info' };
  return { label: 'Minimal', tone: 'ok' };
}

function auditBand(total) {
  if (total >= 20) return { label: 'Probable dependence', tone: 'crit' };
  if (total >= 16) return { label: 'Harmful use', tone: 'crit' };
  if (total >= 8) return { label: 'Hazardous use', tone: 'warn' };
  return { label: 'Low risk', tone: 'ok' };
}

function ciwaBand(total) {
  if (total > 20) return { label: 'Severe, delirium-tremens risk', tone: 'crit' };
  if (total >= 16) return { label: 'Severe', tone: 'crit' };
  if (total >= 8) return { label: 'Moderate', tone: 'warn' };
  return { label: 'Minimal to mild', tone: 'ok' };
}

function at4Band(total) {
  if (total >= 4) return { label: 'Possible delirium ± cognitive impairment', tone: 'crit' };
  if (total >= 1) return { label: 'Possible delirium or other cognitive impairment', tone: 'warn' };
  return { label: 'Delirium or severe cognitive impairment unlikely', tone: 'ok' };
}

/* -------------------------------------------------------------- component */

export default function PsychiatryModule() {
  /* shared patient context */
  const [age, setAge] = useState(48);
  const [sex, setSex] = useState('female');
  const [weight, setWeight] = useState(64);
  const [creatinine, setCreatinine] = useState(78); // µmol/L
  const female = sex === 'female';

  /* PHQ-9 */
  const [phqItems, setPhqItems] = useState([2, 3, 2, 3, 1, 2, 2, 1, 1]);
  const [phqBaseline, setPhqBaseline] = useState(22);

  /* GAD-7 */
  const [gadItems, setGadItems] = useState([2, 2, 3, 2, 1, 2, 1]);

  /* C-SSRS */
  const [cssrsIdeation, setCssrsIdeation] = useState([true, true, false, false, false]);
  const [cssrsBehaviour, setCssrsBehaviour] = useState({ actual: false, interrupted: false, aborted: false, preparatory: false });
  const [behaviourWindow, setBehaviourWindow] = useState('lifetime');
  const [cssrsFrequency, setCssrsFrequency] = useState(3);
  const [cssrsDuration, setCssrsDuration] = useState(2);
  const [cssrsControllability, setCssrsControllability] = useState(3);

  /* AUDIT and CIWA-Ar */
  const [auditItems, setAuditItems] = useState([3, 3, 2, 1, 1, 0, 1, 0, 0, 0]);
  const [ciwaItems, setCiwaItems] = useState([2, 3, 1, 3, 2, 1, 0, 0, 1, 0]);

  /* antipsychotic equivalence */
  const [apAgent, setApAgent] = useState('risperidone');
  const [apDose, setApDose] = useState(4);

  /* lithium */
  const [lithiumLevel, setLithiumLevel] = useState(1.3);
  const [lithiumPhase, setLithiumPhase] = useState('maintenance');
  const [daysOnLithium, setDaysOnLithium] = useState(7);
  const [liInteractions, setLiInteractions] = useState({
    thiazide: true, aceArb: false, nsaid: false, metronidazole: false, lowSodium: true, caffeine: false,
  });
  const [liKidney, setLiKidney] = useState(false);
  const [liDecreasedConsciousness, setLiDecreasedConsciousness] = useState(false);
  const [liDysrhythmia, setLiDysrhythmia] = useState(false);
  const [liRisingDespiteFluids, setLiRisingDespiteFluids] = useState(false);

  /* clozapine */
  const [weeksOnClozapine, setWeeksOnClozapine] = useState(3);
  const [anc, setAnc] = useState(1.3);
  const [ben, setBen] = useState(false);
  const [clozapineDose, setClozapineDose] = useState(300);
  const [troponinX, setTroponinX] = useState(0.4);
  const [crp, setCrp] = useState(12);

  /* QT and serotonin toxicity */
  const [qt, setQt] = useState(446);
  const [hr, setHr] = useState(82);
  const [serotonin, setSerotonin] = useState({
    spontaneousClonus: false,
    inducibleClonus: true,
    ocularClonus: false,
    agitation: true,
    diaphoresis: false,
    tremor: false,
    hyperreflexia: false,
    hypertonia: false,
    fever38: false,
  });

  /* 4AT */
  const [at4, setAt4] = useState({ alertness: 0, amt4: 1, attention: 1, acuteChange: 0 });

  const setPhqAt = (i, v) => setPhqItems((prev) => prev.map((x, j) => (j === i ? v : x)));
  const setGadAt = (i, v) => setGadItems((prev) => prev.map((x, j) => (j === i ? v : x)));
  const setAuditAt = (i, v) => setAuditItems((prev) => prev.map((x, j) => (j === i ? v : x)));
  const setCiwaAt = (i, v) => setCiwaItems((prev) => prev.map((x, j) => (j === i ? v : x)));

  const phqTotal = phqItems.reduce((a, b) => a + b, 0);
  const gadTotal = gadItems.reduce((a, b) => a + b, 0);
  const auditTotal = auditItems.reduce((a, b) => a + b, 0);
  const auditC = auditItems.slice(0, 3).reduce((a, b) => a + b, 0);
  const ciwaTotal = ciwaItems.reduce((a, b) => a + b, 0);
  const at4Total = at4.alertness + at4.amt4 + at4.attention + at4.acuteChange;

  const phqState = useMemo(() => {
    const band = phqBand(phqTotal);
    const change = phqBaseline > 0 ? ((phqBaseline - phqTotal) / phqBaseline) * 100 : 0;
    return {
      band,
      change,
      response: phqTotal <= phqBaseline * 0.5,
      remission: phqTotal < 5,
      positive: postTestProb(PHQ9_SENS, PHQ9_SPEC, MDD_PREVALENCE, true),
      negative: postTestProb(PHQ9_SENS, PHQ9_SPEC, MDD_PREVALENCE, false),
    };
  }, [phqTotal, phqBaseline]);

  const gadState = useMemo(() => {
    const band = gadBand(gadTotal);
    return {
      band,
      positive: postTestProb(GAD7_SENS, GAD7_SPEC, GAD_PREVALENCE, true),
      negative: postTestProb(GAD7_SENS, GAD7_SPEC, GAD_PREVALENCE, false),
    };
  }, [gadTotal]);

  const at4State = useMemo(() => {
    const band = at4Band(at4Total);
    return {
      band,
      positive: postTestProb(AT4_SENS, AT4_SPEC, DELIRIUM_PREVALENCE, true),
      negative: postTestProb(AT4_SENS, AT4_SPEC, DELIRIUM_PREVALENCE, false),
    };
  }, [at4Total]);

  const highestIdeation = cssrsIdeation.reduce((acc, on, i) => (on ? i + 1 : acc), 0);
  const behaviourKeys = Object.keys(cssrsBehaviour).filter((k) => cssrsBehaviour[k]);

  const apEquivalent = useMemo(() => {
    const agent = AP_AGENTS.find((a) => a.key === apAgent) ?? AP_AGENTS[0];
    const cpz = (apDose / agent.eq) * 100;
    return {
      agent,
      cpz,
      rows: AP_AGENTS.map((a) => ({
        key: a.key,
        agent: a.label,
        cpz: '100 mg',
        equivalent: `${f1((cpz / 100) * a.eq)} mg/day`,
        note: a.note,
      })),
    };
  }, [apAgent, apDose]);

  const lithium = useMemo(() => {
    const scrMgDl = creatinine / 88.4;
    const crCl = scrMgDl > 0
      ? (((140 - age) * weight) / (72 * scrMgDl)) * (female ? 0.85 : 1)
      : NaN;
    const target = lithiumPhase === 'acute'
      ? { lo: 0.8, hi: 1.0, label: 'acute treatment' }
      : age >= 65
        ? { lo: 0.4, hi: 0.6, label: 'maintenance, elderly' }
        : { lo: 0.6, hi: 0.8, label: 'maintenance' };
    const inRange = Number.isFinite(lithiumLevel) && lithiumLevel >= target.lo && lithiumLevel <= target.hi;
    let tone = inRange ? 'ok' : 'warn';
    let interpretation = inRange ? `Within the ${target.label} range` : `Outside the ${target.label} range`;
    if (lithiumLevel > 2.5) { tone = 'crit'; interpretation = 'Severe toxicity range'; }
    else if (lithiumLevel > 1.5) { tone = 'crit'; interpretation = 'Toxic range'; }
    else if (lithiumLevel > target.hi) { tone = 'warn'; interpretation = `Above the ${target.label} range`; }
    else if (lithiumLevel < target.lo) { tone = 'warn'; interpretation = `Below the ${target.label} range`; }

    const reasons = [];
    if (lithiumLevel > 5.0) reasons.push('level above 5.0 mmol/L');
    if (lithiumLevel > 4.0 && liKidney) reasons.push('level above 4.0 mmol/L with impaired kidney function');
    if (liDecreasedConsciousness) reasons.push('decreased consciousness or seizures at any level');
    if (liDysrhythmia) reasons.push('life-threatening dysrhythmia at any level');
    const recommendation = reasons.length > 0
      ? 'Extracorporeal treatment recommended'
      : liRisingDespiteFluids
        ? 'Extracorporeal treatment suggested — level rising despite fluids'
        : 'Criteria for extracorporeal treatment not met on these inputs';

    return { scrMgDl, crCl, target, inRange, tone, interpretation, recommendations: reasons, recommendation };
  }, [creatinine, age, weight, female, lithiumPhase, lithiumLevel, liKidney, liDecreasedConsciousness, liDysrhythmia, liRisingDespiteFluids]);

  const clozapine = useMemo(() => {
    const ukSchedule = weeksOnClozapine <= 18 ? 'Weekly FBC' : weeksOnClozapine <= 52 ? 'Fortnightly FBC' : 'Monthly FBC';
    const usSchedule = weeksOnClozapine <= 26 ? 'Weekly ANC' : weeksOnClozapine <= 52 ? 'Fortnightly ANC' : 'Monthly ANC';

    let action;
    if (ben) {
      if (anc >= 1.0) action = { tone: 'ok', uk: 'Continue', us: 'Continue' };
      else if (anc >= 0.5) action = { tone: 'warn', uk: 'Increase surveillance; repeat FBC', us: 'Interrupt and monitor' };
      else action = { tone: 'crit', uk: 'Stop and refer urgently', us: 'Interrupt; do not rechallenge' };
    } else if (anc >= 1.5) {
      action = { tone: 'ok', uk: 'Continue', us: 'Continue' };
    } else if (anc >= 1.0) {
      action = { tone: 'warn', uk: 'Increase surveillance; repeat FBC', us: 'Continue with intensified monitoring (2021 REMS)' };
    } else if (anc >= 0.5) {
      action = { tone: 'crit', uk: 'Stop and refer urgently', us: 'Interrupt and monitor' };
    } else {
      action = { tone: 'crit', uk: 'Stop and refer urgently', us: 'Interrupt; do not rechallenge' };
    }

    const myocarditis = weeksOnClozapine <= 4 && (troponinX >= 2 || (crp > 100 && troponinX > 1));
    const seizureRisk = clozapineDose <= 300 ? 1 : clozapineDose <= 600 ? 2.7 : 4.4;
    return { ukSchedule, usSchedule, action, myocarditis, seizureRisk };
  }, [weeksOnClozapine, anc, ben, troponinX, crp, clozapineDose]);

  const qtState = useMemo(() => {
    const rate = Math.max(Number(hr), 20);
    const rr = 60 / rate;
    const bazett = qt / Math.sqrt(rr);
    const fridericia = qt / (rr ** (1 / 3));
    const hodges = qt + 1.75 * (rate - 60);
    const threshold = female ? 470 : 450;
    const longest = Math.max(bazett, fridericia, hodges);
    const level = longest > 500 ? 'crit' : longest > threshold ? 'warn' : 'ok';
    return { rr, bazett, fridericia, hodges, threshold, longest, level };
  }, [qt, hr, female]);

  const serotoninPositive = useMemo(() => {
    const s = serotonin;
    return (
      s.spontaneousClonus
      || (s.inducibleClonus && (s.agitation || s.diaphoresis))
      || (s.ocularClonus && (s.agitation || s.diaphoresis))
      || (s.tremor && s.hyperreflexia)
      || (s.hypertonia && s.fever38 && (s.ocularClonus || s.inducibleClonus))
    );
  }, [serotonin]);

  const toggleSerotonin = (key) => setSerotonin((prev) => ({ ...prev, [key]: !prev[key] }));
  const toggleLiInteraction = (key) => setLiInteractions((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <PageShell
      kicker="Psychiatry · clinical module"
      title="Psychiatry: measurement, risk formulation, and psychopharmacology safety"
      doctorLead="Four validated instruments (PHQ-9, GAD-7, AUDIT, CIWA-Ar), the 4AT delirium screen, the C-SSRS framework without a fabricated risk score, and four safety calculators (antipsychotic equivalence, lithium, clozapine, QT). Every probability is a cohort average under a stated prevalence assumption, not an individual prediction."
      patientLead="This page brings together several questionnaires and safety checks used in mental-health care. The numbers help a clinician see patterns; they do not diagnose you and they cannot predict what will happen to you personally."
      guidance="If you are having thoughts of harming yourself, contact emergency services or a crisis line now. Do not wait for an appointment. In the UK call 999 or 111; in the US call or text 988."
    >
      <SectionCard
        title="Patient context"
        subtitle="Used by the lithium and QT calculators; nothing here is saved or transmitted"
        right={<StatusBadge level="info" doctor={`CrCl ${Number.isFinite(lithium.crCl) ? f1(lithium.crCl) : '—'} mL/min`} patient="Your details are used only for the calculations on this screen" />}
      >
        <Grid cols={4}>
          <NumberField label="Age" unit="years" value={age} min={16} max={100} onChange={setAge} />
          <Choice
            label="Sex"
            options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]}
            value={sex}
            onChange={setSex}
            hint="Used only for Cockcroft-Gault and QT thresholds"
          />
          <NumberField label="Weight" unit="kg" value={weight} min={30} max={200} onChange={setWeight} />
          <NumberField label="Serum creatinine" unit="µmol/L" value={creatinine} min={20} max={600} onChange={setCreatinine} />
        </Grid>
      </SectionCard>

      <Grid cols={2}>
        <SectionCard
          title="PHQ-9 — depression severity"
          subtitle="Nine items, 0–3 each, total 0–27. Wording paraphrased; the instrument is free to use."
          right={<StatusBadge level={phqState.band.tone} doctor={`${phqTotal}/27 · ${phqState.band.label}`} patient={phqState.band.label} />}
        >
          <div className="space-y-1.5">
            {PHQ9_ITEMS.map((item, i) => (
              <ScoreRow
                key={item.key}
                index={i + 1}
                text={item.text}
                value={phqItems[i]}
                onChange={(v) => setPhqAt(i, v)}
                values={RANGE03}
              />
            ))}
          </div>
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] text-slate-400">
            Anchor: {PHQ9_ANCHOR_NOTE}
          </div>
          <Slider label="Baseline total for response and remission" value={phqBaseline} min={0} max={27} onChange={setPhqBaseline} />
          <Grid cols={3}>
            <StatCard label="Total" value={phqTotal} unit="/ 27" tone={phqState.band.tone} doctorNote={phqState.band.label} patientNote="Higher scores mean more symptoms in the last two weeks" />
            <StatCard label="Change from baseline" value={`${phqState.change >= 0 ? '−' : '+'}${f1(Math.abs(phqState.change))}`} unit="%" tone={phqState.change >= 50 ? 'ok' : 'info'} doctorNote={phqState.response ? 'Meets response criterion (at least 50 % fall)' : 'Does not meet the 50 % response criterion'} patientNote={phqState.change >= 50 ? 'A meaningful improvement by the usual definition' : 'Less than the usual threshold for meaningful improvement'} />
            <StatCard label="Remission" value={phqState.remission ? 'Yes' : 'No'} tone={phqState.remission ? 'ok' : 'info'} doctorNote="Remission defined as a total below 5" patientNote={phqState.remission ? 'Symptoms are in the minimal range' : 'Symptoms remain above the minimal range'} />
          </Grid>
          <DataTable
            caption="Post-test probability at a cut-off of 10 or more, under a stated 10 % prevalence assumption"
            columns={[
              { key: 'metric', label: 'Quantity' },
              { key: 'value', label: 'Value', align: 'right' },
            ]}
            rows={[
              { key: 'sens', metric: 'Sensitivity', value: '88 %' },
              { key: 'spec', metric: 'Specificity', value: '88 %' },
              { key: 'prev', metric: 'Assumed prevalence', value: '10 %' },
              { key: 'pp', metric: 'Post-test probability if positive', value: `${f1(phqState.positive * 100)} %` },
              { key: 'np', metric: 'Post-test probability if negative', value: `${f1(phqState.negative * 100)} %` },
            ]}
          />
          <p className="text-[11px] leading-relaxed text-slate-500">
            A positive screen at this cut-off still leaves a substantial chance of a false positive
            when prevalence is 10 %. The PHQ-9 is a severity measure and a screening aid, not a
            diagnosis; item 9 is not a risk assessment.
          </p>
        </SectionCard>

        <SectionCard
          title="GAD-7 — anxiety severity"
          subtitle="Seven items, 0–3 each, total 0–21. Wording paraphrased."
          right={<StatusBadge level={gadState.band.tone} doctor={`${gadTotal}/21 · ${gadState.band.label}`} patient={gadState.band.label} />}
        >
          <div className="space-y-1.5">
            {GAD7_ITEMS.map((item, i) => (
              <ScoreRow
                key={item.key}
                index={i + 1}
                text={item.text}
                value={gadItems[i]}
                onChange={(v) => setGadAt(i, v)}
                values={RANGE03}
              />
            ))}
          </div>
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] text-slate-400">
            Anchor: {PHQ9_ANCHOR_NOTE}
          </div>
          <Bar value={gadTotal / 21} tone={gadState.band.tone} label={`Total ${gadTotal} of 21`} />
          <DataTable
            caption="Post-test probability at a cut-off of 10 or more, under a stated 5 % prevalence assumption"
            columns={[
              { key: 'metric', label: 'Quantity' },
              { key: 'value', label: 'Value', align: 'right' },
            ]}
            rows={[
              { key: 'sens', metric: 'Sensitivity', value: '89 %' },
              { key: 'spec', metric: 'Specificity', value: '82 %' },
              { key: 'prev', metric: 'Assumed prevalence', value: '5 %' },
              { key: 'pp', metric: 'Post-test probability if positive', value: `${f1(gadState.positive * 100)} %` },
              { key: 'np', metric: 'Post-test probability if negative', value: `${f1(gadState.negative * 100)} %` },
            ]}
          />
          <p className="text-[11px] leading-relaxed text-slate-500">
            Anxiety symptoms overlap with depression, thyroid disease, caffeine and stimulant use,
            and several medications. The GAD-7 measures severity; it does not establish a cause.
          </p>
        </SectionCard>
      </Grid>

      <Grid cols={2}>
        <SectionCard
          title="C-SSRS framework — structured formulation, never a score"
          subtitle="Select the highest ideation level and any behaviours. The output is a description, not a risk category."
          right={<StatusBadge level={highestIdeation >= 4 ? 'crit' : highestIdeation >= 2 ? 'warn' : 'info'} doctor={highestIdeation ? `Highest ideation level ${highestIdeation}` : 'No ideation endorsed'} patient="This helps a clinician understand what you have been experiencing" />}
        >
          <div className="space-y-1.5">
            {CSSRS_IDEATION.map((item, i) => (
              <Toggle
                key={item.level}
                label={`${item.level}. ${item.text}`}
                value={cssrsIdeation[i]}
                onChange={(v) => setCssrsIdeation((prev) => prev.map((x, j) => (j === i ? v : x)))}
                hint={item.level === 5 ? 'The highest level; any level 4 or 5 requires same-day clinical review' : undefined}
              />
            ))}
          </div>
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-medium text-slate-200">Behaviour subscale</div>
              <div className="flex gap-1">
                {[
                  { value: 'lifetime', label: 'Lifetime' },
                  { value: 'recent', label: 'Past 3 months' },
                ].map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setBehaviourWindow(o.value)}
                    aria-pressed={behaviourWindow === o.value}
                    className={`rounded-md border px-2 py-1 text-[10px] ${behaviourWindow === o.value ? 'border-cyan-400/70 bg-cyan-400/15 text-cyan-200' : 'border-slate-700/60 bg-slate-900/60 text-slate-400'}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-2 grid gap-1.5">
              {CSSRS_BEHAVIOURS.map((b) => (
                <Toggle
                  key={b.key}
                  label={b.text}
                  value={cssrsBehaviour[b.key]}
                  onChange={(v) => setCssrsBehaviour((prev) => ({ ...prev, [b.key]: v }))}
                  hint={behaviourWindow === 'recent' ? 'Within the past 3 months' : 'At any time in life'}
                />
              ))}
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <Slider label="Frequency" value={cssrsFrequency} min={1} max={5} onChange={setCssrsFrequency} />
            <Slider label="Duration" value={cssrsDuration} min={1} max={5} onChange={setCssrsDuration} />
            <Slider label="Controllability" value={cssrsControllability} min={1} max={5} onChange={setCssrsControllability} />
          </div>
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-100">
            <div className="font-medium text-amber-200">Structured output</div>
            <p className="mt-1">
              Highest ideation level endorsed: {highestIdeation || 'none'}. Intensity modifiers:
              frequency {cssrsFrequency}/5, duration {cssrsDuration}/5, controllability {cssrsControllability}/5.
              Behaviours ({behaviourWindow === 'recent' ? 'past 3 months' : 'lifetime'}): {behaviourKeys.length ? behaviourKeys.join(', ') : 'none endorsed'}.
            </p>
            <p className="mt-2">
              No total, no cut-off and no risk category are produced. The C-SSRS structures an
              interview; it does not predict suicide. NICE CG16/NG225 explicitly advise against
              using risk-prediction tools to decide who receives care. Same-day specialist review
              is warranted for any level 4–5 ideation, recent preparatory acts, or a recent attempt.
            </p>
          </div>
        </SectionCard>

        <SectionCard
          title="4AT — delirium and cognition screen"
          subtitle="Four published items, total 0–12. Free to use; anchors paraphrased."
          right={<StatusBadge level={at4State.band.tone} doctor={`${at4Total}/12 · ${at4State.band.label}`} patient={at4Total >= 4 ? 'A clinician should assess this today' : 'No strong signal from this screen'} />}
        >
          <div className="space-y-3">
            <Choice
              label="Alertness"
              options={[{ value: 0, label: '0 — normal' }, { value: 4, label: '4 — mild sleepiness or reduced alertness' }]}
              value={at4.alertness}
              onChange={(v) => setAt4((prev) => ({ ...prev, alertness: v }))}
            />
            <Choice
              label="AMT4 — age, date of birth, place, current year"
              options={[{ value: 0, label: '0 — no mistakes' }, { value: 1, label: '1 — one mistake' }, { value: 2, label: '2 — two or more, or untestable' }]}
              value={at4.amt4}
              onChange={(v) => setAt4((prev) => ({ ...prev, amt4: v }))}
            />
            <Choice
              label="Attention — months of the year backwards"
              options={[{ value: 0, label: '0 — no mistakes' }, { value: 1, label: '1 — one mistake' }, { value: 2, label: '2 — two or more, or untestable' }]}
              value={at4.attention}
              onChange={(v) => setAt4((prev) => ({ ...prev, attention: v }))}
            />
            <Choice
              label="Acute change or fluctuating course over about 2 weeks"
              options={[{ value: 0, label: '0 — no' }, { value: 4, label: '4 — yes' }]}
              value={at4.acuteChange}
              onChange={(v) => setAt4((prev) => ({ ...prev, acuteChange: v }))}
            />
          </div>
          <Bar value={at4Total / 12} tone={at4State.band.tone} label={`Total ${at4Total} of 12`} />
          <DataTable
            caption="Post-test probability at a cut-off of 4 or more, under a stated 20 % prevalence assumption"
            columns={[
              { key: 'metric', label: 'Quantity' },
              { key: 'value', label: 'Value', align: 'right' },
            ]}
            rows={[
              { key: 'sens', metric: 'Sensitivity', value: '89.7 %' },
              { key: 'spec', metric: 'Specificity', value: '84.1 %' },
              { key: 'prev', metric: 'Assumed prevalence', value: '20 %' },
              { key: 'pp', metric: 'Post-test probability if positive', value: `${f1(at4State.positive * 100)} %` },
              { key: 'np', metric: 'Post-test probability if negative', value: `${f1(at4State.negative * 100)} %` },
            ]}
          />
          <p className="text-[11px] leading-relaxed text-slate-500">
            A score of 0 does not exclude delirium if the patient has a reduced conscious level.
            Delirium is a clinical diagnosis; the 4AT is a screen. The MMSE and MoCA are licensed
            instruments and are deliberately not reproduced here.
          </p>
        </SectionCard>
      </Grid>

      <Grid cols={2}>
        <SectionCard
          title="AUDIT — alcohol use"
          subtitle="WHO instrument, total 0–40. Items 9 and 10 are scored 0, 2 or 4 only."
          right={<StatusBadge level={auditBand(auditTotal).tone} doctor={`${auditTotal}/40 · ${auditBand(auditTotal).label}`} patient={auditBand(auditTotal).label} />}
        >
          <div className="space-y-1.5">
            {AUDIT_ITEMS.map((item, i) => (
              <ScoreRow
                key={item.key}
                index={i + 1}
                text={item.text}
                value={auditItems[i]}
                onChange={(v) => setAuditAt(i, v)}
                values={item.values}
                note={item.note}
              />
            ))}
          </div>
          <Grid cols={2}>
            <StatCard label="AUDIT total" value={auditTotal} unit="/ 40" tone={auditBand(auditTotal).tone} doctorNote={`${auditBand(auditTotal).label}; cut-offs 8, 16 and 20`} patientNote="A higher total means more alcohol-related risk" />
            <StatCard label="AUDIT-C" value={auditC} unit="/ 12" tone={auditC >= (female ? 3 : 4) ? 'warn' : 'ok'} doctorNote={`Positive at ${female ? '3 or more in women' : '4 or more in men'}`} patientNote="A short screen based on the first three questions" />
          </Grid>
          <p className="text-[11px] leading-relaxed text-slate-500">
            A positive AUDIT is not a diagnosis of dependence. It identifies hazardous or harmful
            drinking that warrants a brief intervention and, where dependence is suspected, a
            structured assessment. Sudden withdrawal in a dependent drinker can be dangerous and
            should be managed with a local protocol.
          </p>
        </SectionCard>

        <SectionCard
          title="CIWA-Ar — alcohol withdrawal severity"
          subtitle="Nine items 0–7 plus orientation 0–4, total 0–67. Bands follow Sullivan 1989."
          right={<StatusBadge level={ciwaBand(ciwaTotal).tone} doctor={`${ciwaTotal}/67 · ${ciwaBand(ciwaTotal).label}`} patient={ciwaBand(ciwaTotal).label} />}
        >
          <div className="space-y-1.5">
            {CIWA_ITEMS.map((item, i) => (
              <ScoreRow
                key={item.key}
                index={i + 1}
                text={item.text}
                value={ciwaItems[i]}
                onChange={(v) => setCiwaAt(i, v)}
                values={range(0, item.max)}
              />
            ))}
          </div>
          <Bar value={ciwaTotal / 67} tone={ciwaBand(ciwaTotal).tone} label={`Total ${ciwaTotal} of 67`} />
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] leading-relaxed text-slate-400">
            <span className="font-medium text-slate-200">Symptom-triggered dosing.</span> Saitz 1994
            randomised 101 patients to symptom-triggered chlordiazepoxide or a fixed schedule:
            outcomes were equivalent, total medication was substantially lower, and median treatment
            lasted 9 h rather than 68 h. This page does not compute a dose; the trial did not use a
            weight-based nomogram, and dosing remains a local-protocol decision. Thiamine should be
            given before a glucose load in a patient at risk of Wernicke encephalopathy.
          </div>
        </SectionCard>
      </Grid>

      <Grid cols={2}>
        <SectionCard
          title="Antipsychotic dose equivalence"
          subtitle="Chlorpromazine 100 mg equivalents; Woods 2003 plus later consensus for aripiprazole and clozapine"
          right={<StatusBadge level="info" doctor={`${f1(apEquivalent.cpz)} mg chlorpromazine-equivalent/day`} patient="A way to compare doses across different antipsychotics" />}
        >
          <div className="grid gap-3 md:grid-cols-2">
            <label className="block text-[11px] text-slate-400">
              Agent
              <select
                value={apAgent}
                onChange={(e) => setApAgent(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-600/70 bg-slate-900/70 px-2 py-1.5 text-sm text-slate-100 outline-none focus:border-cyan-400/60"
              >
                {AP_AGENTS.map((a) => (
                  <option key={a.key} value={a.key}>{a.label}</option>
                ))}
              </select>
            </label>
            <NumberField label="Current dose" unit="mg/day" value={apDose} min={0.25} max={2000} step={0.25} onChange={setApDose} />
          </div>
          <DataTable
            caption="Equivalent daily doses at the same chlorpromazine-equivalent exposure"
            columns={[
              { key: 'agent', label: 'Agent' },
              { key: 'cpz', label: 'Reference', align: 'right' },
              { key: 'equivalent', label: 'Equivalent dose', align: 'right' },
              { key: 'note', label: 'Source' },
            ]}
            rows={apEquivalent.rows}
          />
          <p className="text-[11px] leading-relaxed text-slate-500">
            Equivalence tables are approximate and derived from consensus rather than head-to-head
            trials. They are useful for switching and for comparing exposure, not for predicting
            efficacy or adverse effects in an individual. Clozapine is not interchangeable at these
            equivalents without haematological monitoring and specialist involvement.
          </p>
        </SectionCard>

        <SectionCard
          title="QT correction — three formulas, all shown"
          subtitle="Bazett, Fridericia and Hodges computed from hand-entered QT and heart rate"
          right={<StatusBadge level={qtState.level} doctor={`Longest QTc ${f1(qtState.longest)} ms · threshold ${qtState.threshold} ms`} patient="A measure of the heart's electrical recovery time" />}
        >
          <div className="grid gap-3 md:grid-cols-2">
            <NumberField label="Measured QT" unit="ms" value={qt} min={200} max={700} onChange={setQt} />
            <NumberField label="Heart rate" unit="bpm" value={hr} min={30} max={200} onChange={setHr} />
          </div>
          <DataTable
            columns={[
              { key: 'formula', label: 'Formula' },
              { key: 'value', label: 'QTc', align: 'right' },
              { key: 'note', label: 'Behaviour' },
            ]}
            rows={[
              { key: 'b', formula: 'Bazett — QT / √RR', value: `${f0(qtState.bazett)} ms`, note: 'Over-corrects at high rates, under-corrects at low rates' },
              { key: 'f', formula: 'Fridericia — QT / ∛RR', value: `${f0(qtState.fridericia)} ms`, note: 'More stable across rate extremes' },
              { key: 'h', formula: 'Hodges — QT + 1.75 × (HR − 60)', value: `${f0(qtState.hodges)} ms`, note: 'Linear rate correction' },
            ]}
          />
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] leading-relaxed text-slate-400">
            <div className="font-medium text-slate-200">Thresholds and caveats</div>
            <p className="mt-1">
              Prolonged is above 450 ms in men and above 470 ms in women; above 500 ms, or a rise of
              more than 60 ms from baseline, carries torsades risk. Bazett is the formula most QT
              databases use, and the three formulas disagree away from 60 bpm — which is why all
              three are displayed. QT must be measured on a valid tracing; this page does not analyse
              the waveform. Citalopram is capped at 40 mg/day (20 mg if over 60, hepatic impairment,
              CYP2C19 poor metaboliser, cimetidine or a CYP2C19 inhibitor); escitalopram at 20 mg
              (10 mg in the same groups).
            </p>
          </div>
        </SectionCard>
      </Grid>

      <Grid cols={2}>
        <SectionCard
          title="Lithium — therapeutic window and extracorporeal decision"
          subtitle="12-hour post-dose trough after steady state; Cockcroft-Gault for creatinine clearance"
          right={<StatusBadge level={lithium.tone} doctor={`${f1(lithiumLevel)} mmol/L · ${lithium.interpretation}`} patient={lithium.interpretation} />}
        >
          <Grid cols={2}>
            <NumberField label="Lithium level" unit="mmol/L" value={lithiumLevel} min={0} max={10} step={0.1} onChange={setLithiumLevel} />
            <NumberField label="Days on lithium" unit="days" value={daysOnLithium} min={0} max={365} onChange={setDaysOnLithium} />
            <Choice
              label="Treatment phase"
              options={[
                { value: 'acute', label: 'Acute (0.8–1.0)' },
                { value: 'maintenance', label: age >= 65 ? 'Maintenance, elderly (0.4–0.6)' : 'Maintenance (0.6–0.8)' },
              ]}
              value={lithiumPhase === 'acute' ? 'acute' : 'maintenance'}
              onChange={setLithiumPhase}
            />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] text-slate-400">
              <div>Cockcroft-Gault: {Number.isFinite(lithium.crCl) ? `${f1(lithium.crCl)} mL/min` : '—'}</div>
              <div className="mt-1 text-slate-500">Target for {lithium.target.label}: {f2(lithium.target.lo)}–{f2(lithium.target.hi)} mmol/L</div>
            </div>
          </Grid>
          <div className="grid gap-1.5 md:grid-cols-2">
            <Toggle label="Thiazide diuretic" value={liInteractions.thiazide} onChange={() => toggleLiInteraction('thiazide')} hint="Raises lithium by roughly 25–40 %" />
            <Toggle label="ACE inhibitor or ARB" value={liInteractions.aceArb} onChange={() => toggleLiInteraction('aceArb')} hint="Directionally raises lithium; magnitude not quantified here" />
            <Toggle label="NSAID" value={liInteractions.nsaid} onChange={() => toggleLiInteraction('nsaid')} hint="Raises lithium; avoid where possible" />
            <Toggle label="Metronidazole" value={liInteractions.metronidazole} onChange={() => toggleLiInteraction('metronidazole')} hint="Raises lithium; choose another antibiotic if feasible" />
            <Toggle label="Low-sodium diet" value={liInteractions.lowSodium} onChange={() => toggleLiInteraction('lowSodium')} hint="Sodium restriction reduces lithium clearance" />
            <Toggle label="Caffeine intake reduced" value={liInteractions.caffeine} onChange={() => toggleLiInteraction('caffeine')} hint="Caffeine withdrawal has been associated with raised levels" />
          </div>
          <div className="grid gap-1.5 md:grid-cols-2">
            <Toggle label="Impaired kidney function" value={liKidney} onChange={setLiKidney} hint="Used in the EXTRIP rule, not inferred from the CrCl alone" />
            <Toggle label="Decreased consciousness or seizures" value={liDecreasedConsciousness} onChange={setLiDecreasedConsciousness} hint="Recommendation at any lithium level" />
            <Toggle label="Life-threatening dysrhythmia" value={liDysrhythmia} onChange={setLiDysrhythmia} hint="Recommendation at any lithium level" />
            <Toggle label="Level rising despite fluids" value={liRisingDespiteFluids} onChange={setLiRisingDespiteFluids} hint="Suggestion rather than a recommendation" />
          </div>
          <div className={`rounded-lg border p-3 text-[11px] leading-relaxed ${lithium.recommendations.length > 0 || liRisingDespiteFluids ? 'border-rose-500/40 bg-rose-500/10 text-rose-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>
            <div className="font-medium">{lithium.recommendation}</div>
            {lithium.recommendations.length > 0 ? (
              <ul className="mt-1 list-disc pl-4">
                {lithium.recommendations.map((r) => <li key={r}>{r}</li>)}
              </ul>
            ) : null}
            <p className="mt-2">
              EXTRIP evidence is low quality (grades 1D/2D). Post-dialysis rebound from tissue
              redistribution requires serial levels. The 12-hour trough is essential; a level drawn
              earlier over-reads. Teratogenicity: the Ebstein association is real but the absolute
              risk is small — about 2.4 % versus 1.2 % in the largest US Medicaid pregnancy cohort
              (Patorno 2017). SILENT cerebellar syndrome follows severe toxicity.
            </p>
          </div>
        </SectionCard>

        <SectionCard
          title="Clozapine — haematology, myocarditis and seizure risk"
          subtitle="UK/CPMS and US REMS schedules shown side by side; the two genuinely disagree"
          right={<StatusBadge level={clozapine.action.tone} doctor={`ANC ${f2(anc)} ×10⁹/L · ${clozapine.action.uk}`} patient={clozapine.action.tone === 'crit' ? 'Contact the clozapine team today' : 'Monitoring is up to date'} />}
        >
          <Grid cols={2}>
            <NumberField label="Weeks on clozapine" unit="weeks" value={weeksOnClozapine} min={0} max={520} onChange={setWeeksOnClozapine} />
            <NumberField label="Absolute neutrophil count" unit="×10⁹/L" value={anc} min={0} max={10} step={0.1} onChange={setAnc} />
            <NumberField label="Clozapine dose" unit="mg/day" value={clozapineDose} min={12.5} max={900} step={12.5} onChange={setClozapineDose} />
            <NumberField label="Troponin" unit="× upper limit of normal" value={troponinX} min={0} max={20} step={0.1} onChange={setTroponinX} />
            <NumberField label="CRP" unit="mg/L" value={crp} min={0} max={300} onChange={setCrp} />
            <div className="flex items-end">
              <Toggle label="Benign ethnic neutropenia" value={ben} onChange={setBen} hint="Uses lower accepted ANC ranges" />
            </div>
          </Grid>
          <DataTable
            caption="Monitoring schedule"
            columns={[
              { key: 'system', label: 'System' },
              { key: 'schedule', label: 'Current schedule' },
            ]}
            rows={[
              { key: 'uk', system: 'UK/CPMS', schedule: clozapine.ukSchedule },
              { key: 'us', system: 'US REMS', schedule: clozapine.usSchedule },
            ]}
          />
          <DataTable
            caption="Action at this ANC — the two systems compared"
            columns={[
              { key: 'system', label: 'System' },
              { key: 'action', label: 'Action' },
            ]}
            rows={[
              { key: 'uk', system: 'UK/CPMS', action: clozapine.action.uk },
              { key: 'us', system: 'US REMS', action: clozapine.action.us },
            ]}
          />
          <div className={`rounded-lg border p-3 text-[11px] leading-relaxed ${clozapine.myocarditis ? 'border-rose-500/40 bg-rose-500/10 text-rose-100' : 'border-slate-700/60 bg-slate-900/50 text-slate-400'}`}>
            <div className="font-medium">
              {clozapine.myocarditis
                ? 'Myocarditis red flag: urgent assessment and usually stop clozapine'
                : 'Myocarditis screen: no red flag on these inputs'}
            </div>
            <p className="mt-1">
              Risk is concentrated in the first 4 weeks. Troponin above twice the upper limit of
              normal, or CRP above 100 mg/L with a troponin rise, requires urgent assessment. Weekly
              troponin and CRP are used in that window in many protocols. Seizure risk at this dose:
              about {clozapine.seizureRisk} % (Devinsky 1991). Gastrointestinal hypomotility is an
              under-recognised cause of death — prescribe prophylactic laxatives and never dismiss
              constipation. Smoking induces CYP1A2; stopping smoking can raise levels by roughly
              50–70 % within days and requires dose review.
            </p>
          </div>
        </SectionCard>
      </Grid>

      <SectionCard
        title="Serotonin toxicity — Hunter criteria"
        subtitle="The real five-combination decision rule; a clinical diagnosis, not a laboratory test"
        right={<StatusBadge level={serotoninPositive ? 'crit' : 'ok'} doctor={serotoninPositive ? 'Hunter criteria positive' : 'Hunter criteria negative'} patient={serotoninPositive ? 'Seek urgent medical advice' : 'No signal from this checklist'} />}
      >
        <div className="grid gap-1.5 md:grid-cols-3">
          <Toggle label="Spontaneous clonus" value={serotonin.spontaneousClonus} onChange={() => toggleSerotonin('spontaneousClonus')} />
          <Toggle label="Inducible clonus" value={serotonin.inducibleClonus} onChange={() => toggleSerotonin('inducibleClonus')} />
          <Toggle label="Ocular clonus" value={serotonin.ocularClonus} onChange={() => toggleSerotonin('ocularClonus')} />
          <Toggle label="Agitation" value={serotonin.agitation} onChange={() => toggleSerotonin('agitation')} />
          <Toggle label="Diaphoresis" value={serotonin.diaphoresis} onChange={() => toggleSerotonin('diaphoresis')} />
          <Toggle label="Tremor" value={serotonin.tremor} onChange={() => toggleSerotonin('tremor')} />
          <Toggle label="Hyperreflexia" value={serotonin.hyperreflexia} onChange={() => toggleSerotonin('hyperreflexia')} />
          <Toggle label="Hypertonia" value={serotonin.hypertonia} onChange={() => toggleSerotonin('hypertonia')} />
          <Toggle label="Temperature above 38 °C" value={serotonin.fever38} onChange={() => toggleSerotonin('fever38')} />
        </div>
        <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] leading-relaxed text-slate-400">
          <div className="font-medium text-slate-200">Decision rule</div>
          <p className="mt-1">
            Positive if any one of: spontaneous clonus; inducible clonus with agitation or
            diaphoresis; ocular clonus with agitation or diaphoresis; tremor with hyperreflexia; or
            hypertonia with temperature above 38 °C plus ocular or inducible clonus. In the
            derivation cohort (Dunkley 2003, n = 2222) sensitivity was about 84 % and specificity
            about 97 % against toxicologist adjudication. The rule does not grade severity and does
            not replace examination by a clinician. Stop the offending serotonergic agents and seek
            urgent advice if positive.
          </p>
        </div>
      </SectionCard>

      <SectionCard
        title="What this page does not do"
        subtitle="The honesty layer"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] leading-relaxed text-slate-400">
            <div className="font-medium text-slate-200">No diagnosis and no individual prediction</div>
            <p className="mt-1">
              PHQ-9, GAD-7, AUDIT, CIWA-Ar and 4AT are severity or screening instruments. They do not
              establish a diagnosis, and the post-test probabilities shown are cohort averages under
              a stated prevalence assumption. The C-SSRS output is a structured formulation, not a
              risk score; Belsher 2019 and Quinlivan 2016 show why a number would be false comfort.
            </p>
          </div>
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3 text-[11px] leading-relaxed text-slate-400">
            <div className="font-medium text-slate-200">No doses, no taper, no monitoring substitute</div>
            <p className="mt-1">
              Antipsychotic equivalents are approximate. Lithium and clozapine actions are decision
              support, not orders; local protocols and specialist teams govern monitoring. No
              benzodiazepine taper, no Child-Pugh/MELD, no thyroid or adrenal workup, and no ECG
              waveform analysis are implemented here. QT is hand-entered.
            </p>
          </div>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-500">
          Licensed instruments (MMSE, MoCA) are deliberately not reproduced. Item wordings are
          paraphrased; PHQ-9, GAD-7, AUDIT, CIWA-Ar, C-SSRS, 4AT and the Hunter criteria remain the
          property of their authors and are used here only as described. Nothing on this page is
          validated on this platform's data.
        </p>
      </SectionCard>
    </PageShell>
  );
}
