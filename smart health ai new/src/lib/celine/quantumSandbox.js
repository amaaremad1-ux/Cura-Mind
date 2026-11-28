/**
 * Quantum-style treatment sandbox engine.
 *
 * Deterministic teaching projection: given the current simulated vitals and a
 * proposed intervention (changed vitals / dose), it projects branching outcome
 * bands at 6, 12 and 24 hours for the FAB index and organ scores.
 *
 * This is arithmetic over demo constants — NOT a prediction, NOT a validated
 * model, and NOT a treatment recommendation. Every number traces to the inputs
 * echoed back in the result. Research prototype only.
 */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (v) => Math.round(v * 10) / 10;

function organRisk({ hr, sbp, spo2, dosePct, creat }) {
  const cardiac = clamp(((sbp * hr) / 12000) * 50, 2, 100);
  const renalPerf = clamp(100 - (creat - 0.8) * 45 - (sbp < 95 ? 18 : 0) - (dosePct > 150 ? 8 : 0), 2, 100);
  const renal = 100 - renalPerf;
  const resp = clamp((100 - spo2) * 6 + (sbp > 175 ? 10 : 0), 0, 100);
  const risk = clamp(cardiac * 0.4 + renal * 0.4 + resp * 0.2, 1, 99);
  return { cardiac: Math.round(cardiac), renal: Math.round(renal), resp: Math.round(resp), risk: round1(risk) };
}

const HORIZONS = [
  { h: 6, drift: 0.55, spread: 6 },
  { h: 12, drift: 0.8, spread: 10 },
  { h: 24, drift: 1.0, spread: 14 },
];

/**
 * @param {object} args
 * @param {number} args.baseFab current FAB index score (0-100)
 * @param {object} args.current current simulated vitals {hr,sbp,spo2,dosePct,creat}
 * @param {object} args.next proposed vitals after the intervention (same shape)
 */
export function projectQuantumSandbox({ baseFab = 30, current = {}, next = {} } = {}) {
  const cur = {
    hr: Number.isFinite(current.hr) ? current.hr : 75,
    sbp: Number.isFinite(current.sbp) ? current.sbp : 120,
    spo2: Number.isFinite(current.spo2) ? current.spo2 : 98,
    dosePct: Number.isFinite(current.dosePct) ? current.dosePct : 100,
    creat: Number.isFinite(current.creat) ? current.creat : 1.0,
  };
  const nxt = { ...cur, ...Object.fromEntries(Object.entries(next).filter(([, v]) => Number.isFinite(v))) };

  const base = organRisk(cur);
  const plan = organRisk(nxt);
  // A "supportive-care" branch: vitals drift 12% toward textbook normals.
  const best = organRisk({
    hr: nxt.hr + (68 - nxt.hr) * 0.35,
    sbp: nxt.sbp + (118 - nxt.sbp) * 0.35,
    spo2: Math.min(100, nxt.spo2 + (99 - nxt.spo2) * 0.4 + 0.6),
    dosePct: nxt.dosePct,
    creat: Math.max(0.6, nxt.creat - 0.15),
  });
  // A "deterioration" branch: perfusion slips, oxygen slips.
  const worst = organRisk({
    hr: nxt.hr + 14,
    sbp: nxt.sbp - 12,
    spo2: Math.max(84, nxt.spo2 - 2.5),
    dosePct: nxt.dosePct,
    creat: nxt.creat + 0.3,
  });

  const fabFor = (risk, drift) => clamp(round1(baseFab + (risk - base.risk) * 0.35 * drift), 0, 100);

  const horizons = HORIZONS.map(({ h, drift, spread }) => {
    const mk = (id, label, r, prob) => ({
      id,
      label,
      prob,
      fab: fabFor(r.risk, drift),
      cardiac: clamp(Math.round(r.cardiac * (0.9 + drift * 0.15)), 0, 100),
      renal: clamp(Math.round(r.renal * (0.9 + drift * 0.15)), 0, 100),
      resp: clamp(Math.round(r.resp * (0.9 + drift * 0.15)), 0, 100),
      risk: clamp(round1(r.risk * (0.85 + drift * 0.2)), 0, 100),
      band: `±${spread} band (illustrative spread, not a confidence interval)`,
    });
    return {
      h,
      branches: [
        mk('best', 'Supportive-care branch', best, h === 6 ? 0.3 : h === 12 ? 0.28 : 0.25),
        mk('plan', 'Proposed-intervention branch', plan, h === 6 ? 0.5 : 0.47),
        mk('worst', 'Deterioration branch', worst, h === 6 ? 0.2 : 0.25),
      ],
    };
  });

  return {
    horizons,
    current: cur,
    next: nxt,
    baseRisk: base.risk,
    method:
      'Deterministic demo arithmetic: organ loads from the entered vitals, FAB shifts coupled at 0.35× risk delta. ' +
      'Branch probabilities are illustrative splits, not calibrated likelihoods. Research prototype — not a prediction.',
  };
}

export const SANDBOX_METHOD = 'Quantum-style sandbox: deterministic branching projection over demo constants (research prototype).';
