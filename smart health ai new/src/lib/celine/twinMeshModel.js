/**
 * twinMeshModel — geometry and highlighting rules for the interactive body
 * mesh rendered by `components/celine/DigitalTwinMesh.jsx`.
 *
 * Kept out of the component so the model can be inspected (and unit-checked)
 * without a canvas. Everything here is deterministic: the same profile, the
 * same snapshot and the same live reading always produce the same cloud and
 * the same organ scores.
 *
 * HONESTY: the "organ scores" are transparent additive demo rules over inputs
 * that are already visible elsewhere in the app (simulated device reading,
 * recorded labs, self-declared flags). They are research observations, not
 * findings, and organs with no supporting input are reported as insufficient
 * evidence instead of being scored.
 */

const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Deterministic point cloud                                           */
/* ------------------------------------------------------------------ */

function seedRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Interior sample of a tapered ellipsoid band spanning y0..y1 around (cx, cz). */
function ellipsoidPoint(rand, { cx, cz, rx, rz, y0, y1, taper = 0 }) {
  const t = rand();
  const y = y0 + (y1 - y0) * t;
  const shrink = 1 - taper * t;
  const a = rand() * TAU;
  const r = Math.sqrt(rand());
  return {
    x: cx + Math.cos(a) * r * rx * shrink,
    y,
    z: cz + Math.sin(a) * r * rz * shrink,
  };
}

/** Sample on a limb segment running from `a` to `b` with radius `r`. */
function limbPoint(rand, a, b, r) {
  const t = rand();
  const ang = rand() * TAU;
  const rr = r * Math.sqrt(rand());

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;

  // Orthonormal frame around the segment: cross the direction with whichever
  // world axis it is least aligned with, then cross again for the third.
  const ax = Math.abs(uz) < 0.9 ? 0 : 1;
  const ay = Math.abs(uz) < 0.9 ? 1 : 0;
  const az = 0;
  let px = uy * az - uz * ay;
  let py = uz * ax - ux * az;
  let pz = ux * ay - uy * ax;
  const pl = Math.hypot(px, py, pz) || 1;
  px /= pl;
  py /= pl;
  pz /= pl;
  const qx = uy * pz - uz * py;
  const qy = uz * px - ux * pz;
  const qz = ux * py - uy * px;

  const offX = (px * Math.cos(ang) + qx * Math.sin(ang)) * rr;
  const offY = (py * Math.cos(ang) + qy * Math.sin(ang)) * rr;
  const offZ = (pz * Math.cos(ang) + qz * Math.sin(ang)) * rr;

  return {
    x: a.x + dx * t + offX,
    y: a.y + dy * t + offY,
    z: a.z + dz * t + offZ,
  };
}

/**
 * Build the body cloud. Model space: y up, feet at y ≈ -0.95, crown at y ≈ 1.
 * @param {number} count approximate number of points
 * @param {number} seed  PRNG seed (fixed by default so the shape is stable)
 * @returns {Array<{x:number,y:number,z:number}>}
 */
