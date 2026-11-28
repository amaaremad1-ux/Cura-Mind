import { useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, StatusBadge, Bar, DataTable } from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';

/**
 * Paediatric Dosage Safety — a weight/BSA dosing calculator wrapped in an
 * explicit error-trapping layer.
 *
 * The clinical arithmetic here is real and checkable:
 *   • Mosteller BSA  = √(height_cm × weight_kg / 3600)
 *   • Haycock BSA    = 0.024265 × height_cm^0.3964 × weight_kg^0.5378
 *   • Du Bois BSA    = 0.007184 × height_cm^0.725 × weight_kg^0.425
 *   • Bedside Schwartz eGFR = 0.413 × height_cm / SCr(mg/dL)   (mL/min/1.73 m²)
 *   • Corrected age (weeks) = postnatal weeks − (40 − gestational age at birth)
 *   • APLS weight estimate and the advanced PAWPER estimate, compared with the
 *     measured weight so a resuscitation-room guess can be audited.
 *
 * Everything else is presentation: the drug reference values are transcribed
 * from standard paediatric formularies (BNFC / Red Book / AAP) and must be
 * checked against the local formulary before any real prescription. The engine
 * is deliberately paranoid — it flags decimal-point (×10) traps, wrong
 * concentration traps, per-dose and per-day ceiling breaches, neonatal
 * contraindications and renal-interval changes.
 */

const SCROLL_DEMO_TIME = '2026-09-20 09:14 (demo clock — never reads the host time)';
const UMOL_PER_MGDL = 88.4;
const WEEKS_PER_MONTH = 4.345;
const BSA_CAP_M2 = 2.0;

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);
const f3 = (n) => Number(n).toFixed(3);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const pctErr = (est, actual) => ((est - actual) / actual) * 100;

/* ------------------------------------------------------------ growth table */

const WHO_50TH_BOYS = [
  [0, 3.3], [1, 4.5], [2, 5.6], [3, 6.4], [4, 7.0], [5, 7.5], [6, 7.9], [9, 8.9],
  [12, 9.6], [18, 10.9], [24, 12.2], [36, 14.3], [48, 16.3], [60, 18.3], [72, 20.5],
  [84, 22.9], [96, 25.6], [108, 28.6], [120, 31.9], [144, 41.5], [180, 53.0],
];
const WHO_50TH_GIRLS = [
  [0, 3.2], [1, 4.2], [2, 5.1], [3, 5.8], [4, 6.4], [5, 6.9], [6, 7.3], [9, 8.2],
  [12, 8.9], [18, 10.2], [24, 11.5], [36, 13.9], [48, 16.1], [60, 18.2], [72, 20.3],
  [84, 22.9], [96, 25.9], [108, 29.1], [120, 32.1], [144, 43.0], [180, 52.0],
];

function medianWeight(months, sex) {
  const table = sex === 'F' ? WHO_50TH_GIRLS : WHO_50TH_BOYS;
  const m = clamp(months, table[0][0], table[table.length - 1][0]);
  const lo = table.reduce((a, row) => (row[0] <= m ? row : a), table[0]);
  const hi = table.find((row) => row[0] >= m) ?? table[table.length - 1];
  if (hi[0] === lo[0]) return hi[1];
  const t = (m - lo[0]) / (hi[0] - lo[0]);
  return lo[1] + (hi[1] - lo[1]) * t;
}

/* --------------------------------------------------------------- formulas */

const bsaMosteller = (h, w) => Math.sqrt((h * w) / 3600);
const bsaHaycock = (h, w) => 0.024265 * (h ** 0.3964) * (w ** 0.5378);
const bsaDuBois = (h, w) => 0.007184 * (h ** 0.725) * (w ** 0.425);
const schwartz = (h, scrUmol) => (scrUmol > 0 ? (0.413 * h) / (scrUmol / UMOL_PER_MGDL) : 0);

function apWeight(ageMonths) {
  if (ageMonths < 12) return 0.5 * ageMonths + 4;
  const years = ageMonths / 12;
  if (years <= 5) return 2 * (years + 4);
  return 3 * (years + 4);
}
const pawperWeight = (ageMonths) => 3 * (ageMonths / 12) + 7;

/* ------------------------------------------------------------ drug library */

