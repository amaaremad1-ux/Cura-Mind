import { useEffect, useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, StatusBadge, Bar, DataTable } from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';

/**
 * Tele-ICU Alert Hub — deterministic critical-care scoring over fixed
 * minute-by-minute demonstration timelines.
 *
 * Implemented from the published instruments, not approximations:
 *   • NEWS2 (RCP 2017) with the exact per-parameter bands and the AVPU/C rule,
 *     plus the escalation-response thresholds (0, 1–4, 5–6, ≥7).
 *   • qSOFA (Seymour 2016) — RR ≥ 22, SBP ≤ 100, altered mentation.
 *   • SOFA (Vincent 1996) all six organ systems, including the vasopressor
 *     dose bands and the urine-output override for the renal component.
 *   • Sepsis-3 (Singer 2016): suspected infection + SOFA rise ≥ 2 = sepsis;
 *     vasopressors for MAP ≥ 65 plus lactate > 2 mmol/L despite fluids =
 *     septic shock.
 *   • MAP = (SBP + 2·DBP)/3; shock index = HR/SBP; ARDSNet predicted body
 *     weight, driving pressure = plateau − PEEP (Amato 2015), static compliance,
 *     Berlin ARDS severity, and the elastic component of Gattinoni mechanical
 *     power MP = 0.098 × RR × VT × (PEEP + ΔP/2).
 *   • KDIGO AKI staging from creatinine and urine output.
 *   • Lactate clearance ≥ 10 % per 2 h (Jansen 2010).
 *
 * NEWS2 is validated for detecting ward-level deterioration. It is NOT
 * appropriate for intubated, ventilated ICU patients — the page says so rather
 * than silently reporting a meaningless number.
 */

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const UMOL_PER_MGDL_CR = 88.4;
const UMOL_PER_MGDL_BILI = 17.1;

/* --------------------------------------------------------------- NEWS2 */

function news2(f) {
  const rr = f.rr <= 8 ? 3 : f.rr <= 11 ? 1 : f.rr <= 20 ? 0 : f.rr <= 24 ? 2 : 3;
  const spo2 = f.spo2 <= 91 ? 3 : f.spo2 <= 93 ? 2 : f.spo2 <= 95 ? 1 : 0;
  const o2 = f.o2 ? 2 : 0;
  const sbp = f.sbp <= 90 ? 3 : f.sbp <= 100 ? 2 : f.sbp <= 110 ? 1 : f.sbp <= 219 ? 0 : 3;
  const hr = f.hr <= 40 ? 3 : f.hr <= 50 ? 1 : f.hr <= 90 ? 0 : f.hr <= 110 ? 1 : f.hr <= 130 ? 2 : 3;
  const temp = f.temp <= 35 ? 3 : f.temp <= 36 ? 1 : f.temp <= 38 ? 0 : f.temp <= 39 ? 1 : 2;
  const avpu = f.avpu === 'A' ? 0 : 3;
  const total = rr + spo2 + o2 + sbp + hr + temp + avpu;
  const anyThree = [rr, spo2, sbp, hr, temp, avpu].some((v) => v === 3);
  const band = total === 0
    ? { label: 'Very low risk', action: 'Minimum 12-hourly observations', tone: 'ok' }
    : total <= 4
      ? { label: anyThree ? 'Low risk — one parameter at 3' : 'Low risk', action: anyThree ? 'Ward doctor review, minimum 4-hourly observations' : 'Minimum 4–6 hourly observations', tone: anyThree ? 'warn' : 'ok' }
      : total <= 6
        ? { label: 'Clinical emergency — medium risk', action: 'Urgent/emergency assessment by a ward team with critical-care competencies; minimum hourly monitoring', tone: 'warn' }
        : { label: 'High risk', action: 'EMERGENCY medical emergency team / ICU outreach response, continuous monitoring', tone: 'crit' };
  return {
    total, band, anyThree,
    components: [
      { name: 'Respiratory rate', value: `${f.rr}/min`, score: rr },
      { name: 'SpO₂ (scale 1)', value: `${f.spo2}%`, score: spo2 },
      { name: 'Supplemental O₂', value: f.o2 ? f.o2 : 'none', score: o2 },
      { name: 'Systolic BP', value: `${f.sbp} mmHg`, score: sbp },
      { name: 'Heart rate', value: `${f.hr}/min`, score: hr },
      { name: 'Temperature', value: `${f1(f.temp)} °C`, score: temp },
      { name: 'AVPU', value: f.avpu, score: avpu },
    ],
  };
}

const qsofa = (f, gcs) => [
  { name: 'Respiratory rate ≥ 22/min', met: f.rr >= 22 },
  { name: 'Systolic BP ≤ 100 mmHg', met: f.sbp <= 100 },
  { name: 'Altered mentation (GCS < 15)', met: gcs < 15 },
].filter((c) => c.met).length;

/* --------------------------------------------------------------- SOFA */

function sofa(f) {
  const map = (f.sbp + 2 * f.dbp) / 3;
  const pf = f.fio2 > 0 ? f.pao2 / f.fio2 : null;
  const resp = pf === null ? 0 : pf >= 400 ? 0 : pf >= 300 ? 1 : pf >= 200 ? 2 : pf >= 100 && f.vent ? 3 : f.vent ? 4 : 2;
  const coag = f.plt >= 150 ? 0 : f.plt >= 100 ? 1 : f.plt >= 50 ? 2 : f.plt >= 20 ? 3 : 4;
  const biliMgdl = f.bili / UMOL_PER_MGDL_BILI;
  const liver = biliMgdl < 1.2 ? 0 : biliMgdl < 2 ? 1 : biliMgdl < 6 ? 2 : biliMgdl < 12 ? 3 : 4;
  const creatMgdl = f.creat / UMOL_PER_MGDL_CR;
  const uo24 = f.uo * 24;
  const renalCr = creatMgdl < 1.2 ? 0 : creatMgdl < 2 ? 1 : creatMgdl < 3.5 ? 2 : creatMgdl < 5 ? 3 : 4;
  const renalUo = uo24 < 200 ? 4 : uo24 < 500 ? 3 : 0;
  const renal = Math.max(renalCr, renalUo);
  const v = f.vaso;
  let cardio = map < 70 ? 1 : 0;
  if (map >= 70) cardio = 0;
  if (v) {
    if (v.agent === 'dobutamine') cardio = Math.max(cardio, 2);
    else if (v.agent === 'dopamine') cardio = v.dose <= 5 ? 2 : v.dose <= 15 ? 3 : 4;
    else if (v.dose <= 0.1) cardio = Math.max(cardio, 3);
    else cardio = Math.max(cardio, 4);
  }
  if (!v && map < 70) cardio = 1;
  const gcs = f.gcsE + f.gcsV + f.gcsM;
  const cns = gcs === 15 ? 0 : gcs >= 13 ? 1 : gcs >= 10 ? 2 : gcs >= 6 ? 3 : 4;
  const parts = [
    { name: 'Respiration', value: pf === null ? '—' : `P/F ${f1(pf)}`, score: resp },
    { name: 'Coagulation', value: `${f.plt} ×10⁹/L`, score: coag },
    { name: 'Liver', value: `${f.bili} µmol/L (${f2(biliMgdl)} mg/dL)`, score: liver },
    { name: 'Cardiovascular', value: v ? `${v.agent} ${v.dose} µg/kg/min` : `MAP ${f1(map)} mmHg`, score: cardio },
    { name: 'CNS', value: `GCS ${gcs} (E${f.gcsE}V${f.gcsV}M${f.gcsM})`, score: cns },
    { name: 'Renal', value: `${f.creat} µmol/L, UO ${f.uo} mL/h`, score: renal },
  ];
  return { total: parts.reduce((a, p) => a + p.score, 0), parts, map, pf, gcs };
}