export function buildBodyCloud(count = 2100, seed = 20260920) {
  const rand = seedRand(seed);
  const pts = [];
  const P = (x, y, z) => ({ x, y, z });

  const budget = {
    head: Math.round(count * 0.09),
    neck: Math.round(count * 0.02),
    torso: Math.round(count * 0.3),
    pelvis: Math.round(count * 0.09),
    arms: Math.round(count * 0.2),
    legs: Math.round(count * 0.3),
  };

  for (let i = 0; i < budget.head; i += 1) {
    pts.push(
      ellipsoidPoint(rand, { cx: 0, cy: 0.86, cz: 0, rx: 0.135, rz: 0.15, y0: 0.74, y1: 1.0 }),
    );
  }
  for (let i = 0; i < budget.neck; i += 1) {
    pts.push(limbPoint(rand, P(0, 0.66, 0), P(0, 0.76, 0), 0.062));
  }
  // Chest → waist: a ring sweep that narrows slightly towards the abdomen.
  for (let i = 0; i < budget.torso; i += 1) {
    const t = rand();
    const y = 0.66 - t * 0.36;
    const rx = 0.235 + 0.045 * Math.sin(Math.PI * (1 - t)) - 0.03 * t;
    const rz = 0.145 - 0.015 * t;
    const a = rand() * TAU;
    pts.push({ x: Math.cos(a) * rx, y, z: Math.sin(a) * rz });
  }
  for (let i = 0; i < budget.pelvis; i += 1) {
    pts.push(
      ellipsoidPoint(rand, { cx: 0, cy: 0.22, cz: 0, rx: 0.2, rz: 0.14, y0: 0.12, y1: 0.32 }),
    );
  }

  const shoulderL = P(-0.245, 0.6, 0);
  const shoulderR = P(0.245, 0.6, 0);
  const elbowL = P(-0.3, 0.36, 0.03);
  const elbowR = P(0.3, 0.36, 0.03);
  const handL = P(-0.33, 0.13, 0.07);
  const handR = P(0.33, 0.13, 0.07);
  const hipL = P(-0.115, 0.14, 0);
  const hipR = P(0.115, 0.14, 0);
  const kneeL = P(-0.125, -0.28, 0.02);
  const kneeR = P(0.125, -0.28, 0.02);
  const footL = P(-0.13, -0.72, 0);
  const footR = P(0.13, -0.72, 0);

  const halfArms = Math.floor(budget.arms / 2);
  for (let i = 0; i < halfArms; i += 1) {
    pts.push(
      rand() < 0.55
        ? limbPoint(rand, shoulderL, elbowL, 0.062)
        : limbPoint(rand, elbowL, handL, 0.05),
    );
  }
  for (let i = 0; i < budget.arms - halfArms; i += 1) {
    pts.push(
      rand() < 0.55
        ? limbPoint(rand, shoulderR, elbowR, 0.062)
        : limbPoint(rand, elbowR, handR, 0.05),
    );
  }

  const halfLegs = Math.floor(budget.legs / 2);
  for (let i = 0; i < halfLegs; i += 1) {
    pts.push(
      rand() < 0.5
        ? limbPoint(rand, hipL, kneeL, 0.1)
        : limbPoint(rand, kneeL, footL, 0.075),
    );
  }
  for (let i = 0; i < budget.legs - halfLegs; i += 1) {
    pts.push(
      rand() < 0.5
        ? limbPoint(rand, hipR, kneeR, 0.1)
        : limbPoint(rand, kneeR, footR, 0.075),
    );
  }
  // Feet: short forward segments so the silhouette reads as a standing body.
  for (let i = 0; i < 20; i += 1) {
    pts.push(limbPoint(rand, footL, P(-0.13, -0.9, 0.16), 0.05));
    pts.push(limbPoint(rand, footR, P(0.13, -0.9, 0.16), 0.05));
  }

  return pts;
}

/* ------------------------------------------------------------------ */
/* Organ anchors                                                       */
/* ------------------------------------------------------------------ */

/** Model-space anchor volumes (x right, y up, z forward). */
export const ORGAN_ANCHORS = [
  { id: 'brain', label: 'Brain', center: { x: 0, y: 0.88, z: 0 }, radius: 0.17, color: [167, 139, 250] },
  { id: 'heart', label: 'Heart', center: { x: -0.07, y: 0.55, z: 0.07 }, radius: 0.13, color: [248, 113, 113] },
  { id: 'lungs', label: 'Lungs', center: { x: 0.06, y: 0.56, z: 0.02 }, radius: 0.22, color: [96, 165, 250] },
  { id: 'liver', label: 'Liver', center: { x: 0.11, y: 0.42, z: 0.06 }, radius: 0.14, color: [251, 146, 60] },
  { id: 'kidneys', label: 'Kidneys', center: { x: -0.05, y: 0.38, z: -0.07 }, radius: 0.17, color: [45, 212, 191] },
  { id: 'pancreas', label: 'Pancreas', center: { x: 0, y: 0.4, z: -0.02 }, radius: 0.12, color: [250, 204, 21] },
];

