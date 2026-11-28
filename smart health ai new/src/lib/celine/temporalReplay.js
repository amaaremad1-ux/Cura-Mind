/**
 * 4D temporal replay engine.
 *
 * Rebuilds the last 24 hourly frames from the SAME deterministic generator
 * that produced the live reading (liveHistoryFor), re-scores each frame with
 * the mNEWS2/qSOFA rules, and couples an approximate FAB value by drifting the
 * current FAB score with the frame's vital deviations.
 *
 * The FAB column is explicitly an approximation for scrubbing context — the
 * auditable FAB score is the one computed live in the dashboard. Research
 * prototype only; not a monitor, not a diagnosis.
 */
import { liveHistoryFor } from '../liveVitals.js';
import { calculateMnews2AndQsofa } from './earlyWarning.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = (v) => Math.round(v * 10) / 10;

export function buildTemporalReplay({ profile, atMs = Date.now(), count = 24, stepMs = 3600000, fabScore = null } = {}) {
  if (!profile) return { frames: [], transitions: [], method: 'No active profile — nothing to replay.' };
  const history = liveHistoryFor(profile, { atMs, count, stepMs });
  const ref = history[history.length - 1] ?? history[0];

  const frames = history.map((r, i) => {
    let ews;
    try {
      ews = calculateMnews2AndQsofa({
        rr: r.respiratoryRate, spo2: r.spo2, sbp: Math.round(r.systolic),
        hr: r.hr, temp: r.temperature, consciousness: 'Alert',
      });
    } catch {
      ews = { newsScore: 0, qSofaScore: 0, alertTone: 'good', protocol: 'unavailable' };
    }
    // Approximate FAB drift: HR ±0.12 pts/bpm, SpO2 −1.2 pts/%, SBP ±0.06 pts/mmHg.
    const fab = Number.isFinite(fabScore) && ref
      ? clamp(round1(fabScore + (r.hr - ref.hr) * 0.12 + (ref.spo2 - r.spo2) * 1.2 + (r.systolic - ref.systolic) * 0.06), 0, 100)
      : null;
    return {
      i,
      hoursAgo: count - 1 - i,
      at: r.at,
      reading: r,
      news: ews.newsScore,
      qsofa: ews.qSofaScore,
      tone: ews.alertTone,
      protocol: ews.protocol,
      fabApprox: fab,
    };
  });

  const transitions = [];
  frames.forEach((f, i) => {
    if (i === 0) return;
    const prev = frames[i - 1];
    if (f.tone !== prev.tone || f.news !== prev.news || f.qsofa !== prev.qsofa) {
      transitions.push({ i, from: prev.tone, to: f.tone, news: f.news, qsofa: f.qsofa, at: f.at });
    }
  });

  return {
    frames,
    transitions,
    method:
      'Frames re-simulated from the demo generator at hourly steps; NEWS2/qSOFA re-scored per frame; ' +
      'FAB column is a vital-drift approximation of the live FAB score, for scrubbing context only.',
  };
}
