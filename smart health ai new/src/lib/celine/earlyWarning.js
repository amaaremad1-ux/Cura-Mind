/**
 * Module 5: Early warning — NEWS2 and qSOFA.
 *
 * Scoring follows the Royal College of Physicians NEWS2 (2017) exactly, on both
 * of its oxygen scales:
 *   Scale 1 — SpO2 96 and above scores 0, 94-95 scores 1, 92-93 scores 2,
 *             91 and below scores 3.
 *   Scale 2 — for patients with a target saturation of 88-92% (chronic type 2
 *             respiratory failure). 88-92 scores 0, 93-94 scores 1, 95-96
 *             scores 2, 97 and above scores 3; 86-87 scores 1, 84-85 scores 2,
 *             83 and below scores 3. On scale 2 supplemental oxygen scores 0,
 *             because the target is already a corrected range.
 *
 * Escalation follows the RCP response table, including the rule that is almost
 * always missed in software: a score of 3 in ANY ONE parameter upgrades the
 * response even when the aggregate score is only 1-4.
 *
 * qSOFA is computed alongside, with the Sepsis-3 caveat that it is more
 * specific but less sensitive than SIRS and that the 2021 Surviving Sepsis
 * Campaign withdrew its recommendation of qSOFA as a standalone screen.
 *
 * The stroke red-flag rules are a local heuristic, NOT a validated instrument,
 * and are labelled as such in the returned object.
 */

/** NEWS2 parameter scoring. Returns the per-parameter contributions so the
 *  "3 in any one parameter" rule can be applied honestly. */