/* ---------------------------------------------------------- ventilator */

const pbw = (heightCm, sex) => (sex === 'F' ? 45.5 : 50) + 0.91 * (heightCm - 152.4);

function ventMetrics(f, pbwKg) {
  const dp = f.plateau - f.peep;
  const compliance = dp > 0 ? f.vt / dp : 0;
  const mp = 0.098 * f.rrVent * (f.vt / 1000) * (f.peep + dp / 2);
  const vtPerKg = f.vt / pbwKg;
  const pf = f.fio2 > 0 ? f.pao2 / f.fio2 : null;
  const ards = pf === null || f.peep < 5
    ? 'Not classifiable (requires PEEP ≥ 5 cmH₂O)'
    : pf > 300 ? 'No ARDS' : pf > 200 ? 'Mild ARDS (Berlin)' : pf > 100 ? 'Moderate ARDS (Berlin)' : 'Severe ARDS (Berlin)';
  return { dp, compliance, mp, vtPerKg, pf, ards };
}

const ARDSNET_LOWER = [
  { fio2: 0.3, peep: 5 }, { fio2: 0.4, peep: 5 }, { fio2: 0.5, peep: 8 }, { fio2: 0.6, peep: 10 },
  { fio2: 0.7, peep: 10 }, { fio2: 0.8, peep: 10 }, { fio2: 0.9, peep: 12 }, { fio2: 1.0, peep: 14 },
];
const ARDSNET_HIGHER = [
  { fio2: 0.3, peep: 12 }, { fio2: 0.4, peep: 14 }, { fio2: 0.5, peep: 16 }, { fio2: 0.6, peep: 18 },
  { fio2: 0.7, peep: 20 }, { fio2: 0.8, peep: 22 }, { fio2: 0.9, peep: 22 }, { fio2: 1.0, peep: 24 },
];
const nearestTableEntry = (table, fio2) => table.reduce((a, r) => (Math.abs(r.fio2 - fio2) < Math.abs(a.fio2 - fio2) ? r : a), table[0]);

const kdigo = (f, baselineCreat, weightKg) => {
  const cr = f.creat / UMOL_PER_MGDL_CR;
  const base = baselineCreat / UMOL_PER_MGDL_CR;
  const ratio = base > 0 ? cr / base : 1;
  const uoPerKgH = weightKg > 0 ? f.uo / weightKg : 0;
  if (ratio >= 3 || cr >= 4 || uoPerKgH < 0.3) return { stage: 3, label: 'KDIGO stage 3', why: ratio >= 3 ? `SCr ${f2(ratio)}× baseline` : cr >= 4 ? `SCr ${f2(cr)} mg/dL ≥ 4.0` : `UO ${f2(uoPerKgH)} mL/kg/h < 0.3` };
  if (ratio >= 2) return { stage: 2, label: 'KDIGO stage 2', why: `SCr ${f2(ratio)}× baseline` };
  if (ratio >= 1.5 || uoPerKgH < 0.5) return { stage: 1, label: 'KDIGO stage 1', why: ratio >= 1.5 ? `SCr ${f2(ratio)}× baseline` : `UO ${f2(uoPerKgH)} mL/kg/h < 0.5 for ≥ 6 h` };
  return { stage: 0, label: 'No AKI', why: `SCr ${f2(ratio)}× baseline, UO ${f2(uoPerKgH)} mL/kg/h` };
};

/* ------------------------------------------------------------- patients */