const DRUGS = [
  {
    key: 'paracetamol', name: 'Paracetamol (acetaminophen)', group: 'Analgesic / antipyretic', route: 'Oral',
    perKgDose: 15, perKgDayMax: 60, intervalH: 6, maxDoseMg: 1000, maxDailyMg: 4000,
    minAgeMonths: 0, minWeightKg: 2,
    concentrations: [
      { label: 'Oral suspension 120 mg / 5 mL', mg: 120, per: 5 },
      { label: 'Oral suspension 250 mg / 5 mL', mg: 250, per: 5 },
      { label: 'Oral suspension 500 mg / 5 mL (adult strength)', mg: 500, per: 5 },
      { label: 'IV infusion 10 mg / mL', mg: 10, per: 1 },
      { label: 'Suppository 250 mg', mg: 250, per: 1 },
    ],
    renal: { egfr: 30, intervalH: 8, note: 'eGFR < 30 mL/min/1.73 m² — extend the interval to 8 h; avoid scheduled dosing beyond 48 h.' },
    cautions: [
      'Reduce to a maximum of 40 mg/kg/day in hepatic impairment, malnutrition or chronic dehydration.',
      'Never co-prescribe a paracetamol-containing combination (co-codamol, cold remedies) — cumulative overdose is the commonest paediatric medication error.',
      'IV dosing in children under 50 kg is 15 mg/kg q6h with a lower daily ceiling than the oral route.',
    ],
  },
  {
    key: 'ibuprofen', name: 'Ibuprofen', group: 'NSAID', route: 'Oral',
    perKgDose: 10, perKgDayMax: 40, intervalH: 8, maxDoseMg: 400, maxDailyMg: 2400,
    minAgeMonths: 3, minWeightKg: 5,
    concentrations: [
      { label: 'Oral suspension 100 mg / 5 mL', mg: 100, per: 5 },
      { label: 'Oral suspension 200 mg / 5 mL (Fenpaed)', mg: 200, per: 5 },
      { label: 'Tablet 200 mg', mg: 200, per: 1 },
    ],
    renal: { egfr: 50, intervalH: 12, note: 'eGFR < 50 mL/min/1.73 m² — avoid NSAIDs if possible; if unavoidable use q12h and monitor creatinine and potassium.' },
    cautions: [
      'Licensed only from 3 months of age AND ≥ 5 kg body weight.',
      'Avoid in dehydration, chickenpox, active GI bleeding, asthma exacerbated by NSAIDs, and in children on ACE inhibitors plus diuretics (triple-whammy AKI).',
      'Give with food or milk.',
    ],
  },
  {
    key: 'amoxicillin', name: 'Amoxicillin', group: 'Aminopenicillin', route: 'Oral',
    perKgDose: 25, perKgDayMax: 90, intervalH: 8, maxDoseMg: 1000, maxDailyMg: 3000,
    minAgeMonths: 0, minWeightKg: 2,
    concentrations: [
      { label: 'Oral suspension 125 mg / 5 mL', mg: 125, per: 5 },
      { label: 'Oral suspension 250 mg / 5 mL', mg: 250, per: 5 },
      { label: 'Oral suspension 400 mg / 5 mL', mg: 400, per: 5 },
      { label: 'Capsule 500 mg', mg: 500, per: 1 },
    ],
    renal: { egfr: 30, intervalH: 12, note: 'eGFR < 30 mL/min/1.73 m² — extend to q12h; below 10 mL/min use q24h and avoid the clavulanate combination.' },
    cautions: [
      'Standard dose 25 mg/kg q8h (75 mg/kg/day). High-dose 80–90 mg/kg/day divided q8–12h for acute otitis media, sinusitis and community-acquired pneumonia where penicillin resistance is a concern.',
      'Reconstituted suspensions have a 7–14 day shelf life and must be refrigerated — check the expiry on the bottle the parent actually has.',
      'Non-severe rash is not always a true penicillin allergy; document the reaction before labelling the child allergic for life.',
    ],
  },
  {
    key: 'ceftriaxone', name: 'Ceftriaxone', group: 'Third-generation cephalosporin', route: 'IV / IM',
    perKgDose: 50, perKgDayMax: 100, intervalH: 24, maxDoseMg: 2000, maxDailyMg: 4000,
    minAgeMonths: 1, minWeightKg: 3,
    concentrations: [
      { label: 'IV infusion reconstituted 100 mg / mL', mg: 100, per: 1 },
      { label: 'IM injection reconstituted 250 mg / mL (lidocaine)', mg: 250, per: 1 },
    ],
    renal: { egfr: 0, intervalH: 24, note: 'No renal adjustment needed in isolated renal impairment, but avoid high doses in combined hepatic and renal failure.' },
    cautions: [
      'CONTRAINDICATED in neonates ≤ 28 days who are jaundiced, hypoalbuminaemic or acidotic, and in any neonate receiving calcium-containing IV fluids (ceftriaxone–calcium precipitates in the lung and kidney).',
      'Meningitis dosing is 100 mg/kg/day (max 4 g) — not the 50 mg/kg standard dose shown here.',
      'Biliary sludging with prolonged courses; check for right-upper-quadrant pain.',
    ],
  },
  {
    key: 'gentamicin', name: 'Gentamicin', group: 'Aminoglycoside', route: 'IV',
    perKgDose: 5, perKgDayMax: 7.5, intervalH: 24, maxDoseMg: 500, maxDailyMg: 500,
    minAgeMonths: 0, minWeightKg: 0.5,
    concentrations: [
      { label: 'Injection 40 mg / mL', mg: 40, per: 1 },
      { label: 'Injection 10 mg / mL (neonatal strength)', mg: 10, per: 1 },
    ],
    renal: { egfr: 60, intervalH: 36, note: 'eGFR < 60 mL/min/1.73 m² — switch to extended-interval dosing and dose by levels, not by a fixed schedule.' },
    cautions: [
      'Use actual body weight for the dose, then extend the INTERVAL rather than reducing the mg/kg amount.',
      'Neonates: < 30 weeks gestation → q36h in the first week of life; ≥ 30 weeks → q24h after day 7. Always follow the local neonatal chart.',
      'Mandatory level monitoring — a pre-dose trough < 1 mg/L confirms clearance; a peak of 5–10 mg/L confirms an adequate Cmax/MIC.',
      'Ototoxicity and nephrotoxicity are cumulative; document total days of exposure.',
    ],
  },
  {
    key: 'vancomycin', name: 'Vancomycin', group: 'Glycopeptide', route: 'IV',
    perKgDose: 15, perKgDayMax: 60, intervalH: 6, maxDoseMg: 1500, maxDailyMg: 2000,
    minAgeMonths: 0, minWeightKg: 1,
    concentrations: [
      { label: 'IV infusion 5 mg / mL (diluted)', mg: 5, per: 1 },
      { label: 'Oral liquid 50 mg / mL (C. difficile only)', mg: 50, per: 1 },
    ],
    renal: { egfr: 50, intervalH: 8, note: 'eGFR < 50 mL/min/1.73 m² — extend to q8h; below 30 use q12h and dose by AUC-guided levels.' },
    cautions: [
      'Neonatal interval: ≥ 29 weeks gestation and ≥ 7 days postnatal age → q8h; otherwise q12h.',
      'Target AUC/MIC 400–600 (or trough 10–20 mg/L under the older convention). AUC-guided dosing reduces nephrotoxicity.',
      'Infuse over at least 60 minutes, or 10 mg/min whichever is longer — rapid infusion causes red-man syndrome.',
      'Oral vancomycin is not absorbed; it treats only luminal C. difficile, never a systemic infection.',
    ],
  },
  {
    key: 'ondansetron', name: 'Ondansetron', group: '5-HT₃ antiemetic', route: 'IV / oral',
    perKgDose: 0.15, perKgDayMax: 0.45, intervalH: 8, maxDoseMg: 4, maxDailyMg: 12,
    minAgeMonths: 6, minWeightKg: 8,
    concentrations: [
      { label: 'Injection 2 mg / mL', mg: 2, per: 1 },
      { label: 'Oral syrup 4 mg / 5 mL', mg: 4, per: 5 },
      { label: 'Orodispersible tablet 4 mg', mg: 4, per: 1 },
    ],
    renal: { egfr: 0, intervalH: 8, note: 'No renal dose adjustment required.' },
    cautions: [
      'IV single-dose ceiling is 4 mg in children under 40 kg — the 8 mg adult ceiling is a frequent overdose.',
      'Dose-dependent QT prolongation; obtain an ECG or avoid where there is congenital long-QT, hypokalaemia or hypomagnesaemia.',
      'Chemotherapy-induced nausea uses up to 8 mg IV per dose under specialist protocols — not this general ward dose.',
    ],
  },
  {
    key: 'morphine', name: 'Morphine sulfate', group: 'Opioid analgesic', route: 'IV / SC',
    perKgDose: 0.05, perKgDayMax: 0.6, intervalH: 4, maxDoseMg: 10, maxDailyMg: 100,
    minAgeMonths: 0, minWeightKg: 1,
    concentrations: [
      { label: 'Injection 10 mg / mL', mg: 10, per: 1 },
      { label: 'Injection 1 mg / mL (diluted for neonates)', mg: 1, per: 1 },
      { label: 'Oral solution 10 mg / 5 mL', mg: 10, per: 5 },
    ],
    renal: { egfr: 30, intervalH: 8, note: 'eGFR < 30 mL/min/1.73 m² — morphine-6-glucuronide accumulates and causes delayed respiratory depression; prefer fentanyl or alfentanil.' },
    cautions: [
      'Give slowly with continuous oximetry and a naloxone prescription available.',
      'Under 12 months, and in obstructive sleep apnoea or post-tonsillectomy children, respiratory depression risk is substantially higher.',
      'A 10× prescribing error (0.5 mg/kg instead of 0.05 mg/kg) is a classic and often fatal mistake — always double-check the volume drawn up.',
    ],
  },
  {
    key: 'adrenaline-im', name: 'Adrenaline (epinephrine) IM — anaphylaxis', group: 'Emergency', route: 'IM anterolateral thigh',
    perKgDose: 0.01, perKgDayMax: 0.05, intervalH: 5, maxDoseMg: 0.5, maxDailyMg: 1.5,
    minAgeMonths: 0, minWeightKg: 1,
    concentrations: [
      { label: 'Ampoule 1 mg / mL (1:1000)', mg: 1, per: 1 },
      { label: 'Auto-injector 150 micrograms / 0.3 mL (< 30 kg)', mg: 0.15, per: 0.3 },
      { label: 'Auto-injector 300 micrograms / 0.3 mL (≥ 30 kg)', mg: 0.3, per: 0.3 },
      { label: 'Auto-injector 500 micrograms / 0.3 mL (> 60 kg)', mg: 0.5, per: 0.3 },
    ],
    renal: { egfr: 0, intervalH: 5, note: 'No adjustment — anaphylaxis is immediately life-threatening.' },
    cautions: [
      'Repeat every 5 minutes if there is no response; there is no absolute contraindication in anaphylaxis.',
      'Never give the 1 mg/mL ampoule intravenously unless the child is in arrest or profound shock AND you are in a setting with continuous monitoring and infusion-pump dilution (1:10,000 or a 0.1–1 µg/kg/min infusion).',
      'Auto-injector choice is by weight band, not age: < 15 kg 150 µg; 15–30 kg 150 µg (300 µg may be preferred above 25 kg); > 30 kg 300 µg.',
    ],
  },
  {
    key: 'salbutamol-neb', name: 'Salbutamol nebulised — acute asthma', group: 'Bronchodilator', route: 'Nebulised',
    perKgDose: 0.1, perKgDayMax: 0.4, intervalH: 4, maxDoseMg: 5, maxDailyMg: 20,
    minAgeMonths: 0, minWeightKg: 2,
    concentrations: [
      { label: 'Nebule 2.5 mg / 2.5 mL', mg: 2.5, per: 2.5 },
      { label: 'Nebule 5 mg / 2.5 mL', mg: 5, per: 2.5 },
      { label: 'Nebuliser solution 5 mg / mL', mg: 5, per: 1 },
    ],
    renal: { egfr: 0, intervalH: 4, note: 'No renal adjustment.' },
    fixedDose: [
      { maxWeightKg: 25, mg: 2.5, label: '≤ 25 kg (or under 5 years): 2.5 mg' },
      { maxWeightKg: 999, mg: 5, label: '> 25 kg: 5 mg' },
    ],
    cautions: [
      'In acute severe or life-threatening asthma give three doses 20 minutes apart, then 4-hourly; drive the nebuliser with oxygen, not air, if the child is hypoxaemic.',
      'Check potassium — repeated beta-agonist dosing causes hypokalaemia.',
      'A fixed 2.5 mg / 5 mg weight-band dose is standard here; the mg/kg column is shown for completeness only.',
    ],
  },
  {
    key: 'prednisolone', name: 'Prednisolone', group: 'Corticosteroid', route: 'Oral',
    perKgDose: 1, perKgDayMax: 2, intervalH: 24, maxDoseMg: 40, maxDailyMg: 60,
    minAgeMonths: 0, minWeightKg: 2,
    concentrations: [
      { label: 'Oral solution 5 mg / 5 mL', mg: 5, per: 5 },
      { label: 'Oral solution 15 mg / 5 mL (Deltacortril Forte)', mg: 15, per: 5 },
      { label: 'Soluble tablet 5 mg', mg: 5, per: 1 },
    ],
    renal: { egfr: 0, intervalH: 24, note: 'No renal adjustment.' },
    cautions: [
      'Acute asthma: 1–2 mg/kg once daily for 3–5 days (max 40 mg) — no taper needed for courses under 2 weeks.',
      'Croup uses dexamethasone 0.15 mg/kg as a single dose, NOT prednisolone.',
      'The 5 mg/5 mL and 15 mg/5 mL solutions look similar and are a three-fold overdose trap.',
    ],
  },
  {
    key: 'midazolam-buccal', name: 'Midazolam buccal — convulsive status', group: 'Benzodiazepine', route: 'Buccal',
    perKgDose: 0.3, perKgDayMax: 0.3, intervalH: 24, maxDoseMg: 10, maxDailyMg: 10,
    minAgeMonths: 3, minWeightKg: 5,
    concentrations: [
      { label: 'Buccolam 2.5 mg / 0.5 mL (3–6 months)', mg: 2.5, per: 0.5 },
      { label: 'Buccolam 5 mg / 1 mL (6–12 months)', mg: 5, per: 1 },
      { label: 'Buccolam 7.5 mg / 1.5 mL (1–5 years)', mg: 7.5, per: 1.5 },
      { label: 'Buccolam 10 mg / 2 mL (5–10 years)', mg: 10, per: 2 },
    ],
    renal: { egfr: 0, intervalH: 24, note: 'No adjustment, but monitor for prolonged sedation.' },
    cautions: [
      'Single dose only. If seizures continue after 5–10 minutes, escalate per local status-epilepticus protocol (second benzodiazepine or levetiracetam/fosphenytoin) — do not simply repeat.',
      'Airway equipment and flumazenil awareness required; respiratory depression is dose-related.',
      'Weight bands are licensed — using a pure mg/kg volume across the prefilled syringe range introduces rounding error.',
    ],
  },
  {
    key: 'doxycycline', name: 'Doxycycline', group: 'Tetracycline', route: 'Oral',
    perKgDose: 2.2, perKgDayMax: 4.4, intervalH: 12, maxDoseMg: 100, maxDailyMg: 200,
    minAgeMonths: 0, minWeightKg: 3,
    concentrations: [
      { label: 'Capsule 100 mg', mg: 100, per: 1 },
      { label: 'Dispersible tablet 100 mg', mg: 100, per: 1 },
    ],
    renal: { egfr: 0, intervalH: 12, note: 'No renal adjustment — doxycycline is excreted non-renally, unlike older tetracyclines.' },
    cautions: [
      'AAP guidance (2015): short courses (≤ 21 days) of doxycycline are acceptable at ANY age — the tooth-staining signal belongs to older tetracyclines, not to doxycycline.',
      'It remains the drug of choice for Rocky Mountain spotted fever and anaplasmosis in children; delaying it while waiting for confirmation increases mortality.',
      'Take with a full glass of water, sit upright for 30 minutes, and avoid taking with milk, iron or antacids.',
    ],
  },
  {
    key: 'caffeine-citrate', name: 'Caffeine citrate — apnoea of prematurity', group: 'Methylxanthine', route: 'IV / oral',
    perKgDose: 5, perKgDayMax: 10, intervalH: 24, maxDoseMg: 60, maxDailyMg: 200,
    minAgeMonths: 0, minWeightKg: 0.5,
    concentrations: [
      { label: 'Caffeine citrate 20 mg / mL (= 10 mg/mL caffeine base)', mg: 20, per: 1 },
    ],
    renal: { egfr: 30, intervalH: 48, note: 'Immature renal clearance dominates in preterm infants — dose by post-menstrual age, not by eGFR, and monitor levels if apnoea persists.' },
    cautions: [
      'Loading dose 20 mg/kg caffeine citrate (= 10 mg/kg caffeine base), then 5 mg/kg/day maintenance (2.5 mg/kg/day base).',
      'The citrate-to-base factor of 2 is one of the most dangerous ambiguities in neonatal prescribing — always state which salt you mean.',
      'The mg/kg figure shown here is the MAINTENANCE dose of caffeine citrate, not the loading dose.',
    ],
  },
  {
    key: 'methotrexate', name: 'Methotrexate (BSA-dosed)', group: 'Antimetabolite / DMARD', route: 'Oral / SC / IV',
    perM2Dose: 15, perKgDayMax: null, intervalH: 168, maxDoseMg: 25, maxDailyMg: 25,
    minAgeMonths: 6, minWeightKg: 5, weeklyOnly: true,
    concentrations: [
      { label: 'Prefilled pen 25 mg / mL', mg: 25, per: 1 },
      { label: 'Oral tablet 2.5 mg', mg: 2.5, per: 1 },
      { label: 'Injection 25 mg / mL', mg: 25, per: 1 },
    ],
    renal: { egfr: 60, intervalH: 168, note: 'eGFR < 60 mL/min/1.73 m² — withhold and seek specialist advice; methotrexate is renally cleared and accumulates to marrow-toxic levels.' },
    cautions: [
      'ONCE WEEKLY ONLY for juvenile idiopathic arthritis and psoriasis. Daily dosing is a recurring and often fatal prescribing error — the prescription must literally read "once weekly".',
      'Give folic acid on a different day of the week as prescribed.',
      'Never co-prescribe trimethoprim/sulfamethoxazole therapeutically without haematology advice — additive antifolate toxicity.',
      'Check FBC, U&E and LFTs before each dose escalation.',
    ],
  },
  {
    key: 'aspirin', name: 'Aspirin (antipyretic use)', group: 'Salicylate — PAEDIATRIC HARD STOP', route: 'Oral',
    perKgDose: 0, perKgDayMax: 0, intervalH: 24, maxDoseMg: 0, maxDailyMg: 0,
    minAgeMonths: 192, minWeightKg: 50, hardStop: true,
    concentrations: [
      { label: 'Tablet 75 mg (antiplatelet)', mg: 75, per: 1 },
      { label: 'Dispersible tablet 300 mg', mg: 300, per: 1 },
    ],
    renal: { egfr: 0, intervalH: 24, note: 'Not applicable — do not use as an antipyretic in children.' },
    cautions: [
      'Aspirin must NOT be used as an antipyretic or analgesic below 16 years of age: Reye syndrome (acute encephalopathy with hepatic steatosis) follows salicylate use during viral illness.',
      'The single exception is specialist anti-inflammatory or antiplatelet use — for example 3–5 mg/kg/day in Kawasaki disease, or post-cardiac-surgery antiplatelet prophylaxis — under paediatric cardiology/rheumatology direction.',
      'This entry exists in the calculator deliberately, to show that a dosing engine must be able to refuse a dose and not merely compute one.',
    ],
  },
];