function scoreParameters({ rr, spo2, onAir, sbp, hr, temp, consciousness, scale2 }) {
  const parts = [];
  const breakdown = [];

  let rrScore;
  if (rr <= 8) { rrScore = 3; breakdown.push('RR ≤ 8 bpm (+3)'); }
  else if (rr <= 11) { rrScore = 1; breakdown.push('RR 9–11 bpm (+1)'); }
  else if (rr <= 20) { rrScore = 0; }
  else if (rr <= 24) { rrScore = 2; breakdown.push('RR 21–24 bpm (+2)'); }
  else { rrScore = 3; breakdown.push('RR ≥ 25 bpm (+3)'); }
  parts.push({ key: 'rr', label: 'Respiratory rate', score: rrScore });

  let spo2Score;
  if (scale2) {
    if (spo2 <= 83) { spo2Score = 3; breakdown.push('SpO2 ≤ 83% on scale 2 (+3)'); }
    else if (spo2 <= 85) { spo2Score = 2; breakdown.push('SpO2 84–85% on scale 2 (+2)'); }
    else if (spo2 <= 87) { spo2Score = 1; breakdown.push('SpO2 86–87% on scale 2 (+1)'); }
    else if (spo2 <= 92) { spo2Score = 0; breakdown.push('SpO2 88–92% — target range on scale 2 (+0)'); }
    else if (spo2 <= 94) { spo2Score = 1; breakdown.push('SpO2 93–94% on scale 2 (+1)'); }
    else if (spo2 <= 96) { spo2Score = 2; breakdown.push('SpO2 95–96% on scale 2 (+2)'); }
    else { spo2Score = 3; breakdown.push('SpO2 ≥ 97% on scale 2 (+3)'); }
  } else if (spo2 <= 91) { spo2Score = 3; breakdown.push('SpO2 ≤ 91% (+3)'); }
  else if (spo2 <= 93) { spo2Score = 2; breakdown.push('SpO2 92–93% (+2)'); }
  else if (spo2 <= 95) { spo2Score = 1; breakdown.push('SpO2 94–95% (+1)'); }
  else { spo2Score = 0; }
  parts.push({ key: 'spo2', label: scale2 ? 'Oxygen saturation (scale 2)' : 'Oxygen saturation (scale 1)', score: spo2Score });

  // On scale 2 supplemental oxygen does not score, because the saturation band
  // already assumes a corrected target range.
  const airScore = onAir || scale2 ? 0 : 2;
  if (airScore) breakdown.push('Supplemental Oxygen (+2)');
  parts.push({ key: 'air', label: 'Air or oxygen', score: airScore });

  let sbpScore;
  if (sbp <= 90) { sbpScore = 3; breakdown.push('SBP ≤ 90 mmHg (+3)'); }
  else if (sbp <= 100) { sbpScore = 2; breakdown.push('SBP 91–100 mmHg (+2)'); }
  else if (sbp <= 110) { sbpScore = 1; breakdown.push('SBP 101–110 mmHg (+1)'); }
  else if (sbp >= 220) { sbpScore = 3; breakdown.push('Hypertensive Urgency SBP ≥ 220 (+3)'); }
  else { sbpScore = 0; }
  parts.push({ key: 'sbp', label: 'Systolic BP', score: sbpScore });

  let hrScore;
  if (hr <= 40) { hrScore = 3; breakdown.push('Severe Bradycardia HR ≤ 40 bpm (+3)'); }
  else if (hr <= 50) { hrScore = 1; breakdown.push('HR 41–50 bpm (+1)'); }
  else if (hr <= 90) { hrScore = 0; }
  else if (hr <= 110) { hrScore = 1; breakdown.push('HR 91–110 bpm (+1)'); }
  else if (hr <= 130) { hrScore = 2; breakdown.push('HR 111–130 bpm (+2)'); }
  else { hrScore = 3; breakdown.push('Extreme Tachycardia HR ≥ 131 bpm (+3)'); }
  parts.push({ key: 'hr', label: 'Heart rate', score: hrScore });

  let tempScore;
  if (temp <= 35.0) { tempScore = 3; breakdown.push('Hypothermia Temp ≤ 35.0°C (+3)'); }
  else if (temp <= 36.0) { tempScore = 1; breakdown.push('Temp 35.1–36.0°C (+1)'); }
  else if (temp <= 38.0) { tempScore = 0; }
  else if (temp <= 39.0) { tempScore = 1; breakdown.push('Pyrexia Temp 38.1–39.0°C (+1)'); }
  else { tempScore = 2; breakdown.push('High Fever Temp ≥ 39.1°C (+2)'); }
  parts.push({ key: 'temp', label: 'Temperature', score: tempScore });

  // NEWS2: any acute confusion (new disorientation, or a V, P or U response on
  // AVPU) scores 3. It replaces the "confusion" parameter of the original NEWS.
  const acvpuScore = consciousness !== 'Alert' ? 3 : 0;
  if (acvpuScore) breakdown.push('Altered Sensorium / ACVPU (' + consciousness + ') (+3)');
  parts.push({ key: 'acvpu', label: 'ACVPU', score: acvpuScore });

  return { parts, breakdown };
}

/** RCP NEWS2 clinical response, including the single-parameter-3 upgrade rule. */
function news2Tier(newsScore, parts) {
  const three = parts.find((p) => p.score === 3);
  if (newsScore >= 7) {
    return {
      risk: 'High risk', tone: 'bad', monitoring: 'Continuous vital-sign monitoring',
      team: 'Emergency assessment by a critical care team with competencies for managing critically ill patients',
      location: 'Level 3 care — a bed with continuous monitoring, typically an intensive care unit',
      action: 'CRITICAL EMERGENCY: call the medical emergency / critical care outreach team immediately and start the sepsis bundle if infection is suspected.',
    };
  }
  if (newsScore >= 5) {
    return {
      risk: 'Medium risk', tone: 'bad', monitoring: 'Continuous monitoring of vital signs',
      team: 'Urgent or emergency assessment by a critical care team, or by a team with critical-care competencies',
      location: 'Level 2 care — typically a high dependency unit',
      action: 'Escalate now for a critical care assessment; do not wait for the next scheduled observation round.',
    };
  }
  if (three) {
    return {
      risk: 'Low-medium risk — a single parameter scored 3 (' + three.label + ')',
      tone: 'warn', monitoring: 'At least hourly monitoring',
      team: 'Ward-based clinical team with competencies for managing acute patients; consider critical care outreach',
      location: 'A ward bed with the facility to monitor vital signs closely',
      action: 'An aggregate score of 1-4 does NOT mean low risk when one parameter alone scores 3. Escalate to the ward team and review within the hour.',
    };
  }
  if (newsScore >= 1) {
    return {
      risk: 'Low risk', tone: 'warn', monitoring: 'Minimum monitoring every 4 to 6 hours',
      team: 'Ward-based registered nurse',
      location: 'A ward bed',
      action: 'Nursing observation at least four-hourly, with escalation if the score rises.',
    };
  }
  return {
    risk: 'Very low risk', tone: 'good', monitoring: 'Minimum monitoring every 12 hours',
    team: 'Ward-based registered nurse',
    location: 'A ward bed',
    action: 'Twelve-hourly observations; repeat sooner if the clinical picture changes.',
  };
}