const PATIENTS = [
  {
    key: 'bed4', bed: 'Bed 4', label: '68 M — community-acquired pneumonia progressing to septic shock',
    heightCm: 175, weightKg: 82, sex: 'M', baselineCreat: 92, baselineSofa: 0, infection: true,
    context: 'Admitted with a right lower-lobe consolidation, 4 days of fever and new confusion. Blood cultures drawn and piperacillin-tazobactam given within 40 minutes of triage.',
    frames: [
      { t: '00:00', hr: 128, sbp: 84, dbp: 48, rr: 32, spo2: 88, temp: 39.4, avpu: 'C', o2: '15 L NRB', vent: false, gcsE: 3, gcsV: 4, gcsM: 5, fio2: 0.8, peep: 0, plateau: 0, vt: 0, rrVent: 0, pao2: 62, lactate: 5.8, plt: 96, bili: 28, creat: 168, uo: 18, vaso: null, note: 'Triage. Hypotensive, hypoxaemic, newly confused. 30 mL/kg crystalloid started.' },
      { t: '01:00', hr: 124, sbp: 88, dbp: 50, rr: 30, spo2: 91, temp: 39.1, avpu: 'C', o2: '15 L NRB', vent: false, gcsE: 3, gcsV: 4, gcsM: 5, fio2: 0.8, peep: 0, plateau: 0, vt: 0, rrVent: 0, pao2: 64, lactate: 6.4, plt: 92, bili: 30, creat: 182, uo: 22, vaso: null, note: '2.5 L crystalloid given. Lactate rising despite fluids — vasopressor and intubation decision.' },
      { t: '02:00', hr: 118, sbp: 96, dbp: 54, rr: 26, spo2: 94, temp: 38.8, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 1, gcsM: 5, fio2: 0.8, peep: 8, plateau: 30, vt: 490, rrVent: 26, pao2: 68, lactate: 5.9, plt: 88, bili: 32, creat: 190, uo: 25, vaso: { agent: 'noradrenaline', dose: 0.05 }, note: 'Intubated for hypoxaemic respiratory failure and airway protection. Noradrenaline started.' },
      { t: '03:00', hr: 112, sbp: 104, dbp: 58, rr: 24, spo2: 95, temp: 38.4, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 1, gcsM: 5, fio2: 0.7, peep: 10, plateau: 29, vt: 490, rrVent: 24, pao2: 78, lactate: 4.8, plt: 85, bili: 34, creat: 196, uo: 30, vaso: { agent: 'noradrenaline', dose: 0.1 }, note: 'Lactate clearance 25 % over 2 h — meets the ≥10 %/2 h resuscitation target.' },
      { t: '04:00', hr: 106, sbp: 108, dbp: 60, rr: 22, spo2: 96, temp: 38.0, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 1, gcsM: 5, fio2: 0.6, peep: 10, plateau: 27, vt: 490, rrVent: 22, pao2: 88, lactate: 3.9, plt: 82, bili: 36, creat: 201, uo: 34, vaso: { agent: 'noradrenaline', dose: 0.12 }, note: 'Gram-positive cocci in clusters reported from the aerobic bottle.' },
      { t: '06:00', hr: 100, sbp: 112, dbp: 62, rr: 20, spo2: 97, temp: 37.6, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 2, gcsM: 5, fio2: 0.5, peep: 10, plateau: 26, vt: 490, rrVent: 20, pao2: 96, lactate: 3.1, plt: 80, bili: 38, creat: 198, uo: 40, vaso: { agent: 'noradrenaline', dose: 0.08 }, note: 'Vasopressor requirement falling. Sedation lightened for a neurological check.' },
      { t: '08:00', hr: 96, sbp: 116, dbp: 64, rr: 18, spo2: 98, temp: 37.4, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 2, gcsM: 6, fio2: 0.45, peep: 8, plateau: 24, vt: 490, rrVent: 18, pao2: 104, lactate: 2.5, plt: 84, bili: 37, creat: 184, uo: 46, vaso: { agent: 'noradrenaline', dose: 0.05 }, note: 'Creatinine turning down; urine output above 0.5 mL/kg/h for the first time.' },
      { t: '10:00', hr: 92, sbp: 120, dbp: 66, rr: 16, spo2: 98, temp: 37.1, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 4, gcsV: 2, gcsM: 6, fio2: 0.4, peep: 8, plateau: 23, vt: 490, rrVent: 16, pao2: 112, lactate: 2.0, plt: 90, bili: 35, creat: 168, uo: 52, vaso: null, note: 'Noradrenaline discontinued — MAP maintained above 65 mmHg off support.' },
      { t: '12:00', hr: 88, sbp: 124, dbp: 68, rr: 15, spo2: 99, temp: 36.9, avpu: 'A', o2: 'ventilator', vent: true, gcsE: 4, gcsV: 1, gcsM: 6, fio2: 0.4, peep: 8, plateau: 22, vt: 490, rrVent: 14, pao2: 120, lactate: 1.6, plt: 96, bili: 33, creat: 152, uo: 58, vaso: null, note: 'Awake, following commands. Spontaneous breathing trial passed.' },
      { t: '14:00', hr: 86, sbp: 126, dbp: 70, rr: 18, spo2: 97, temp: 36.8, avpu: 'A', o2: '4 L NP', vent: false, gcsE: 4, gcsV: 5, gcsM: 6, fio2: 0.36, peep: 0, plateau: 0, vt: 0, rrVent: 0, pao2: 92, lactate: 1.2, plt: 104, bili: 30, creat: 138, uo: 62, vaso: null, note: 'Extubated to nasal prongs. SOFA falling across every organ system.' },
    ],
  },
  {
    key: 'bed11', bed: 'Bed 11', label: '41 M — polytrauma with severe ARDS on protective ventilation',
    heightCm: 180, weightKg: 88, sex: 'M', baselineCreat: 78, baselineSofa: 0, infection: false,
    context: 'Bilateral pulmonary contusions and a flail segment after a motorcycle collision at speed. Day 2 of mechanical ventilation with refractory hypoxaemia.',
    frames: [
      { t: '06:00', hr: 104, sbp: 118, dbp: 62, rr: 24, spo2: 91, temp: 37.8, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 1, gcsM: 5, fio2: 0.9, peep: 16, plateau: 32, vt: 620, rrVent: 26, pao2: 70, lactate: 2.4, plt: 74, bili: 24, creat: 108, uo: 55, vaso: { agent: 'noradrenaline', dose: 0.04 }, note: 'Delivered tidal volume is 8.3 mL/kg PBW with a driving pressure of 16 cmH₂O — both outside the lung-protective range.' },
      { t: '08:00', hr: 102, sbp: 120, dbp: 64, rr: 24, spo2: 92, temp: 37.9, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 1, gcsM: 5, fio2: 0.9, peep: 16, plateau: 30, vt: 450, rrVent: 28, pao2: 74, lactate: 2.2, plt: 70, bili: 25, creat: 112, uo: 52, vaso: { agent: 'noradrenaline', dose: 0.04 }, note: 'Tidal volume reduced to 6 mL/kg PBW, respiratory rate increased to compensate minute ventilation.' },
      { t: '10:00', hr: 98, sbp: 122, dbp: 66, rr: 22, spo2: 93, temp: 37.8, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 1, gcsM: 5, fio2: 0.8, peep: 18, plateau: 28, vt: 450, rrVent: 26, pao2: 82, lactate: 1.9, plt: 68, bili: 26, creat: 110, uo: 58, vaso: { agent: 'noradrenaline', dose: 0.03 }, note: 'PEEP titrated up the ARDSNet higher-PEEP table; driving pressure now 10 cmH₂O.' },
      { t: '12:00', hr: 94, sbp: 124, dbp: 68, rr: 20, spo2: 95, temp: 37.7, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 1, gcsM: 5, fio2: 0.7, peep: 18, plateau: 27, vt: 450, rrVent: 24, pao2: 96, lactate: 1.7, plt: 72, bili: 25, creat: 104, uo: 64, vaso: { agent: 'noradrenaline', dose: 0.02 }, note: 'P/F ratio still 137 — moderate ARDS. Prone positioning considered.' },
      { t: '13:00', hr: 96, sbp: 116, dbp: 62, rr: 20, spo2: 97, temp: 37.6, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 1, gcsM: 5, fio2: 0.6, peep: 18, plateau: 26, vt: 450, rrVent: 22, pao2: 118, lactate: 1.5, plt: 75, bili: 24, creat: 100, uo: 68, vaso: null, note: 'First prone positioning cycle started (16 h target, PROSEVA protocol).' },
      { t: '15:00', hr: 90, sbp: 120, dbp: 66, rr: 18, spo2: 98, temp: 37.5, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 1, gcsM: 5, fio2: 0.5, peep: 16, plateau: 25, vt: 450, rrVent: 20, pao2: 132, lactate: 1.3, plt: 78, bili: 23, creat: 96, uo: 72, vaso: null, note: 'P/F ratio 264 after two hours prone — a clear response; noradrenaline stopped.' },
      { t: '18:00', hr: 86, sbp: 124, dbp: 68, rr: 16, spo2: 98, temp: 37.3, avpu: 'V', o2: 'ventilator', vent: true, gcsE: 3, gcsV: 1, gcsM: 6, fio2: 0.45, peep: 14, plateau: 24, vt: 450, rrVent: 18, pao2: 140, lactate: 1.1, plt: 84, bili: 22, creat: 92, uo: 78, vaso: null, note: 'Sedation weaning paused for ICP and ventilator synchrony; cisatracurium infusion running.' },
    ],
  },
  {
    key: 'bed6', bed: 'Bed 6 (surgical ward)', label: '79 F — day 2 after open right hemicolectomy, deteriorating',
    heightCm: 158, weightKg: 64, sex: 'F', baselineCreat: 84, baselineSofa: 0, infection: true,
    context: 'Ward patient monitored by the tele-ICU service. This timeline demonstrates the NEWS2 escalation pathway that a remote hub exists to catch before it becomes an ICU admission.',
    frames: [
      { t: '06:00', hr: 88, sbp: 128, dbp: 72, rr: 16, spo2: 96, temp: 37.2, avpu: 'A', o2: null, vent: false, gcsE: 4, gcsV: 5, gcsM: 6, fio2: 0.21, peep: 0, plateau: 0, vt: 0, rrVent: 0, pao2: 88, lactate: 1.1, plt: 240, bili: 12, creat: 88, uo: 45, vaso: null, note: 'Routine post-operative observations. NEWS2 = 0.' },
      { t: '12:00', hr: 96, sbp: 118, dbp: 66, rr: 20, spo2: 95, temp: 37.6, avpu: 'A', o2: null, vent: false, gcsE: 4, gcsV: 5, gcsM: 6, fio2: 0.21, peep: 0, plateau: 0, vt: 0, rrVent: 0, pao2: 84, lactate: 1.4, plt: 232, bili: 13, creat: 96, uo: 38, vaso: null, note: 'SpO₂ slipped to 95 %; pain score 6/10, splinting on the wound.' },
      { t: '18:00', hr: 108, sbp: 104, dbp: 58, rr: 24, spo2: 93, temp: 38.2, avpu: 'A', o2: '2 L NP', vent: false, gcsE: 4, gcsV: 5, gcsM: 6, fio2: 0.28, peep: 0, plateau: 0, vt: 0, rrVent: 0, pao2: 78, lactate: 2.1, plt: 214, bili: 15, creat: 112, uo: 28, vaso: null, note: 'Oxygen started. Wound review requested; abdomen tender around the incision.' },
      { t: '21:00', hr: 118, sbp: 94, dbp: 52, rr: 27, spo2: 91, temp: 38.6, avpu: 'C', o2: '4 L NP', vent: false, gcsE: 4, gcsV: 4, gcsM: 6, fio2: 0.36, peep: 0, plateau: 0, vt: 0, rrVent: 0, pao2: 70, lactate: 3.2, plt: 196, bili: 17, creat: 134, uo: 22, vaso: null, note: 'New confusion, hypotension, tachypnoea — NEWS2 has crossed into the emergency-response band.' },
      { t: '22:00', hr: 124, sbp: 86, dbp: 48, rr: 30, spo2: 90, temp: 38.4, avpu: 'C', o2: '15 L NRB', vent: false, gcsE: 3, gcsV: 4, gcsM: 6, fio2: 0.6, peep: 0, plateau: 0, vt: 0, rrVent: 0, pao2: 66, lactate: 4.1, plt: 180, bili: 18, creat: 148, uo: 16, vaso: null, note: 'Medical emergency team activated. CT abdomen ordered for suspected anastomotic leak.' },
      { t: '23:30', hr: 116, sbp: 98, dbp: 56, rr: 26, spo2: 94, temp: 38.1, avpu: 'C', o2: '15 L NRB', vent: false, gcsE: 4, gcsV: 4, gcsM: 6, fio2: 0.6, peep: 0, plateau: 0, vt: 0, rrVent: 0, pao2: 74, lactate: 3.6, plt: 172, bili: 19, creat: 152, uo: 24, vaso: { agent: 'noradrenaline', dose: 0.06 }, note: '2 L crystalloid and noradrenaline via a peripheral line; returned to theatre for source control at 00:40.' },
    ],
  },
];