/* ---------------------------------------------------------- dose computation */

function syringeIncrement(mL) {
  if (mL < 1) return 0.05;
  if (mL < 5) return 0.1;
  if (mL < 10) return 0.2;
  return 0.5;
}

function computeDose(drug, ctx) {
  const fixed = (drug.fixedDose ?? []).find((f) => ctx.weightKg <= f.maxWeightKg);
  const raw = drug.perM2Dose
    ? drug.perM2Dose * Math.min(ctx.bsaMosteller, BSA_CAP_M2)
    : drug.perKgDose * ctx.weightKg;
  const capped = Math.min(raw, drug.maxDoseMg);
  const cappedBy = capped < raw ? 'per-dose ceiling' : fixed ? 'fixed weight band' : 'mg/kg';
  const doseMg = fixed && !drug.perM2Dose ? Math.min(fixed.mg, drug.maxDoseMg) : capped;
  const dosesPerDay = Math.max(1, Math.round(24 / drug.intervalH));
  const naiveDaily = doseMg * dosesPerDay;
  const dailyCeiling = Math.min(
    drug.maxDailyMg,
    drug.perKgDayMax ? drug.perKgDayMax * ctx.weightKg : drug.maxDailyMg,
  );
  const dailyMg = Math.min(naiveDaily, dailyCeiling);
  const effectiveDoses = dailyMg > 0 ? dailyMg / doseMg : 0;
  const conc = ctx.conc;
  const volume = conc.mg > 0 ? (doseMg / conc.mg) * conc.per : 0;
  const inc = syringeIncrement(volume);
  const rounded = Math.round(volume / inc) * inc;
  const delivered = conc.mg > 0 ? (rounded / conc.per) * conc.mg : 0;
  return {
    fixed, raw, doseMg, cappedBy, dosesPerDay, naiveDaily, dailyCeiling, dailyMg,
    effectiveDoses, volume, increment: inc, rounded, delivered,
    deliveredPerKg: ctx.weightKg > 0 ? delivered / ctx.weightKg : 0,
    roundingErrorPct: volume > 0 ? ((rounded - volume) / volume) * 100 : 0,
  };
}

