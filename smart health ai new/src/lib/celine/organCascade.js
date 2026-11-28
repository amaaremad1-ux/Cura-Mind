/**
 * Céline OS — AI Organ Failure Domino Predictor.
 *
 * Teaching cascade graph: given an origin organ + severity, a breadth-first
 * walk over a fixed mechanism edge-list yields time-ordered secondary-failure
 * steps (organ, lag hours, probability, mechanism). Deterministic demo
 * arithmetic — NOT a prediction, NOT triage. Every edge states its mechanism.
 */

export const CASCADE_ORGANS = [
  { id: 'kidney', label: 'Kidney', color: [45, 212, 191] },
  { id: 'heart', label: 'Heart', color: [248, 113, 113] },
  { id: 'lungs', label: 'Lungs', color: [96, 165, 250] },
  { id: 'liver', label: 'Liver', color: [251, 191, 36] },
  { id: 'brain', label: 'Brain', color: [192, 132, 252] },
  { id: 'immune', label: 'Immune', color: [52, 211, 153] },
];

export const CASCADE_EDGES = [
  { from: 'kidney', to: 'heart', lagH: 12, mechanism: 'Volume overload + hyperkalemia strain the myocardium (cardiorenal type 3 teaching link).' },
  { from: 'kidney', to: 'lungs', lagH: 18, mechanism: 'Fluid retention → pulmonary congestion teaching link.' },
  { from: 'kidney', to: 'brain', lagH: 30, mechanism: 'Uremic + electrolyte shifts cloud mentation (teaching link).' },
  { from: 'heart', to: 'kidney', lagH: 10, mechanism: 'Low forward flow → renal hypoperfusion (cardiorenal type 1 teaching link).' },
  { from: 'heart', to: 'lungs', lagH: 8, mechanism: 'Pump failure → pulmonary edema teaching link.' },
  { from: 'heart', to: 'brain', lagH: 6, mechanism: 'Hypoperfusion + embolic teaching link.' },
  { from: 'lungs', to: 'heart', lagH: 14, mechanism: 'Hypoxia + pulmonary hypertension strain the right heart (teaching link).' },
  { from: 'lungs', to: 'brain', lagH: 16, mechanism: 'Hypoxemia impairs cerebral oxygenation (teaching link).' },
  { from: 'liver', to: 'kidney', lagH: 24, mechanism: 'Splanchnic vasodilation → hepatorenal teaching link.' },
  { from: 'liver', to: 'brain', lagH: 28, mechanism: 'Encephalopathy teaching link (ammonia correlate).' },
  { from: 'immune', to: 'kidney', lagH: 12, mechanism: 'Sepsis cascade hits renal perfusion first (teaching link).' },
  { from: 'immune', to: 'lungs', lagH: 10, mechanism: 'ARDS teaching link in hyperinflammation.' },
  { from: 'immune', to: 'heart', lagH: 20, mechanism: 'Septic cardiomyopathy teaching link.' },
];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * @param {object} args { origin, severity (0-100) }
 * @returns {{origin, steps, method}}
 */
export function predictDomino({ origin = 'kidney', severity = 50 } = {}) {
  const seen = new Set([origin]);
  const steps = [];
  let frontier = [{ id: origin, atH: 0, hop: 0 }];
  while (frontier.length && steps.length < 8) {
    const next = [];
    frontier.forEach((node) => {
      CASCADE_EDGES.filter((e) => e.from === node.id).forEach((e) => {
        if (seen.has(e.to)) return;
        seen.add(e.to);
        const prob = clamp(Math.round(severity * Math.pow(0.82, node.hop + 1) - node.hop * 4), 2, 97);
        const atH = node.atH + e.lagH;
        const organ = CASCADE_ORGANS.find((o) => o.id === e.to);
        steps.push({
          organ: e.to,
          label: organ?.label ?? e.to,
          color: organ?.color ?? [148, 163, 184],
          atH,
          window: `+${atH}h`,
          prob,
          tone: prob >= 50 ? 'bad' : prob >= 25 ? 'warn' : 'good',
          mechanism: e.mechanism,
          hop: node.hop + 1,
        });
        next.push({ id: e.to, atH, hop: node.hop + 1 });
      });
    });
    frontier = next;
  }
  steps.sort((a, b) => a.atH - b.atH);
  return {
    origin,
    steps,
    method: 'Breadth-first walk over a fixed teaching edge-list; probabilities decay 0.82^hop off the entered severity. Schematic — not a prediction.',
  };
}

export const DOMINO_METHOD = 'Fixed-mechanism cascade graph with hop-decayed illustrative probabilities (research prototype).';