/* ---------------------------------------------------------- alert engine */

function alertsFor(f, derived, patient) {
  const out = [];
  const { news, q, s, v, ak } = derived;
  if (!f.vent && news.total >= 7) out.push({ sev: 'crit', code: 'NEWS2-HIGH', text: `NEWS2 ${news.total} — emergency medical-team response required`, action: 'Activate the medical emergency team; continuous monitoring; escalate to the critical-care outreach.' });
  else if (!f.vent && news.total >= 5) out.push({ sev: 'warn', code: 'NEWS2-MED', text: `NEWS2 ${news.total} — clinical emergency, urgent bedside assessment`, action: 'Ward team with critical-care competencies to assess now; minimum hourly observations.' });
  else if (!f.vent && news.total >= 1) out.push({ sev: 'info', code: 'NEWS2-LOW', text: `NEWS2 ${news.total} — low-risk band${news.anyThree ? ' with a parameter scoring 3' : ''}`, action: news.anyThree ? 'Ward doctor review; minimum 4-hourly observations.' : 'Minimum 4–6 hourly observations.' });
  if (f.vent) out.push({ sev: 'info', code: 'NEWS2-NA', text: 'NEWS2 not applicable — patient is intubated and ventilated', action: 'NEWS2 is validated for ward deterioration detection. Use SOFA and ventilator metrics instead; do not report a NEWS2 score for a ventilated patient.' });
  if (q >= 2) out.push({ sev: 'warn', code: 'QSOFA', text: `qSOFA ${q}/2 — increased in-hospital mortality risk`, action: 'Treat as a sepsis screen: full SOFA, lactate, cultures and a review of antibiotic timing.' });
  if (patient.infection && s.total - patient.baselineSofa >= 2) out.push({ sev: 'crit', code: 'SEPSIS-3', text: `Sepsis-3 met — SOFA ${s.total} (rise of ${s.total - patient.baselineSofa} from baseline) with suspected infection`, action: 'Hour-1 bundle: cultures, broad-spectrum antibiotics, 30 mL/kg crystalloid for hypotension or lactate ≥ 4 mmol/L, vasopressors to MAP ≥ 65.' });
  if (patient.infection && s.total - patient.baselineSofa >= 2 && f.vaso && f.lactate > 2) out.push({ sev: 'crit', code: 'SEPTIC-SHOCK', text: 'Septic shock — vasopressors required for MAP ≥ 65 with lactate > 2 mmol/L despite adequate volume', action: 'Sepsis-3 defines this subgroup with in-hospital mortality above 40 %. Source control is the intervention that changes the trajectory.' });
  if (s.map < 65) out.push({ sev: 'crit', code: 'MAP-LOW', text: `MAP ${f1(s.map)} mmHg below the 65 mmHg perfusion target`, action: 'Fluid responsiveness assessment (passive leg raise or stroke-volume variation) before escalating vasopressors; consider whether the target should be individualised in chronic hypertension.' });
  if (f.lactate > 4) out.push({ sev: 'crit', code: 'LACTATE', text: `Lactate ${f1(f.lactate)} mmol/L — tissue hypoperfusion`, action: 'Serial lactate every 2 hours; the target is ≥ 10 % clearance per 2 h, not a normal absolute value.' });
  else if (f.lactate > 2) out.push({ sev: 'warn', code: 'LACTATE-2', text: `Lactate ${f1(f.lactate)} mmol/L remains above 2 mmol/L`, action: 'Reassess volume status, cardiac output and whether a non-hypoxic cause (liver failure, beta-agonists, thiamine deficiency) is contributing.' });
  if (v.dp >= 15) out.push({ sev: 'warn', code: 'DRIVING-PRESSURE', text: `Driving pressure ${f1(v.dp)} cmH₂O ≥ 15 — the strongest ventilator-associated mortality predictor in ARDS`, action: 'Amato 2015: each 1 cmH₂O increase in driving pressure carries an OR of about 1.23 for death. Reduce tidal volume, titrate PEEP to the compliance curve, and consider paralysis or proning.' });
  if (v.vtPerKg > 8) out.push({ sev: 'crit', code: 'VOLUME-TRAUMA', text: `Delivered tidal volume ${f1(v.vtPerKg)} mL/kg predicted body weight (target 4–8 mL/kg)`, action: 'Reduce to 6 mL/kg PBW and accept a higher PaCO₂ if pH remains above 7.20–7.25 (permissive hypercapnia).' });
  if (v.mp > 17) out.push({ sev: 'warn', code: 'MECH-POWER', text: `Mechanical power ${f1(v.mp)} J/min above the ~17 J/min threshold associated with higher mortality`, action: 'Power integrates volume, pressure, flow, rate and PEEP. Reduce rate and driving pressure first; the elastic component shown here excludes resistive work.' });
  if (v.pf !== null && v.pf <= 150 && f.vent) out.push({ sev: 'crit', code: 'PRONE', text: `P/F ratio ${f1(v.pf)} ≤ 150 with PEEP ≥ 5 — prone positioning indication`, action: 'PROSEVA: 16 hours per day of prone positioning reduced 90-day mortality from 32.8 % to 16.0 % in moderate-to-severe ARDS.' });
  if (f.fio2 >= 0.6 && f.spo2 < 92) out.push({ sev: 'crit', code: 'REFRACTORY-HYPOXAEMIA', text: `SpO₂ ${f.spo2}% on FiO₂ ${f2(f.fio2)} — refractory hypoxaemia`, action: 'Escalate: proning, neuromuscular blockade, inhaled pulmonary vasodilator, and evaluate for venovenous ECMO against the EOLIA criteria.' });
  if (ak.stage >= 2) out.push({ sev: 'crit', code: 'AKI', text: `${ak.label} — ${ak.why}`, action: 'Nephrotoxin review, contrast avoidance, haemodynamic optimisation, and RRT planning if refractory acidosis, hyperkalaemia or fluid overload develops.' });
  else if (ak.stage === 1) out.push({ sev: 'warn', code: 'AKI-1', text: `${ak.label} — ${ak.why}`, action: 'Review nephrotoxins and ACE inhibitors/ARBs, target euvolaemia, and recheck creatinine within 12–24 hours.' });
  if (f.plt < 50) out.push({ sev: 'warn', code: 'THROMBOCYTOPAENIA', text: `Platelets ${f.plt} ×10⁹/L — bleeding risk and SOFA coagulation contribution`, action: 'Thresholds: < 50 for most invasive procedures, < 20 prophylactically, < 10 in haematological patients without fever.' });
  if (f.hr > 130) out.push({ sev: 'warn', code: 'TACHYCARDIA', text: `Heart rate ${f.hr}/min with a shock index of ${f2(f.hr / f.sbp)}`, action: 'A shock index above 0.9 identifies occult hypovolaemia before the blood pressure falls. Look for haemorrhage, sepsis, arrhythmia, pain or withdrawal.' });
  return out;
}