function safetyChecks(drug, ctx, d, rxMg) {
  const out = [];
  if (drug.hardStop) {
    out.push({
      level: 'crit',
      title: 'HARD STOP — do not dose in this age group',
      detail: drug.cautions[0],
    });
    return out;
  }
  if (ctx.ageMonths < drug.minAgeMonths) {
    out.push({
      level: 'crit',
      title: `Licensed from ${drug.minAgeMonths} months of age`,
      detail: `This child is ${ctx.ageMonths < 12 ? `${ctx.ageMonths} month(s)` : `${f1(ctx.ageMonths / 12)} year(s)`} old. Do not use ${drug.name} without specialist paediatric advice.`,
    });
  }
  if (ctx.weightKg < drug.minWeightKg) {
    out.push({
      level: 'crit',
      title: `Minimum weight ${drug.minWeightKg} kg`,
      detail: `Actual weight ${f2(ctx.weightKg)} kg is below the licensed minimum for ${drug.name}.`,
    });
  }
  if (ctx.correctedWeeks < 4 && ctx.gaWeeks < 37) {
    out.push({
      level: 'warn',
      title: 'Corrected age under 4 weeks (ex-preterm infant)',
      detail: `Postnatal age ${f1(ctx.ageMonths * WEEKS_PER_MONTH)} weeks, corrected ${f1(ctx.correctedWeeks)} weeks at ${ctx.gaWeeks} weeks gestation. Renal and hepatic immaturity dominate: use the neonatal schedule and dose by post-menstrual age.`,
    });
  }
  if (d.raw > drug.maxDoseMg + 1e-9) {
    out.push({
      level: 'warn',
      title: 'Per-dose ceiling applied',
      detail: `Weight-based calculation gives ${f1(d.raw)} mg, above the ${drug.maxDoseMg} mg single-dose ceiling. Dose capped at ${f1(d.doseMg)} mg (${f2(d.doseMg / ctx.weightKg)} mg/kg actually delivered).`,
    });
  }
  if (d.naiveDaily > d.dailyCeiling + 1e-9) {
    out.push({
      level: 'warn',
      title: 'Daily ceiling applied',
      detail: `${d.dosesPerDay} doses of ${f1(d.doseMg)} mg = ${f1(d.naiveDaily)} mg/day exceeds the ${f1(d.dailyCeiling)} mg/day ceiling (the lower of ${drug.maxDailyMg} mg and ${drug.perKgDayMax ?? '—'} mg/kg/day). Effective schedule is ${f2(d.effectiveDoses)} doses per 24 h.`,
    });
  }
  if (ctx.egfr > 0 && drug.renal && drug.renal.egfr > 0 && ctx.egfr < drug.renal.egfr) {
    out.push({ level: 'warn', title: 'Renal dose adjustment required', detail: drug.renal.note });
  }
  if (Math.abs(d.roundingErrorPct) > 5) {
    out.push({
      level: 'warn',
      title: `Rounding error ${f1(d.roundingErrorPct)} % exceeds 5 %`,
      detail: `Exact volume ${f3(d.volume)} mL cannot be measured on a ${d.increment} mL-increment syringe. Consider a different strength: at ${f1(d.volume / Math.max(d.increment, 0.001))} increments the error is material.`,
    });
  }
  if (drug.weeklyOnly) {
    out.push({
      level: 'crit',
      title: 'WEEKLY ONLY — daily dosing is a fatal error',
      detail: `${drug.name} for this indication is given once every 7 days (interval ${drug.intervalH} h). A daily repeat prescription has caused repeated paediatric deaths; the prescription must state the day of the week.`,
    });
  }
  if (rxMg > 0) {
    const ratio = rxMg / d.doseMg;
    const tol = 0.05;
    if (Math.abs(ratio - 10) < tol * 10) {
      out.push({ level: 'crit', title: 'Probable decimal-point (×10) error', detail: `The prescribed ${f2(rxMg)} mg is within 5 % of exactly ten times the calculated ${f2(d.doseMg)} mg. Verify the calculation before administration.` });
    } else if (Math.abs(ratio - 0.1) < tol) {
      out.push({ level: 'crit', title: 'Probable decimal-point (÷10) error', detail: `The prescribed ${f2(rxMg)} mg is within 5 % of one tenth of the calculated ${f2(d.doseMg)} mg — likely to be sub-therapeutic.` });
    } else if (ratio > 1.2) {
      out.push({ level: 'crit', title: `Prescribed dose is ${f2(ratio)}× the calculated dose`, detail: `${f2(rxMg)} mg prescribed vs ${f2(d.doseMg)} mg calculated (${f2(d.doseMg / ctx.weightKg)} mg/kg). Do not administer until reconciled.` });
    } else if (ratio < 0.8) {
      out.push({ level: 'warn', title: `Prescribed dose is only ${f2(ratio * 100)} % of the calculated dose`, detail: `${f2(rxMg)} mg prescribed vs ${f2(d.doseMg)} mg calculated. Under-dosing drives treatment failure and resistance.` });
    } else {
      out.push({ level: 'ok', title: 'Prescribed dose reconciles with the calculation', detail: `${f2(rxMg)} mg vs ${f2(d.doseMg)} mg calculated (${f2((ratio - 1) * 100)} % deviation).` });
    }
  }
  if (drug.group.includes('NSAID') && ctx.egfr > 0 && ctx.egfr < 60) {
    out.push({ level: 'warn', title: 'NSAID with reduced eGFR', detail: 'Avoid NSAIDs where eGFR is below 60 mL/min/1.73 m² or the child is volume-depleted; nephrotoxicity risk rises sharply when combined with an ACE inhibitor and a diuretic.' });
  }
  if (out.length === 0) out.push({ level: 'ok', title: 'No safety rule triggered', detail: 'Dose is within the licensed per-dose, per-day and per-kg limits for this age and weight, and renal function does not require an adjustment.' });
  return out;
}