/**
 * Per-point organ proximity weights (1 at the anchor centre → 0 at its edge).
 * Computed once per cloud; the renderer reads it every frame.
 */
export function organWeightsFor(cloud) {
  return cloud.map((p) => {
    const w = {};
    for (const o of ORGAN_ANCHORS) {
      const d = Math.hypot(p.x - o.center.x, p.y - o.center.y, p.z - o.center.z);
      w[o.id] = d <= o.radius ? 1 - d / o.radius : 0;
    }
    return w;
  });
}

/* ------------------------------------------------------------------ */
/* Highlighting rules                                                  */
/* ------------------------------------------------------------------ */

const clampScore = (n) => Math.max(0, Math.min(100, Math.round(n)));

function bandFor(score, unknown) {
  if (unknown) return { band: 'Insufficient evidence', tone: 'neutral' };
  if (score >= 60) return { band: 'Observed pattern · elevated', tone: 'bad' };
  if (score >= 30) return { band: 'Possible association', tone: 'warn' };
  return { band: 'Within expected demo range', tone: 'good' };
}

function labValue(snapshot, key) {
  const entry = snapshot?.labFeatures?.[key];
  const v = entry?.value ?? entry?.latest;
  return Number.isFinite(v) ? v : null;
}

/**
 * Rule-based organ highlighting.
 * @param {object} args
 * @param {object} [args.profile]  active profile (age + self-declared flags)
 * @param {object} [args.snapshot] buildProfileHealthSnapshot() result
 * @param {object} [args.live]     liveReadingFor() result
 * @returns {{vitalsPresent:boolean, organs:Array<object>, method:string}}
 */