/* --------------------------------------------------------------- page */

export default function TeleICUAlertHub() {
  const { isDoctor } = useRole();
  const [patientKey, setPatientKey] = useState('bed4');
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);

  const patient = PATIENTS.find((p) => p.key === patientKey) ?? PATIENTS[0];
  const frameCount = patient.frames.length;
  const idx = clamp(frame, 0, frameCount - 1);
  const f = patient.frames[idx];

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => setFrame((prev) => (prev + 1 >= frameCount ? 0 : prev + 1)), 1100);
    return () => clearInterval(id);
  }, [playing, frameCount]);

  const pbwKg = pbw(patient.heightCm, patient.sex);
  const s = useMemo(() => sofa(f), [f]);
  const news = useMemo(() => news2(f), [f]);
  const v = useMemo(() => (f.vent ? ventMetrics(f, pbwKg) : null), [f, pbwKg]);
  const q = useMemo(() => qsofa(f, s.gcs), [f, s.gcs]);
  const ak = useMemo(() => kdigo(f, patient.baselineCreat, patient.weightKg), [f, patient]);
  const ventFrame = f.vent ? f : patient.frames.filter((x) => x.vent).at(-1) ?? f;
  const ventFallback = f.vent ? v : ventMetrics(ventFrame, pbwKg);

  const derived = useMemo(() => ({
    news, q, s, v: ventFallback ?? v, ak,
  }), [news, q, s, v, ventFallback, ak]);

  const alerts = useMemo(() => alertsFor(f, derived, patient), [f, derived, patient]);

  const firstFrame = patient.frames[0];
  const lactateClearance = firstFrame.lactate > 0 ? ((firstFrame.lactate - f.lactate) / firstFrame.lactate) * 100 : 0;

  const trend = useMemo(() => {
    const keys = ['hr', 'lactate', 'sofa'];
    const series = patient.frames.map((fr) => {
      const sc = sofa(fr);
      return { t: fr.t, hr: fr.hr, map: (fr.sbp + 2 * fr.dbp) / 3, lactate: fr.lactate, sofa: sc.total, news: news2(fr).total };
    });
    const max = keys.reduce((m, k) => Math.max(m, ...series.map((p) => p[k])), 1);
    return { series, max, keys };
  }, [patient]);

  const sevCounts = alerts.reduce((a, x) => ({ ...a, [x.sev]: (a[x.sev] ?? 0) + 1 }), {});
  const overall = sevCounts.crit ? 'crit' : sevCounts.warn ? 'warn' : 'ok';

  const peepAdvice = f.vent
    ? { lower: nearestTableEntry(ARDSNET_LOWER, f.fio2), higher: nearestTableEntry(ARDSNET_HIGHER, f.fio2) }
    : null;

  const unitMetrics = [
    { key: 'occupancy', label: 'Bed occupancy', value: '11 / 12', tone: 'warn', note: 'Above the 85 % level at which the risk of a delayed ICU admission and worse outcome rises measurably.' },
    { key: 'ratio', label: 'Nurse : patient ratio', value: '1 : 2', tone: 'ok', note: 'The standard for level 3 critical care; a 1:3 ratio is associated with higher mortality in registry analyses.' },
    { key: 'cover', label: 'Intensivist coverage', value: '24/7 on site', tone: 'ok', note: 'High-intensity staffing models are associated with lower ICU and hospital mortality than nocturne-only cover.' },
    { key: 'alarms', label: 'Alarms per bed-hour', value: '42', tone: 'crit', note: 'Published ICU alarm rates run to hundreds per patient-day, of which 72–99 % are judged non-actionable — the substrate of alarm fatigue and missed true events.' },
    { key: 'actionable', label: 'Actionable fraction', value: '9 %', tone: 'crit', note: 'Alarm-fatigue mitigation: narrower default thresholds, longer delays for non-critical alarms, and secondary surveillance that groups physiologically related alarms into one clinical event.' },
    { key: 'response', label: 'Median MET response time', value: '6.4 min', tone: 'warn', note: 'Time from the trigger crossing threshold to a documented human acknowledgement on the remote hub.' },
    { key: 'tele', label: 'Remote-monitored ward beds', value: '38', tone: 'info', note: 'Ward beds under continuous hub surveillance via the NEWS2 pathway demonstrated by the surgical-ward timeline.' },
  ];

  return (
    <PageShell
      kicker="Critical care"
      title="Tele-ICU Alert Hub & Escalation Engine"
      doctorLead={`${patient.bed}: ${patient.label}. At ${f.t} — SOFA ${s.total}/24 (resp ${s.parts[0].score}, coag ${s.parts[1].score}, liver ${s.parts[2].score}, cardio ${s.parts[3].score}, CNS ${s.parts[4].score}, renal ${s.parts[5].score}), MAP ${f1(s.map)} mmHg, qSOFA ${q}/3, ${patient.infection && s.total - patient.baselineSofa >= 2 ? 'Sepsis-3 criteria met' : 'Sepsis-3 not met'}, lactate ${f1(f.lactate)} mmol/L (${lactateClearance >= 0 ? 'clearance' : 'rise'} ${f1(Math.abs(lactateClearance))} % from ${f1(firstFrame.lactate)}), ${ak.label}. ${f.vent ? `Ventilator: P/F ${v ? f1(v.pf) : f1(ventFallback.pf)} → ${v ? v.ards : ventFallback.ards}, VT ${f.vt} mL = ${f1((v ?? ventFallback).vtPerKg)} mL/kg PBW (${f1(pbwKg)} kg), driving pressure ${f1((v ?? ventFallback).dp)} cmH₂O, static compliance ${f1((v ?? ventFallback).compliance)} mL/cmH₂O, elastic mechanical power ${f1((v ?? ventFallback).mp)} J/min.` : `Not ventilated; NEWS2 ${news.total}/20 → ${news.band.label}.`}`}
      patientLead={`This screen is what a critical-care team watches when someone in intensive care is very unwell. Right now the patient in ${patient.bed} has a severity score of ${s.total} out of 24, and ${alerts.filter((a) => a.sev === 'crit').length} urgent alert${alerts.filter((a) => a.sev === 'crit').length === 1 ? '' : 's'} ${alerts.filter((a) => a.sev === 'crit').length === 1 ? 'is' : 'are'} active. Every line on the monitor is checked against published early-warning rules, so a deterioration is flagged within minutes rather than at the next round.`}
      guidance={`If you are watching over someone in hospital, the two observations that matter most to you are breathing rate and whether they are more confused or drowsy than usual. Both are part of the early-warning score shown here, and both are things families notice before the monitors do. If you see either change, tell the nurse straight away and say what has changed since you last looked.`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {PATIENTS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => { setPatientKey(p.key); setFrame(0); setPlaying(false); }}
              className={`rounded-lg border px-3 py-1.5 text-[11px] transition ${patientKey === p.key
                ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-600/70 bg-slate-800/60 text-slate-300 hover:border-slate-500'}`}
            >
              {p.bed}
            </button>
          ))}
        </div>
      }
    >
      <SectionCard
        title="Monitoring timeline"
        subtitle={`${patient.context}`}
        right={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => { setPlaying(false); setFrame((p) => Math.max(0, p - 1)); }} className="rounded-lg border border-slate-600/70 bg-slate-800/60 px-3 py-1.5 text-[11px] text-slate-300 hover:border-slate-500">◀ step</button>
            <button type="button" onClick={() => setPlaying((p) => !p)} className={`rounded-lg border px-3 py-1.5 text-[11px] transition ${playing ? 'border-rose-400/60 bg-rose-500/15 text-rose-200' : 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'}`}>
              {playing ? '⏸ pause' : '▶ play 1.1 s/frame'}
            </button>
            <button type="button" onClick={() => { setPlaying(false); setFrame((p) => Math.min(frameCount - 1, p + 1)); }} className="rounded-lg border border-slate-600/70 bg-slate-800/60 px-3 py-1.5 text-[11px] text-slate-300 hover:border-slate-500">step ▶</button>
          </div>
        }
      >
        <div className="flex flex-wrap gap-2">
          {patient.frames.map((fr, i) => {
            const sc = sofa(fr);
            const tone = sc.total >= 10 ? 'border-rose-500/60 bg-rose-500/15 text-rose-200'
              : sc.total >= 5 ? 'border-amber-500/50 bg-amber-500/10 text-amber-200'
                : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200';
            return (
              <button
                key={fr.t}
                type="button"
                onClick={() => { setPlaying(false); setFrame(i); }}
                className={`rounded-lg border px-3 py-1.5 text-[11px] tabular-nums transition ${i === idx ? 'ring-2 ring-cyan-400/60 ' + tone : tone}`}
              >
                {fr.t} · SOFA {sc.total}
              </button>
            );
          })}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <svg viewBox="0 0 340 140" className="h-40 w-full rounded-lg border border-slate-700/60 bg-slate-950/60 lg:col-span-2" role="img" aria-label="Trend of heart rate, MAP, lactate and SOFA over the timeline">
            {[0, 0.5, 1].map((g) => (
              <line key={g} x1="30" x2="330" y1={120 - g * 100} y2={120 - g * 100} stroke="#334155" strokeWidth="0.6" />
            ))}
            {[
              { key: 'hr', colour: '#22d3ee', scale: 160, label: 'HR' },
              { key: 'map', colour: '#a78bfa', scale: 160, label: 'MAP' },
              { key: 'lactate', colour: '#fb7185', scale: 8, label: 'lactate' },
              { key: 'sofa', colour: '#34d399', scale: 24, label: 'SOFA' },
            ].map((series) => (
              <polyline
                key={series.key}
                fill="none" stroke={series.colour} strokeWidth="1.8"
                points={trend.series.map((p, i) => `${30 + (i * 300) / Math.max(1, trend.series.length - 1)},${120 - clamp(p[series.key] / series.scale, 0, 1) * 100}`).join(' ')}
              />
            ))}
            <line
              x1={30 + (idx * 300) / Math.max(1, trend.series.length - 1)}
              x2={30 + (idx * 300) / Math.max(1, trend.series.length - 1)}
              y1="16" y2="124" stroke="#f8fafc" strokeWidth="1" strokeDasharray="3 2" opacity="0.6"
            />
            <text x="34" y="14" fill="#22d3ee" fontSize="8">HR</text>
            <text x="60" y="14" fill="#a78bfa" fontSize="8">MAP</text>
            <text x="92" y="14" fill="#fb7185" fontSize="8">lactate</text>
            <text x="140" y="14" fill="#34d399" fontSize="8">SOFA</text>
            <text x="30" y="134" fill="#64748b" fontSize="7">{patient.frames[0].t}</text>
            <text x="300" y="134" fill="#64748b" fontSize="7">{patient.frames[frameCount - 1].t}</text>
          </svg>
          <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-300">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">Observation at {f.t}</div>
            <div className="mt-2 space-y-1 tabular-nums">
              <div>HR {f.hr}/min · BP {f.sbp}/{f.dbp} (MAP {f1(s.map)})</div>
              <div>RR {f.vent ? `${f.rrVent}/min set, spontaneous ${f.rr}` : `${f.rr}/min`} · SpO₂ {f.spo2}% on {f.o2 ?? 'air'}</div>
              <div>Temp {f1(f.temp)} °C · AVPU {f.avpu} · GCS {s.gcs} (E{f.gcsE}V{f.gcsV}M{f.gcsM})</div>
              <div>Lactate {f1(f.lactate)} mmol/L · Platelets {f.plt} · Bilirubin {f.bili} µmol/L</div>
              <div>Creatinine {f.creat} µmol/L · Urine {f.uo} mL/h ({f2(f.uo / patient.weightKg)} mL/kg/h)</div>
              {f.vaso ? <div>{f.vaso.agent} {f.vaso.dose} µg/kg/min</div> : <div>No vasopressor support</div>}
            </div>
            <div className="mt-2 border-t border-slate-700/60 pt-2 text-slate-400">{f.note}</div>
          </div>
        </div>
      </SectionCard>

      <Grid cols={4}>
        <StatCard
          label="SOFA"
          value={`${s.total}`}
          unit="/ 24"
          tone={s.total >= 10 ? 'crit' : s.total >= 5 ? 'warn' : 'ok'}
          ci={isDoctor ? `baseline ${patient.baselineSofa} → Δ ${s.total - patient.baselineSofa}; a rise of ≥ 2 with suspected infection defines sepsis` : undefined}
          doctorNote={s.parts.map((p) => `${p.name.split(' ')[0]} ${p.score}`).join(' · ')}
          patientNote={`A score out of 24 that adds up how much each organ is struggling. Higher means sicker.`}
        />
        <StatCard
          label={f.vent ? 'P/F ratio' : 'NEWS2'}
          value={f.vent && ventFallback.pf !== null ? f1(ventFallback.pf) : `${news.total}`}
          unit={f.vent ? 'mmHg' : '/ 20'}
          tone={f.vent ? (ventFallback.pf <= 100 ? 'crit' : ventFallback.pf <= 200 ? 'warn' : 'ok') : (news.total >= 7 ? 'crit' : news.total >= 5 ? 'warn' : 'ok')}
          ci={isDoctor ? (f.vent ? ventFallback.ards : news.band.action) : undefined}
          doctorNote={f.vent ? `PaO₂ ${f1(f.pao2)} ÷ FiO₂ ${f2(f.fio2)}; Berlin severity requires PEEP ≥ 5` : `qSOFA ${q}/3 · ${news.band.label}`}
          patientNote={f.vent ? 'How well oxygen is moving from the breathing machine into the blood.' : 'An early-warning score that triggers a faster response when it rises.'}
        />
        <StatCard
          label="Lactate"
          value={f1(f.lactate)}
          unit="mmol/L"
          tone={f.lactate > 4 ? 'crit' : f.lactate > 2 ? 'warn' : 'ok'}
          ci={isDoctor ? `${lactateClearance >= 0 ? 'clearance' : 'rise'} ${f1(Math.abs(lactateClearance))} % from ${f1(firstFrame.lactate)} mmol/L at ${firstFrame.t}` : undefined}
          doctorNote={lactateClearance >= 10 ? 'Meeting the ≥ 10 % per 2 h clearance target' : 'Below the ≥ 10 % per 2 h clearance target'}
          patientNote="A marker of how well oxygen is reaching the tissues. Falling is good news."
        />
        <StatCard
          label="Kidney injury"
          value={ak.label.replace('KDIGO ', '')}
          tone={ak.stage >= 2 ? 'crit' : ak.stage === 1 ? 'warn' : 'ok'}
          ci={isDoctor ? ak.why : undefined}
          doctorNote={`Baseline creatinine ${patient.baselineCreat} µmol/L → now ${f.creat} µmol/L (${f2((f.creat / UMOL_PER_MGDL_CR) / (patient.baselineCreat / UMOL_PER_MGDL_CR))}×)`}
          patientNote="Whether the kidneys are under strain and how much."
        />
      </Grid>

      <SectionCard
        title="Active alerts"
        subtitle="Rules evaluated against the current frame — each one names the action, not just the abnormality"
        right={<StatusBadge level={overall} doctor={`${alerts.length} active (${sevCounts.crit ?? 0} critical, ${sevCounts.warn ?? 0} warning, ${sevCounts.info ?? 0} informational)`} patient={`${alerts.filter((a) => a.sev === 'crit').length} urgent alerts`} />}
      >
        <div className="space-y-2">
          {alerts.length === 0 ? (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-[11px] text-emerald-100">
              No rule fired at this frame. That is a meaningful state, not an empty one — it is what the hub exists to detect.
            </div>
          ) : alerts.map((a) => {
            const tone = a.sev === 'crit' ? 'border-rose-500/40 bg-rose-500/10 text-rose-100'
              : a.sev === 'warn' ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                : 'border-slate-600/60 bg-slate-800/40 text-slate-300';
            return (
              <div key={a.code} className={`rounded-lg border p-3 ${tone}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-medium">{a.sev === 'crit' ? '✖ ' : a.sev === 'warn' ? '⚠ ' : 'ℹ '}{a.code} — {a.text}</span>
                </div>
                <div className="mt-1 text-[11px] leading-relaxed opacity-90">{a.action}</div>
              </div>
            );
          })}
        </div>
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="SOFA decomposition" subtitle="Each organ system scored from the raw value in the frame">
          <DataTable
            columns={[
              { key: 'organ', label: 'System' },
              { key: 'value', label: 'Observed' },
              { key: 'score', label: 'Score', align: 'right' },
            ]}
            rows={s.parts.map((p) => ({ key: p.name, organ: p.name, value: p.value, score: `${p.score}` }))}
          />
          <div className="space-y-2">
            <Bar value={clamp(s.total / 24, 0, 1)} tone={s.total >= 10 ? 'crit' : s.total >= 5 ? 'warn' : 'ok'} label={`SOFA ${s.total}/24 — ICU mortality rises steeply above 9`} />
          </div>
        </SectionCard>

        <SectionCard
          title={f.vent ? 'Ventilator physiology' : 'NEWS2 decomposition'}
          subtitle={f.vent ? 'Lung-protective targets and the ARDSNet PEEP/FiO₂ tables' : 'Exact RCP 2017 per-parameter bands and the escalation response'}
        >
          {f.vent && ventFallback ? (
            <div className="space-y-3">
              <DataTable
                columns={[
                  { key: 'metric', label: 'Metric' },
                  { key: 'value', label: 'Value', align: 'right' },
                  { key: 'target', label: 'Target' },
                ]}
                rows={[
                  { key: 'pbw', metric: 'Predicted body weight', value: `${f1(pbwKg)} kg`, target: `${f2(pbwKg)} kg` },
                  { key: 'vt', metric: 'Tidal volume', value: `${f.vt} mL (${f1(ventFallback.vtPerKg)} mL/kg)`, target: '4–8 mL/kg PBW' },
                  { key: 'dp', metric: 'Driving pressure (plateau − PEEP)', value: `${f1(ventFallback.dp)} cmH₂O`, target: '< 15 cmH₂O' },
                  { key: 'comp', metric: 'Static compliance', value: `${f1(ventFallback.compliance)} mL/cmH₂O`, target: '50–80 mL/cmH₂O' },
                  { key: 'mp', metric: 'Mechanical power (elastic component)', value: `${f1(ventFallback.mp)} J/min`, target: '< 17 J/min' },
                  { key: 'pf', metric: 'P/F ratio', value: `${f1(ventFallback.pf)}`, target: '> 300 mmHg' },
                  { key: 'ards', metric: 'Berlin severity', value: ventFallback.ards, target: '—' },
                ]}
              />
              <DataTable
                caption={`ARDSNet table entry nearest the current FiO₂ of ${f2(f.fio2)}`}
                columns={[
                  { key: 'strategy', label: 'Strategy' },
                  { key: 'fio2', label: 'FiO₂', align: 'right' },
                  { key: 'peep', label: 'Suggested PEEP', align: 'right' },
                  { key: 'current', label: 'Current PEEP', align: 'right' },
                ]}
                rows={[
                  { key: 'lower', strategy: 'Lower PEEP (ARDSNet original)', fio2: f2(peepAdvice.lower.fio2), peep: `${peepAdvice.lower.peep}`, current: `${f.peep}` },
                  { key: 'higher', strategy: 'Higher PEEP (ALVEOLI / EXPRESS)', fio2: f2(peepAdvice.higher.fio2), peep: `${peepAdvice.higher.peep}`, current: `${f.peep}` },
                ]}
              />
              <p className="text-[11px] leading-relaxed text-slate-500">
                The mechanical power shown is the elastic component only, MP = 0.098 × RR × VT × (PEEP + ΔP/2). The full
                Gattinoni formulation adds the resistive work of inspiration and the flow-dependent term, so this figure
                under-estimates total energy delivery — particularly where airway resistance is high.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <DataTable
                columns={[
                  { key: 'param', label: 'Parameter' },
                  { key: 'obs', label: 'Observed' },
                  { key: 'score', label: 'Score', align: 'right' },
                ]}
                rows={news.components.map((c) => ({ key: c.name, param: c.name, obs: c.value, score: `${c.score}` }))}
              />
              <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-300">
                <span className="text-slate-500">Band: </span>{news.band.label} — {news.band.action}
              </div>
              <div className="space-y-2">
                <Bar value={clamp(news.total / 20, 0, 1)} tone={news.total >= 7 ? 'crit' : news.total >= 5 ? 'warn' : 'ok'} label={`NEWS2 ${news.total}/20`} />
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Sepsis pathway audit"
        subtitle="Hour-1 bundle elements, timing and the Sepsis-3 definitions applied to this record"
      >
        <DataTable
          columns={[
            { key: 'element', label: 'Bundle element' },
            { key: 'status', label: 'Status in this record' },
            { key: 'target', label: 'Target' },
            { key: 'why', label: 'Evidence' },
          ]}
          rows={[
            { key: 'cultures', element: 'Blood and source cultures before antibiotics', status: patient.infection ? 'Drawn at triage' : 'Not applicable — no suspected infection', target: 'Within 45 minutes', why: 'Does not delay therapy; enables de-escalation and resistance tracking.' },
            { key: 'abx', element: 'Broad-spectrum antimicrobials', status: patient.infection ? 'Piperacillin-tazobactam within 40 minutes' : 'Not indicated', target: 'Within 1 hour of recognition', why: 'Each hour of delay in septic shock is associated with a measurable increase in mortality (Kumar 2006).' },
            { key: 'fluid', element: '30 mL/kg crystalloid for hypotension or lactate ≥ 4', status: `${f1(30 * patient.weightKg)} mL indicated (${f1(30 * patient.weightKg / 1000)} L)`, target: 'Start within 1 hour, complete within 3', why: 'Fixed-volume boluses are now questioned — fluid responsiveness assessment (passive leg raise, stroke-volume variation) is the better practice.' },
            { key: 'vaso', element: 'Vasopressors to MAP ≥ 65 mmHg', status: f.vaso ? `${f.vaso.agent} ${f.vaso.dose} µg/kg/min` : 'Not required', target: 'Noradrenaline first line', why: 'CENSER and the Surviving Sepsis Campaign support early noradrenaline rather than escalating fluid volumes.' },
            { key: 'lactate', element: 'Serial lactate measurement', status: `${f1(firstFrame.lactate)} → ${f1(f.lactate)} mmol/L (${lactateClearance >= 0 ? 'clearance' : 'rise'} ${f1(Math.abs(lactateClearance))} %)`, target: '≥ 10 % clearance per 2 h', why: 'Jansen 2010: lactate-guided resuscitation reduced in-hospital mortality in hyperlactataemic ICU patients.' },
            { key: 'source', element: 'Source control', status: patient.key === 'bed6' ? 'Returned to theatre at 00:40 for suspected anastomotic leak' : patient.infection ? 'Pneumonia — no drainable focus; consider empyema if the P/F fails to improve' : 'Not applicable', target: 'Identify and control within 6–12 h', why: 'Source control is the intervention that most reliably changes the trajectory in intra-abdominal sepsis.' },
            { key: 'define', element: 'Sepsis-3 classification', status: patient.infection && s.total - patient.baselineSofa >= 2 ? (f.vaso && f.lactate > 2 ? 'SEPTIC SHOCK' : 'SEPSIS') : 'Not sepsis at this frame', target: 'Suspected infection + SOFA rise ≥ 2', why: 'Sepsis-3 replaced SIRS because SIRS has poor specificity — it is present in most ICU patients without infection.' },
          ]}
        />
      </SectionCard>

      <SectionCard
        title="Unit-level surveillance and alarm burden"
        subtitle="What the remote hub sees across the whole critical-care and ward estate"
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {unitMetrics.map((m) => (
            <div key={m.key} className="space-y-1 rounded-xl border border-slate-700/70 bg-slate-800/50 p-4">
              <div className="text-[11px] uppercase tracking-wide text-slate-400">{m.label}</div>
              <div className={`text-xl font-semibold ${m.tone === 'crit' ? 'text-rose-300' : m.tone === 'warn' ? 'text-amber-300' : m.tone === 'ok' ? 'text-emerald-300' : 'text-cyan-300'}`}>{m.value}</div>
              <div className="text-[11px] leading-relaxed text-slate-500">{m.note}</div>
            </div>
          ))}
        </div>
        <DataTable
          caption="Every rule evaluated at this frame, including the ones that did not fire — a negative result is also evidence"
          columns={[
            { key: 'code', label: 'Rule' },
            { key: 'condition', label: 'Condition' },
            { key: 'observed', label: 'Observed', align: 'right' },
            { key: 'state', label: 'State' },
          ]}
          rows={[
            { key: 'r1', code: 'MAP < 65', condition: 'Perfusion target', observed: f1(s.map), state: s.map < 65 ? 'FIRED' : 'clear' },
            { key: 'r2', code: 'Lactate > 4', condition: 'Hypoperfusion', observed: f1(f.lactate), state: f.lactate > 4 ? 'FIRED' : 'clear' },
            { key: 'r3', code: 'qSOFA ≥ 2', condition: 'Sepsis screen', observed: `${q}`, state: q >= 2 ? 'FIRED' : 'clear' },
            { key: 'r4', code: 'SOFA rise ≥ 2', condition: 'Sepsis-3', observed: `${s.total - patient.baselineSofa}`, state: patient.infection && s.total - patient.baselineSofa >= 2 ? 'FIRED' : 'clear' },
            { key: 'r5', code: 'NEWS2 ≥ 7', condition: 'Emergency response', observed: `${news.total}`, state: news.total >= 7 ? 'FIRED' : 'clear' },
            { key: 'r6', code: 'NEWS2 5–6', condition: 'Urgent assessment', observed: `${news.total}`, state: news.total >= 5 && news.total <= 6 ? 'FIRED' : 'clear' },
            { key: 'r7', code: 'Driving pressure ≥ 15', condition: 'Ventilator-induced lung injury', observed: f1(ventFallback.dp), state: ventFallback.dp >= 15 ? 'FIRED' : 'clear' },
            { key: 'r8', code: 'VT > 8 mL/kg PBW', condition: 'Volutrauma', observed: f1(ventFallback.vtPerKg), state: ventFallback.vtPerKg > 8 ? 'FIRED' : 'clear' },
            { key: 'r9', code: 'Mechanical power > 17 J/min', condition: 'Energy load', observed: f1(ventFallback.mp), state: ventFallback.mp > 17 ? 'FIRED' : 'clear' },
            { key: 'r10', code: 'P/F ≤ 150 with PEEP ≥ 5', condition: 'Proning indication', observed: `${f1(ventFallback.pf)}`, state: ventFallback.pf !== null && ventFallback.pf <= 150 ? 'FIRED' : 'clear' },
            { key: 'r11', code: 'Platelets < 50', condition: 'Bleeding risk', observed: `${f.plt}`, state: f.plt < 50 ? 'FIRED' : 'clear' },
            { key: 'r12', code: 'KDIGO stage ≥ 1', condition: 'Acute kidney injury', observed: `${ak.stage}`, state: ak.stage >= 1 ? 'FIRED' : 'clear' },
            { key: 'r13', code: 'HR > 130', condition: 'Occult hypovolaemia / shock index', observed: `${f.hr}`, state: f.hr > 130 ? 'FIRED' : 'clear' },
          ]}
        />
      </SectionCard>
    </PageShell>
  );
}
