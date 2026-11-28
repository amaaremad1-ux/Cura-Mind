/**
 * vitalChannels — the telemetry channel definitions shared by the suite's
 * sparkline strip and any other view that trends the simulated device stream.
 *
 * Each entry names the field it reads plus the display thresholds that colour
 * it, so a red line always traces back to a number the user can see. These are
 * presentation thresholds for a demo, not clinical decision limits.
 */

/** @param {number} value @param {number} warn @param {number} bad @param {'high'|'low'} dir */
export function vitalTone(value, warn, bad, dir = 'high') {
  if (!Number.isFinite(value)) return 'neutral';
  if (dir === 'low') return value <= bad ? 'bad' : value <= warn ? 'warn' : 'good';
  return value >= bad ? 'bad' : value >= warn ? 'warn' : 'good';
}

export const TELEMETRY_CHANNELS = [
  { key: 'hr', label: 'Heart rate', unit: 'bpm', warn: 100, bad: 120, dir: 'high', decimals: 0 },
  { key: 'spo2', label: 'SpO₂', unit: '%', warn: 94, bad: 90, dir: 'low', decimals: 1 },
  { key: 'systolic', label: 'Systolic BP', unit: 'mmHg', warn: 140, bad: 160, dir: 'high', decimals: 0 },
  { key: 'glucose', label: 'Glucose', unit: 'mg/dL', warn: 140, bad: 180, dir: 'high', decimals: 1 },
  { key: 'respiratoryRate', label: 'Resp. rate', unit: '/min', warn: 20, bad: 24, dir: 'high', decimals: 1 },
  { key: 'temperature', label: 'Temperature', unit: '°C', warn: 37.5, bad: 38.3, dir: 'high', decimals: 1 },
];