/* ---------------------------------------------------------------- component */

const DEMO_CHILD = {
  ageMonths: 26, sex: 'M', weightKg: 12.4, heightCm: 88, gaWeeks: 33,
  scrUmol: 34, drugKey: 'paracetamol', concIndex: 0,
};

const PRESETS = [
  { key: 'toddler', label: '26-month ex-33-week boy, 12.4 kg', patch: {} },
  {
    key: 'neonate', label: '9-day-old ex-29-week girl, 2.6 kg (NICU)',
    patch: { ageMonths: 0.3, sex: 'F', weightKg: 2.6, heightCm: 38, gaWeeks: 29, scrUmol: 62, drugKey: 'gentamicin', concIndex: 1 },
  },
  {
    key: 'school', label: '8-year-old girl, 26 kg, reduced renal function',
    patch: { ageMonths: 96, sex: 'F', weightKg: 26, heightCm: 128, gaWeeks: 39, scrUmol: 132, drugKey: 'amoxicillin', concIndex: 2 },
  },
  {
    key: 'teen', label: '14-year-old boy, 58 kg — BSA-dosed methotrexate',
    patch: { ageMonths: 168, sex: 'M', weightKg: 58, heightCm: 168, gaWeeks: 40, scrUmol: 66, drugKey: 'methotrexate', concIndex: 2 },
  },
];

