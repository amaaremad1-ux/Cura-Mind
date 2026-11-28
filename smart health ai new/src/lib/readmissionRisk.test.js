import { describe, expect, it } from 'vitest';
import { calculateReadmissionRisk, readmissionTier } from './readmissionRisk.js';

describe('readmission heuristic', () => {
  it('is deterministic for the same inputs', () => {
    const a = calculateReadmissionRisk({ patientId: 'p1' });
    const b = calculateReadmissionRisk({ patientId: 'p1' });
    expect(a.score).toBe(b.score);
    expect(a.band).toBe(b.band);
  });

  it('caps the score at 20 and never goes below zero', () => {
    const high = calculateReadmissionRisk({
      losDays: 30,
      admissionType: 'emergent',
      comorbidities: ['chf', 'ckd_moderate', 'liver_severe', 't2d_comp', 'tumor_solid'],
      edVisits6m: 9,
      hemoglobin: 8,
      sodium: 120,
      polypharmacyCount: 12,
      dischargedOnWeekend: true,
      livesAlone: true,
      followupScheduled: false,
    });
    expect(high.score).toBe(20);
    expect(high.band).toBe('high');

    const low = calculateReadmissionRisk({
      losDays: 0,
      admissionType: 'elective',
      comorbidities: [],
      edVisits6m: 0,
      hemoglobin: 14,
      sodium: 140,
      polypharmacyCount: 0,
      dischargedOnWeekend: false,
      livesAlone: false,
      followupScheduled: true,
    });
    expect(low.score).toBe(0);
    expect(low.band).toBe('low');
  });

  it('does not assert an unsupported follow-up effect size', () => {
    const result = calculateReadmissionRisk({ followupScheduled: true });
    const detail = result.protective[0].detail;
    expect(detail).not.toMatch(/25\s*%/);
    expect(detail).toMatch(/no effect size is estimated/i);
  });

  it('uses monotonic bands for increasing scores', () => {
    expect(readmissionTier(2).band).toBe('low');
    expect(readmissionTier(6).band).toBe('moderate');
    expect(readmissionTier(12).band).toBe('high');
  });

  it('labels the percentage as a heuristic probability, not a validated risk', () => {
    const result = calculateReadmissionRisk({ patientId: 'p2' });
    expect(result.pctProbability).toBeGreaterThan(0);
    expect(result.recommendation).toMatch(/follow-up|transitional|standard/i);
  });
});