export function calculateMnews2AndQsofa({
  rr = 18,
  spo2 = 98,
  onAir = true,
  sbp = 120,
  hr = 75,
  temp = 37.0,
  consciousness = 'Alert',
  hasArrhythmia = false,
  scale2 = false,
}) {
  const { parts, breakdown } = scoreParameters({ rr, spo2, onAir, sbp, hr, temp, consciousness, scale2 });
  const newsScore = parts.reduce((a, p) => a + p.score, 0);

  const qSofaCriteria = [];
  const qSofaScore = [
    { met: rr >= 22, text: 'Tachypnea (RR ≥ 22 breaths/min)' },
    { met: consciousness !== 'Alert', text: 'Altered Mentation (GCS < 15)' },
    { met: sbp <= 100, text: 'Hypotension (SBP ≤ 100 mmHg)' },
  ].reduce((a, c) => { if (c.met) qSofaCriteria.push(c.text); return a + (c.met ? 1 : 0); }, 0);

  /* Local red-flag heuristic. It is NOT a validated stroke-prediction
     instrument and must not be presented as one: it only routes attention to
     a bedside assessment (FAST, glucose, onset time, imaging), which is the
     only thing that can diagnose a stroke. */
  let strokeRisk = 'No red flag raised';
  let strokeAlert = false;
  if (hasArrhythmia && (sbp > 160 || hr > 115)) {
    strokeRisk = 'Heuristic red flag: arrhythmia with a high systolic pressure or a fast rate — assess for cardioembolic stroke';
    strokeAlert = true;
  } else if (sbp >= 200 || (consciousness !== 'Alert' && sbp >= 160)) {
    strokeRisk = 'Heuristic red flag: severe hypertension with or without altered consciousness — exclude intracranial haemorrhage';
    strokeAlert = true;
  }

  const tier = news2Tier(newsScore, parts);
  let protocol = tier.action;
  if (qSofaScore >= 2) protocol += ' qSOFA ' + qSofaScore + '/3 — suspect sepsis and start the one-hour bundle while the assessment continues.';
  const alertTone = newsScore >= 5 || qSofaScore >= 2 || strokeAlert ? 'bad' : newsScore >= 1 || qSofaScore === 1 ? 'warn' : 'good';

  return {
    newsScore,
    qSofaScore,
    strokeRisk,
    strokeAlert,
    breakdown,
    qSofaCriteria,
    protocol,
    alertTone,
    /* additive fields — consumers that destructure the original eight keys are
       unaffected */
    parameters: parts,
    tier,
    scale2,
    qsofaCaveat: 'qSOFA is more specific but less sensitive than SIRS for sepsis. A score of 0 or 1 does not exclude it, and the 2021 Surviving Sepsis Campaign withdrew its recommendation of qSOFA as a standalone screening tool in favour of NEWS, MEWS or SIRS-based screening.',
    strokeHeuristicCaveat: 'The stroke flag above is an unpublished local heuristic for routing attention to a bedside assessment. It is not a validated risk model, has no published discrimination, and cannot diagnose or exclude a stroke.',
    method: 'NEWS2 (RCP 2017) scoring with both oxygen scales and the single-parameter-3 escalation rule; qSOFA (Sepsis-3, Singer 2016). Teaching arithmetic on synthetic inputs — not a diagnosis.',
  };
}