export function assessOrganSignals({ profile = null, snapshot = null, live = null } = {}) {
  const flags = Array.isArray(profile?.flags) ? profile.flags : [];
  const age = Number.isFinite(profile?.age) ? profile.age : null;
  const hr = Number.isFinite(live?.hr) ? live.hr : null;
  const spo2 = Number.isFinite(live?.spo2) ? live.spo2 : null;
  const sys = Number.isFinite(live?.systolic) ? live.systolic : null;
  const rr = Number.isFinite(live?.respiratoryRate) ? live.respiratoryRate : null;
  const glucose = Number.isFinite(live?.glucose) ? live.glucose : null;
  const noVitals = hr == null && spo2 == null && sys == null;

  /* Heart ---------------------------------------------------------- */
  let heart = 8;
  const heartInputs = [];
  if (sys != null) {
    if (sys >= 160) {
      heart += 26;
      heartInputs.push(`Systolic ${sys} mmHg (≥160)`);
    } else if (sys >= 140) {
      heart += 14;
      heartInputs.push(`Systolic ${sys} mmHg (140–159)`);
    } else heartInputs.push(`Systolic ${sys} mmHg`);
  }
  if (hr != null) {
    if (hr >= 120) {
      heart += 20;
      heartInputs.push(`HR ${hr} bpm (≥120)`);
    } else if (hr >= 100) {
      heart += 11;
      heartInputs.push(`HR ${hr} bpm (100–119)`);
    } else heartInputs.push(`HR ${hr} bpm`);
  }
  if (flags.includes('hypertension')) {
    heart += 12;
    heartInputs.push('Self-declared hypertension');
  }
  if (flags.includes('smoker')) {
    heart += 9;
    heartInputs.push('Self-declared current smoker');
  } else if (flags.includes('formerSmoker')) {
    heart += 4;
    heartInputs.push('Self-declared former smoker');
  }
  const ldl = labValue(snapshot, 'ldl');
  if (ldl != null && ldl >= 160) {
    heart += 10;
    heartInputs.push(`LDL ${ldl} mg/dL (≥160)`);
  }

  /* Lungs ---------------------------------------------------------- */
  let lungs = 6;
  const lungInputs = [];
  if (spo2 != null) {
    if (spo2 <= 90) {
      lungs += 60;
      lungInputs.push(`SpO₂ ${spo2}% (≤90)`);
    } else if (spo2 <= 94) {
      lungs += 34;
      lungInputs.push(`SpO₂ ${spo2}% (91–94)`);
    } else lungInputs.push(`SpO₂ ${spo2}%`);
  }
  if (rr != null) {
    if (rr >= 24) {
      lungs += 22;
      lungInputs.push(`Resp. rate ${rr}/min (≥24)`);
    } else if (rr >= 20) {
      lungs += 11;
      lungInputs.push(`Resp. rate ${rr}/min (20–23)`);
    } else lungInputs.push(`Resp. rate ${rr}/min`);
  }
  if (flags.includes('smoker')) {
    lungs += 14;
    lungInputs.push('Self-declared current smoker');
  } else if (flags.includes('formerSmoker')) {
    lungs += 7;
    lungInputs.push('Self-declared former smoker');
  }
  if (flags.includes('asthma') || flags.includes('copd')) {
    lungs += 12;
    lungInputs.push('Self-declared airway disease');
  }

  /* Kidneys -------------------------------------------------------- */
  const creatinine = labValue(snapshot, 'creatinine');
  const egfr = labValue(snapshot, 'egfr');
  let kidneys = 8;
  const kidneyInputs = [];
  if (creatinine != null) {
    if (creatinine >= 2) {
      kidneys += 52;
      kidneyInputs.push(`Creatinine ${creatinine} mg/dL (≥2.0)`);
    } else if (creatinine >= 1.5) {
      kidneys += 32;
      kidneyInputs.push(`Creatinine ${creatinine} mg/dL (1.5–1.9)`);
    } else if (creatinine >= 1.2) {
      kidneys += 16;
      kidneyInputs.push(`Creatinine ${creatinine} mg/dL (1.2–1.4)`);
    } else kidneyInputs.push(`Creatinine ${creatinine} mg/dL`);
  }
  if (egfr != null) {
    if (egfr < 30) {
      kidneys += 30;
      kidneyInputs.push(`eGFR ${egfr} (<30)`);
    } else if (egfr < 60) {
      kidneys += 16;
      kidneyInputs.push(`eGFR ${egfr} (30–59)`);
    } else kidneyInputs.push(`eGFR ${egfr}`);
  }
  const kidneyUnknown = creatinine == null && egfr == null;
  if (flags.includes('diabetes')) {
    kidneys += 10;
    kidneyInputs.push('Self-declared diabetes');
  }
  if (kidneyUnknown && sys != null && sys >= 160) {
    kidneys += 10;
    kidneyInputs.push(`Systolic ${sys} mmHg (≥160) — no renal labs on file`);
  }

  /* Liver ---------------------------------------------------------- */
  const alt = labValue(snapshot, 'alt');
  const ast = labValue(snapshot, 'ast');
  let liver = 5;
  const liverInputs = [];
  if (alt != null) {
    if (alt >= 100) {
      liver += 48;
      liverInputs.push(`ALT ${alt} U/L (≥100)`);
    } else if (alt >= 45) {
      liver += 24;
      liverInputs.push(`ALT ${alt} U/L (45–99)`);
    } else liverInputs.push(`ALT ${alt} U/L`);
  }
  if (ast != null) {
    if (ast >= 100) {
      liver += 40;
      liverInputs.push(`AST ${ast} U/L (≥100)`);
    } else if (ast >= 40) {
      liver += 20;
      liverInputs.push(`AST ${ast} U/L (40–99)`);
    } else liverInputs.push(`AST ${ast} U/L`);
  }
  const liverUnknown = alt == null && ast == null;
  if (liverUnknown) liverInputs.push('No ALT/AST recorded for this profile');

  /* Pancreas / glycaemia ------------------------------------------- */
  let pancreas = 6;
  const pancreasInputs = [];
  if (glucose != null) {
    if (glucose >= 180) {
      pancreas += 50;
      pancreasInputs.push(`Simulated glucose ${glucose} mg/dL (≥180)`);
    } else if (glucose >= 140) {
      pancreas += 28;
      pancreasInputs.push(`Simulated glucose ${glucose} mg/dL (140–179)`);
    } else if (glucose >= 126) {
      pancreas += 18;
      pancreasInputs.push(`Simulated glucose ${glucose} mg/dL (126–139)`);
    } else pancreasInputs.push(`Simulated glucose ${glucose} mg/dL`);
  }
  const hba1c = labValue(snapshot, 'hba1c');
  if (hba1c != null) {
    if (hba1c >= 8) {
      pancreas += 32;
      pancreasInputs.push(`HbA1c ${hba1c}% (≥8)`);
    } else if (hba1c >= 6.5) {
      pancreas += 18;
      pancreasInputs.push(`HbA1c ${hba1c}% (6.5–7.9)`);
    } else pancreasInputs.push(`HbA1c ${hba1c}%`);
  }
  if (flags.includes('diabetes')) {
    pancreas += 16;
    pancreasInputs.push('Self-declared diabetes');
  } else if (flags.includes('prediabetes')) {
    pancreas += 8;
    pancreasInputs.push('Self-declared prediabetes');
  }
  const pancreasUnknown =
    glucose == null && hba1c == null && !flags.includes('diabetes') && !flags.includes('prediabetes');

  /* Brain ---------------------------------------------------------- */
  let brain = 6;
  const brainInputs = [];
  if (age != null) {
    brain += Math.max(0, (age - 45) * 0.7);
    brainInputs.push(`Age ${age} y (points above 45)`);
  }
  if (sys != null && sys >= 160) {
    brain += 22;
    brainInputs.push(`Systolic ${sys} mmHg (≥160)`);
  } else if (sys != null && sys >= 140) {
    brain += 11;
    brainInputs.push(`Systolic ${sys} mmHg (140–159)`);
  }
  if (flags.includes('hypertension')) {
    brain += 10;
    brainInputs.push('Self-declared hypertension');
  }
  if (flags.includes('smoker')) {
    brain += 6;
    brainInputs.push('Self-declared current smoker');
  }
  const brainUnknown = age == null && sys == null && flags.length === 0;

  const build = (id, raw, inputs, unknown) => {
    const anchor = ORGAN_ANCHORS.find((o) => o.id === id);
    const score = clampScore(raw);
    const { band, tone } = bandFor(score, unknown);
    return {
      id,
      label: anchor.label,
      color: anchor.color,
      center: anchor.center,
      radius: anchor.radius,
      score: unknown ? null : score,
      intensity: unknown ? 0.18 : score / 100,
      band,
      tone,
      inputs,
    };
  };

  return {
    vitalsPresent: !noVitals,
    organs: [
      build('brain', brain, brainInputs, brainUnknown),
      build('heart', heart, heartInputs, noVitals),
      build('lungs', lungs, lungInputs, spo2 == null && rr == null && !flags.includes('smoker')),
      build('liver', liver, liverInputs, liverUnknown),
      build('kidneys', kidneys, kidneyInputs, kidneyUnknown && sys == null),
      build('pancreas', pancreas, pancreasInputs, pancreasUnknown),
    ],
    method:
      'Transparent additive rules over the live simulated reading plus recorded labs and self-declared flags. Organs with no supporting input are reported as insufficient evidence instead of being scored.',
  };
}
