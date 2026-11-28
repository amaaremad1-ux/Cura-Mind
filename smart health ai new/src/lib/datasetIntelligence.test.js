import { describe, expect, it } from 'vitest';
import {
  calibrationReport,
  createGroupedTemporalSplit,
  validateNoSplitOverlap,
} from './datasetIntelligence.js';

describe('dataset intelligence split safeguards', () => {
  it('blocks healthcare splitting without a grouping or temporal field', () => {
    const result = createGroupedTemporalSplit([{ value: 1 }]);
    expect(result.valid).toBe(false);
    expect(result.status).toBe('blocked');
  });

  it('creates a chronological split and refuses invalid dates', () => {
    const valid = createGroupedTemporalSplit([
      { id: '1', date: '2026-01-01' },
      { id: '2', date: '2026-02-01' },
      { id: '3', date: '2026-03-01' },
      { id: '4', date: '2026-04-01' },
      { id: '5', date: '2026-05-01' },
    ], { dateField: 'date' });
    expect(valid.valid).toBe(true);
    expect(valid.status).toBe('temporal');
    expect(valid.split.test[0].date).toBe('2026-05-01');

    const invalid = createGroupedTemporalSplit([
      { id: '1', date: 'not-a-date' },
    ], { dateField: 'date' });
    expect(invalid.valid).toBe(false);
  });

  it('keeps group keys in no more than one partition', () => {
    const rows = ['a', 'b', 'c', 'd', 'e', 'f'].flatMap((group) => [
      { patient_id: group, value: 1 },
      { patient_id: group, value: 2 },
    ]);
    const split = createGroupedTemporalSplit(rows, { groupField: 'patient_id' }).split;
    expect(split).not.toBeNull();
    expect(validateNoSplitOverlap({ ...split, groupField: 'patient_id' }).valid).toBe(true);
  });

  it('requires at least three groups for grouped splitting', () => {
    const result = createGroupedTemporalSplit([
      { patient_id: 'a' },
      { patient_id: 'b' },
    ], { groupField: 'patient_id' });
    expect(result.valid).toBe(false);
  });

  it('computes calibration only from usable labeled probabilities', () => {
    const report = calibrationReport([
      { truth: true, probability: 0.8 },
      { truth: false, probability: 0.2 },
      { truth: true, probability: 1.2 },
      { truth: null, probability: 0.5 },
    ]);
    expect(report.status).toBe('computed');
    expect(report.n).toBe(2);
    expect(report.skipped).toBe(2);
    expect(report.bins.length).toBeGreaterThan(0);
  });

  it('does not fabricate calibration for missing probability data', () => {
    expect(calibrationReport([]).status).toBe('unavailable');
  });
});