export default function PediatricDosageSafety() {
  const { isDoctor } = useRole();
  const [child, setChild] = useState(DEMO_CHILD);
  const [presetKey, setPresetKey] = useState('toddler');
  const [rxText, setRxText] = useState('');

  const drug = useMemo(() => DRUGS.find((d) => d.key === child.drugKey) ?? DRUGS[0], [child.drugKey]);

  const ctx = useMemo(() => {
    const bsaM = bsaMosteller(child.heightCm, child.weightKg);
    const egfr = schwartz(child.heightCm, child.scrUmol);
    const postnatalWeeks = child.ageMonths * WEEKS_PER_MONTH;
    const correctedWeeks = postnatalWeeks - Math.max(0, 40 - child.gaWeeks);
    return {
      ageMonths: child.ageMonths,
      sex: child.sex,
      weightKg: child.weightKg,
      heightCm: child.heightCm,
      gaWeeks: child.gaWeeks,
      scrUmol: child.scrUmol,
      bsaMosteller: bsaM,
      bsaHaycock: bsaHaycock(child.heightCm, child.weightKg),
      bsaDuBois: bsaDuBois(child.heightCm, child.weightKg),
      egfr,
      postnatalWeeks,
      correctedWeeks,
      median: medianWeight(child.ageMonths, child.sex),
      conc: drug.concentrations[clamp(child.concIndex, 0, drug.concentrations.length - 1)],
    };
  }, [child, drug]);

  const dose = useMemo(() => computeDose(drug, ctx), [drug, ctx]);

  /** Weakest and strongest product strengths, used for the concentration-trap panel. */
  const strengthSpread = useMemo(() => {
    const withDensity = drug.concentrations.map((c) => ({ ...c, density: c.mg / c.per }));
    const weakest = withDensity.reduce((a, x) => (x.density < a.density ? x : a), withDensity[0]);
    const strongest = withDensity.reduce((a, x) => (x.density > a.density ? x : a), withDensity[0]);
    const volFor = (c) => (c.mg > 0 ? (dose.doseMg / c.mg) * c.per : 0);
    return { weakest, strongest, weakestVol: volFor(weakest), strongestVol: volFor(strongest), rows: withDensity, volFor };
  }, [drug, dose.doseMg]);

  const rxMg = Number(rxText);
  const rxValid = Number.isFinite(rxMg) && rxMg > 0;
  const checks = useMemo(
    () => safetyChecks(drug, ctx, dose, rxValid ? rxMg : 0),
    [drug, ctx, dose, rxValid, rxMg],
  );

  const worst = checks.some((c) => c.level === 'crit') ? 'crit' : checks.some((c) => c.level === 'warn') ? 'warn' : 'ok';
  const pctMedian = ctx.median > 0 ? (ctx.weightKg / ctx.median) * 100 : 0;
  const nutritionBand = pctMedian < 70 ? 'Severe underweight' : pctMedian < 80 ? 'Moderate underweight' : pctMedian < 90 ? 'Mild underweight' : pctMedian <= 110 ? 'Within reference range' : 'Above the 50th percentile';
  const nutritionTone = pctMedian < 70 ? 'crit' : pctMedian < 90 ? 'warn' : 'ok';
  const weightEstimates = [
    { key: 'actual', name: 'Measured weight', value: ctx.weightKg, note: 'Always use a measured weight where one exists.' },
    { key: 'apls', name: 'APLS formula', value: apWeight(ctx.ageMonths), note: ctx.ageMonths < 12 ? '0.5 × age(months) + 4' : ctx.ageMonths / 12 <= 5 ? '2 × (age + 4)' : '3 × (age + 4)' },
    { key: 'pawper', name: 'Advanced PAWPER', value: pawperWeight(ctx.ageMonths), note: '3 × age(years) + 7' },
  ];
  const ladder = [-0.2, -0.1, 0, 0.1, 0.2].map((delta) => {
    const w = ctx.weightKg * (1 + delta);
    const d = computeDose(drug, { ...ctx, weightKg: w, bsaMosteller: bsaMosteller(ctx.heightCm, w) });
    return { delta, w, doseMg: d.doseMg, volume: d.volume };
  });

  function applyPreset(key) {
    const p = PRESETS.find((x) => x.key === key);
    if (!p) return;
    setPresetKey(key);
    setChild({ ...DEMO_CHILD, ...p.patch });
    setRxText('');
  }

  const set = (k) => (e) => setChild({ ...child, [k]: Number(e.target.value) });

  return (
    <PageShell
      kicker="Paediatric safety"
      title="Paediatric Dosage Safety & Error-Trapping Calculator"
      doctorLead={`Child: ${f1(ctx.ageMonths)} months (${ctx.sex === 'F' ? 'female' : 'male'}), ${f2(ctx.weightKg)} kg, ${child.heightCm} cm, born at ${child.gaWeeks} weeks → corrected age ${f1(Math.max(0, ctx.correctedWeeks))} weeks. BSA Mosteller ${f3(ctx.bsaMosteller)} m², Haycock ${f3(ctx.bsaHaycock)} m², Du Bois ${f3(ctx.bsaDuBois)} m². Bedside Schwartz eGFR ${f1(ctx.egfr)} mL/min/1.73 m² (SCr ${child.scrUmol} µmol/L = ${f2(child.scrUmol / UMOL_PER_MGDL)} mg/dL). Weight-for-age ${f1(pctMedian)} % of the WHO 50th percentile (${nutritionBand}). Selected agent: ${drug.name} — calculated dose ${f2(dose.doseMg)} mg (${f2(dose.doseMg / Math.max(ctx.weightKg, 0.001))} mg/kg), ${f3(dose.volume)} mL of ${ctx.conc.label}, rounded to ${f2(dose.rounded)} mL on a ${dose.increment} mL syringe, delivering ${f2(dose.deliveredPerKg)} mg/kg.`}
      patientLead={`For a child weighing ${f1(ctx.weightKg)} kg, the dose of ${drug.name} works out at ${f1(dose.doseMg)} mg, which is ${f1(dose.rounded)} mL of the ${ctx.conc.label}. Give it every ${drug.intervalH} hour${drug.intervalH === 1 ? '' : 's'}, no more than ${f1(dose.effectiveDoses)} times in 24 hours. Always measure with an oral syringe, never a kitchen spoon. This page is a training tool with demonstration numbers — always follow the dose written on your child's own prescription label.`}
      guidance={`Three habits prevent almost every paediatric dosing error: (1) weigh the child and dose from the measured weight, never an estimate; (2) check the strength printed on the bottle you actually have — the same medicine comes as 120 mg/5 mL and 250 mg/5 mL; (3) use an oral syringe and read the number back to the pharmacist. If anything about the dose looks wrong, stop and ask before giving it.`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => applyPreset(p.key)}
              className={`rounded-lg border px-3 py-1.5 text-[11px] transition ${presetKey === p.key
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-600/70 bg-slate-800/60 text-slate-300 hover:border-slate-500'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard
          label="Dose per administration"
          value={drug.hardStop ? 'REFUSED' : f1(dose.doseMg)}
          unit={drug.hardStop ? undefined : 'mg'}
          tone={drug.hardStop ? 'crit' : worst === 'crit' ? 'crit' : 'info'}
          ci={isDoctor && !drug.hardStop ? `${f2(dose.doseMg / Math.max(ctx.weightKg, 0.001))} mg/kg · basis: ${dose.cappedBy}` : undefined}
          doctorNote={!drug.hardStop ? `${f3(dose.volume)} mL of ${ctx.conc.label} → ${f2(dose.rounded)} mL measurable` : 'This agent is contraindicated as an antipyretic below 16 years.'}
          patientNote={drug.hardStop ? 'Do not give this medicine to a child.' : `Give ${f1(dose.rounded)} mL every ${drug.intervalH} hours.`}
        />
        <StatCard
          label="24-hour total"
          value={drug.hardStop ? '—' : f1(dose.dailyMg)}
          unit={drug.hardStop ? undefined : 'mg'}
          tone={drug.hardStop ? 'crit' : dose.naiveDaily > dose.dailyCeiling ? 'warn' : 'ok'}
          ci={isDoctor && !drug.hardStop ? `ceiling ${f1(dose.dailyCeiling)} mg (${dose.dosesPerDay} × ${f1(dose.doseMg)} would be ${f1(dose.naiveDaily)})` : undefined}
          doctorNote={!drug.hardStop ? `${f2(dose.effectiveDoses)} effective doses / 24 h · ${f1(dose.dailyMg / Math.max(ctx.weightKg, 0.001))} mg/kg/day` : undefined}
          patientNote={drug.hardStop ? undefined : `No more than ${f1(dose.effectiveDoses)} doses in 24 hours.`}
        />
        <StatCard
          label="Kidney function (Schwartz)"
          value={f1(ctx.egfr)}
          unit="mL/min/1.73 m²"
          tone={ctx.egfr < 30 ? 'crit' : ctx.egfr < 60 ? 'warn' : 'ok'}
          ci={isDoctor ? '0.413 × height(cm) ÷ SCr(mg/dL)' : undefined}
          doctorNote={`SCr ${child.scrUmol} µmol/L · height ${child.heightCm} cm`}
          patientNote={ctx.egfr < 60 ? 'Kidney function is reduced, so some medicines need a lower dose or a longer gap between doses.' : 'Kidney function looks normal for a child of this height.'}
        />
        <StatCard
          label="Weight-for-age"
          value={f1(pctMedian)}
          unit="% of median"
          tone={nutritionTone}
          ci={isDoctor ? `WHO 50th percentile ${f2(ctx.median)} kg at ${f1(ctx.ageMonths)} months (interpolated reference)` : undefined}
          doctorNote={nutritionBand}
          patientNote={`Your child's weight is ${pctMedian >= 90 && pctMedian <= 110 ? 'where we would expect' : 'a little different from what we expect'} for their age.`}
        />
      </Grid>

      <SectionCard
        title="Child parameters"
        subtitle="Everything below recalculates live — the corrected age, growth position and every dose"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1 text-[11px] text-slate-400">
            Age (months) — {f1(ctx.ageMonths)} mo = {f2(ctx.ageMonths / 12)} y
            <input type="range" min="0.3" max="216" step="0.5" value={ctx.ageMonths} onChange={set('ageMonths')} className="w-full accent-emerald-400" />
          </label>
          <label className="space-y-1 text-[11px] text-slate-400">
            Weight (kg)
            <input type="range" min="0.5" max="90" step="0.1" value={ctx.weightKg} onChange={set('weightKg')} className="w-full accent-emerald-400" />
            <span className="block text-xs tabular-nums text-emerald-200">{f2(ctx.weightKg)} kg</span>
          </label>
          <label className="space-y-1 text-[11px] text-slate-400">
            Height / length (cm)
            <input type="range" min="30" max="185" step="1" value={ctx.heightCm} onChange={set('heightCm')} className="w-full accent-emerald-400" />
            <span className="block text-xs tabular-nums text-emerald-200">{child.heightCm} cm</span>
          </label>
          <label className="space-y-1 text-[11px] text-slate-400">
            Gestational age at birth (weeks)
            <input type="range" min="23" max="42" step="1" value={ctx.gaWeeks} onChange={set('gaWeeks')} className="w-full accent-cyan-400" />
            <span className="block text-xs tabular-nums text-cyan-200">{child.gaWeeks} weeks {child.gaWeeks < 37 ? '(preterm)' : '(term)'}</span>
          </label>
          <label className="space-y-1 text-[11px] text-slate-400">
            Serum creatinine (µmol/L)
            <input type="range" min="10" max="400" step="1" value={ctx.scrUmol} onChange={set('scrUmol')} className="w-full accent-cyan-400" />
            <span className="block text-xs tabular-nums text-cyan-200">{child.scrUmol} µmol/L = {f2(child.scrUmol / UMOL_PER_MGDL)} mg/dL</span>
          </label>
          <label className="space-y-1 text-[11px] text-slate-400">
            Sex
            <select
              value={child.sex}
              onChange={(e) => setChild({ ...child, sex: e.target.value })}
              className="w-full rounded-lg border border-slate-600/70 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
            >
              <option value="M">Male</option>
              <option value="F">Female</option>
            </select>
          </label>
          <label className="space-y-1 text-[11px] text-slate-400 md:col-span-2">
            Medicine
            <select
              value={drug.key}
              onChange={(e) => setChild({ ...child, drugKey: e.target.value, concIndex: 0 })}
              className="w-full rounded-lg border border-slate-600/70 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
            >
              {DRUGS.map((d) => (
                <option key={d.key} value={d.key}>{d.name} — {d.group}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-[11px] text-slate-400 md:col-span-2">
            Product strength in hand
            <select
              value={clamp(child.concIndex, 0, drug.concentrations.length - 1)}
              onChange={(e) => setChild({ ...child, concIndex: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-600/70 bg-slate-900 px-2 py-1.5 text-xs text-slate-200"
            >
              {drug.concentrations.map((c, i) => (
                <option key={c.label} value={i}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-[11px] text-slate-400 md:col-span-2">
            Dose written on the prescription (mg) — optional independent check
            <input
              type="number"
              min="0"
              step="0.01"
              value={rxText}
              onChange={(e) => setRxText(e.target.value)}
              placeholder="e.g. 180"
              className="w-full rounded-lg border border-slate-600/70 bg-slate-900 px-2 py-1.5 text-xs tabular-nums text-slate-200"
            />
          </label>
        </div>
        <div className="grid gap-3 text-[11px] text-slate-400 md:grid-cols-3">
          <div>Corrected age = {f1(ctx.postnatalWeeks)} postnatal weeks − {Math.max(0, 40 - child.gaWeeks)} weeks of prematurity = {f1(Math.max(0, ctx.correctedWeeks))} weeks{child.gaWeeks >= 37 ? ' (term infant — no correction needed)' : ''}.</div>
          <div>Correction is applied up to 2 years of chronological age for growth and developmental milestones, but drug dosing uses CHRONOLOGICAL age with renal maturation taken into account.</div>
          <div>BSA used for mg/m² agents is Mosteller {f3(ctx.bsaMosteller)} m², capped at {BSA_CAP_M2.toFixed(1)} m² so that an adult-strength chemotherapy dose cannot leak into a large adolescent.</div>
        </div>
      </SectionCard>

      {drug.hardStop ? (
        <SectionCard
          title="Dose refused"
          subtitle="A dosing engine must be able to say no"
          right={<StatusBadge level="crit" doctor="CONTRAINDICATED < 16 y" patient="Do not use this medicine" />}
        >
          <div className="space-y-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm leading-relaxed text-rose-100">
            {drug.cautions.map((c) => (
              <p key={c}>{c}</p>
            ))}
          </div>
        </SectionCard>
      ) : null}

      {!drug.hardStop ? (
      <SectionCard
        title="Dose arithmetic, shown step by step"
        subtitle="Deliberately long-hand so a pharmacist or nurse can verify it without trusting the tool"
        right={<StatusBadge level={worst} doctor={`${checks.length} check(s) run`} patient={worst === 'ok' ? 'Looks correct' : 'Needs a check'} />}
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-slate-700/60 bg-slate-950/50 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
            <div>{drug.name} · {drug.route} · {drug.group}</div>
            <div className="border-t border-slate-700/60 pt-2">
              {drug.perM2Dose
                ? `${drug.perM2Dose} mg/m² × ${f3(Math.min(ctx.bsaMosteller, BSA_CAP_M2))} m² = ${f2(dose.raw)} mg`
                : drug.fixed && dose.fixed
                  ? `Fixed weight band: ${dose.fixed.label}`
                  : `${drug.perKgDose} mg/kg × ${f2(ctx.weightKg)} kg = ${f2(dose.raw)} mg`}
            </div>
            <div>per-dose ceiling {drug.maxDoseMg} mg → dose = {f2(dose.doseMg)} mg ({dose.cappedBy})</div>
            <div>interval q{drug.intervalH}h → {dose.dosesPerDay} doses / 24 h</div>
            <div>daily ceiling = min({drug.maxDailyMg} mg, {drug.perKgDayMax ?? '—'} mg/kg × {f2(ctx.weightKg)} kg) = {f1(dose.dailyCeiling)} mg</div>
            <div>naive daily = {dose.dosesPerDay} × {f2(dose.doseMg)} = {f1(dose.naiveDaily)} mg → scheduled daily = {f1(dose.dailyMg)} mg</div>
            <div className="border-t border-slate-700/60 pt-2">
              volume = {f2(dose.doseMg)} mg ÷ {ctx.conc.mg} mg × {ctx.conc.per} mL = {f3(dose.volume)} mL
            </div>
            <div>syringe increment {dose.increment} mL → drawn = {f2(dose.rounded)} mL</div>
            <div>delivered = {f2(dose.rounded)} mL × ({ctx.conc.mg} mg / {ctx.conc.per} mL) = {f2(dose.delivered)} mg = {f2(dose.deliveredPerKg)} mg/kg</div>
            <div>rounding error = {f1(dose.roundingErrorPct)} %</div>
          </div>
          <div className="space-y-3">
            <Bar value={clamp(dose.doseMg / drug.maxDoseMg, 0, 1)} tone={dose.doseMg / drug.maxDoseMg > 0.9 ? 'warn' : 'info'} label={`Per-dose head-room: ${f1(dose.doseMg)} of ${drug.maxDoseMg} mg ceiling`} />
            <Bar value={clamp(dose.dailyMg / Math.max(dose.dailyCeiling, 0.001), 0, 1)} tone={dose.dailyMg / Math.max(dose.dailyCeiling, 0.001) > 0.9 ? 'warn' : 'ok'} label={`Daily head-room: ${f1(dose.dailyMg)} of ${f1(dose.dailyCeiling)} mg ceiling`} />
            <Bar value={clamp(dose.dailyMg / Math.max(ctx.weightKg, 0.001) / (drug.perKgDayMax ?? dose.dailyMg / Math.max(ctx.weightKg, 0.001)), 0, 1)} tone="info" label={`mg/kg/day: ${f1(dose.dailyMg / Math.max(ctx.weightKg, 0.001))} of ${drug.perKgDayMax ?? '—'} mg/kg/day`} />
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              {drug.scheduleNote ?? `Administer every ${drug.intervalH} hour(s), maximum ${f1(dose.effectiveDoses)} doses in 24 hours.`}
            </div>
          </div>
        </div>
      </SectionCard>
      ) : null}

      <SectionCard
        title="Safety engine — rules fired"
        subtitle="Each rule is evaluated against this child, this medicine and this product strength"
      >
        <div className="space-y-2">
          {checks.map((c) => {
            const tone = c.level === 'crit'
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-100'
              : c.level === 'warn'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100';
            return (
              <div key={c.title} className={`rounded-lg border p-3 ${tone}`}>
                <div className="text-xs font-medium">{c.level === 'crit' ? '✖ ' : c.level === 'warn' ? '⚠ ' : '✓ '}{c.title}</div>
                <div className="mt-1 text-[11px] leading-relaxed opacity-90">{c.detail}</div>
              </div>
            );
          })}
        </div>
        <DataTable
          caption="Dose sensitivity to a wrong weight — the same drug at −20 % to +20 % of the measured weight"
          columns={[
            { key: 'scenario', label: 'Weight scenario' },
            { key: 'w', label: 'Weight (kg)', align: 'right' },
            { key: 'dose', label: 'Dose (mg)', align: 'right' },
            { key: 'vol', label: 'Volume (mL)', align: 'right' },
            { key: 'dev', label: 'Deviation from correct dose', align: 'right' },
          ]}
          rows={ladder.map((r) => ({
            key: r.delta,
            scenario: r.delta === 0 ? 'Measured weight (correct)' : r.delta > 0 ? `+${Math.round(r.delta * 100)} %` : `${Math.round(r.delta * 100)} %`,
            w: f2(r.w),
            dose: drug.hardStop ? '—' : f1(r.doseMg),
            vol: drug.hardStop ? '—' : f2(r.volume),
            dev: drug.hardStop || dose.doseMg === 0 ? '—' : `${r.delta === 0 ? '0' : (r.delta > 0 ? '+' : '') + f1(((r.doseMg - dose.doseMg) / dose.doseMg) * 100)} %`,
          }))}
        />
      </SectionCard>

      <SectionCard
        title="Wrong-concentration trap"
        subtitle="The same dose in milligrams requires a different volume for every product strength — this is where most oral paediatric errors happen"
      >
        <DataTable
          columns={[
            { key: 'product', label: 'Product in hand' },
            { key: 'strength', label: 'Strength', align: 'right' },
            { key: 'vol', label: `Volume for ${f1(drug.hardStop ? 0 : dose.doseMg)} mg`, align: 'right' },
            { key: 'drawn', label: 'Measurable volume', align: 'right' },
            { key: 'ratio', label: '× vs weakest', align: 'right' },
            { key: 'flag', label: '' },
          ]}
          rows={strengthSpread.rows.map((c, i) => {
            const vol = strengthSpread.volFor(c);
            return {
              key: c.label,
              product: c.label,
              strength: `${c.mg} mg / ${c.per} mL`,
              vol: `${f2(vol)} mL`,
              drawn: `${f2(Math.round(vol / syringeIncrement(vol)) * syringeIncrement(vol))} mL`,
              ratio: `×${f2(c.density / strengthSpread.weakest.density)}`,
              flag: i === clamp(child.concIndex, 0, drug.concentrations.length - 1) ? '◀ selected' : '',
            };
          })}
        />
        <p className="text-[11px] leading-relaxed text-slate-500">
          {drug.hardStop
            ? 'No volume is calculated for a refused prescription.'
            : `For the same ${f1(dose.doseMg)} mg dose the strongest product (${strengthSpread.strongest.label}) needs ${f2(strengthSpread.strongestVol)} mL and the weakest (${strengthSpread.weakest.label}) needs ${f2(strengthSpread.weakestVol)} mL — a ${strengthSpread.weakest.density > 0 ? f1(strengthSpread.strongest.density / strengthSpread.weakest.density) : '—'}-fold volume difference. Hand the caregiver the wrong bottle and the child receives a multiple of the intended dose, so the strength must appear on the label alongside the volume.`}
        </p>
      </SectionCard>

      <SectionCard
        title="Resuscitation-room weight estimates"
        subtitle="When a child cannot be weighed, these formulas are used — and every one of them is wrong by some amount"
      >
        <DataTable
          columns={[
            { key: 'method', label: 'Method' },
            { key: 'formula', label: 'Formula applied' },
            { key: 'est', label: 'Estimate (kg)', align: 'right' },
            { key: 'err', label: 'Error vs measured', align: 'right' },
            { key: 'doseAtEst', label: `${drug.name} dose from that estimate (mg)`, align: 'right' },
          ]}
          rows={weightEstimates.map((w) => ({
            key: w.key,
            method: w.name,
            formula: w.note,
            est: f2(w.value),
            err: w.key === 'actual' ? '—' : `${w.value >= ctx.weightKg ? '+' : ''}${f1(pctErr(w.value, ctx.weightKg))} %`,
            doseAtEst: drug.hardStop ? '—' : f1(computeDose(drug, { ...ctx, weightKg: w.value, bsaMosteller: bsaMosteller(ctx.heightCm, w.value) }).doseMg),
          }))}
        />
        <p className="text-[11px] leading-relaxed text-slate-500">
          Age-based formulas systematically under-estimate weight in modern paediatric populations, and both APLS and
          PAWPER fail outside their validated age ranges (APLS 1–12 years, PAWPER 1–15 years). Tape-based systems
          (Broselow) are more accurate but require the correct colour zone. Where a measured weight is obtainable,
          always use it — and re-weigh after any resuscitation fluid.
        </p>
      </SectionCard>

      <SectionCard
        title="Body-surface-area dosing versus weight dosing"
        subtitle="Why mg/m² chemotherapy and mg/kg antibiotics are not interchangeable in a small child"
      >
        <DataTable
          columns={[
            { key: 'formula', label: 'BSA formula' },
            { key: 'expression', label: 'Expression' },
            { key: 'bsa', label: 'Result (m²)', align: 'right' },
            { key: 'at15', label: 'At 15 mg/m² (mg)', align: 'right' },
          ]}
          rows={[
            { key: 'm', formula: 'Mosteller', expression: '√(height_cm × weight_kg ÷ 3600)', bsa: f3(ctx.bsaMosteller), at15: f1(15 * ctx.bsaMosteller) },
            { key: 'h', formula: 'Haycock', expression: '0.024265 × height^0.3964 × weight^0.5378', bsa: f3(ctx.bsaHaycock), at15: f1(15 * ctx.bsaHaycock) },
            { key: 'd', formula: 'Du Bois', expression: '0.007184 × height^0.725 × weight^0.425', bsa: f3(ctx.bsaDuBois), at15: f1(15 * ctx.bsaDuBois) },
            { key: 'w', formula: 'Naive weight scaling', expression: '15 mg/m² × 0.7 × weight^0.65 (illustrative)', bsa: '—', at15: f1(15 * 0.7 * (ctx.weightKg ** 0.65)) },
          ]}
        />
        <p className="text-[11px] leading-relaxed text-slate-500">
          The three validated BSA formulas agree to within {f2(Math.abs(ctx.bsaDuBois - ctx.bsaMosteller) * 100)}–{f2(Math.abs(ctx.bsaHaycock - ctx.bsaMosteller) * 100)} % here, but in infants they diverge
          more widely and BSA-based dosing tends to over-expose small children relative to adults, because surface-area-to-mass
          ratio is highest in infancy. Paediatric oncology protocols therefore specify the formula and cap the BSA — this
          calculator caps at {BSA_CAP_M2.toFixed(1)} m².
        </p>
      </SectionCard>

      <SectionCard
        title="Prescription preview"
        subtitle="What this engine would print — the human still signs it"
      >
        <div className="space-y-3 rounded-lg border border-slate-700/60 bg-slate-950/60 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-700/60 pb-2">
            <span className="text-sm font-medium text-slate-100">
              {drug.hardStop ? `${drug.name} — PRESCRIBING REFUSED` : drug.name}
            </span>
            <span className="text-[11px] text-slate-500">{SCROLL_DEMO_TIME}</span>
          </div>
          <div className="grid gap-2 text-[11px] text-slate-300 md:grid-cols-2">
            <div>Patient: {f1(ctx.ageMonths)} months, {ctx.sex === 'F' ? 'female' : 'male'}, {f2(ctx.weightKg)} kg, {child.heightCm} cm, GA {child.gaWeeks} weeks</div>
            <div>Corrected age: {f1(Math.max(0, ctx.correctedWeeks))} weeks · eGFR (Schwartz): {f1(ctx.egfr)} mL/min/1.73 m²</div>
            <div>
              {drug.hardStop
                ? 'Contraindicated below 16 years for this indication — see Reye syndrome warning.'
                : `Dose: ${f2(dose.doseMg)} mg (${f2(dose.doseMg / Math.max(ctx.weightKg, 0.001))} mg/kg) by ${drug.route.toLowerCase()} every ${drug.intervalH} hour(s)`}
            </div>
            <div>{drug.hardStop ? '' : `Volume: ${f2(dose.rounded)} mL of ${ctx.conc.label} — measure with an oral syringe`}</div>
            <div>{drug.hardStop ? '' : `Maximum: ${f1(dose.dailyMg)} mg in 24 hours (${f1(dose.effectiveDoses)} doses)`}</div>
            <div>{drug.weeklyOnly ? 'ONCE WEEKLY ONLY — state the day of the week on the label' : `Duration: as directed in the treatment plan`}</div>
          </div>
          {!drug.hardStop && checks.length > 0 ? (
            <div className="rounded-lg border border-slate-700/60 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
              Warnings carried onto the prescription:
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {checks.filter((c) => c.level !== 'ok').map((c) => (
                  <li key={c.title}>{c.title} — {c.detail}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="space-y-1">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">Reference cautions for this agent</div>
            <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-slate-400">
              {drug.cautions.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        </div>
      </SectionCard>

      {isDoctor ? (
        <SectionCard title="Agent reference table" subtitle="Transcribed limits for every drug in the engine — the source of truth for the calculations above">
          <DataTable
            columns={[
              { key: 'name', label: 'Agent' },
              { key: 'group', label: 'Class' },
              { key: 'dose', label: 'Dose', align: 'right' },
              { key: 'int', label: 'Interval', align: 'right' },
              { key: 'maxD', label: 'Max / dose', align: 'right' },
              { key: 'maxDay', label: 'Max / day', align: 'right' },
              { key: 'minAge', label: 'Min age', align: 'right' },
            ]}
            rows={DRUGS.map((d) => ({
              key: d.key,
              name: d.name,
              group: d.group,
              dose: d.hardStop ? 'REFUSED' : d.perM2Dose ? `${d.perM2Dose} mg/m²` : `${d.perKgDose} mg/kg`,
              int: `q${d.intervalH} h`,
              maxD: d.hardStop ? '—' : `${d.maxDoseMg} mg`,
              maxDay: d.hardStop ? '—' : `${d.maxDailyMg} mg`,
              minAge: `${d.minAgeMonths} mo`,
            }))}
          />
          <p className="text-[11px] leading-relaxed text-slate-500">
            Values transcribed from standard paediatric formularies (BNFC, Red Book, AAP guidance) for demonstration.
            They are not a substitute for the current local formulary, and neonatal dosing in particular is
            maturation-dependent and must follow the local neonatal chart rather than any single table.
          </p>
        </SectionCard>
      ) : null}
    </PageShell>
  );
}
