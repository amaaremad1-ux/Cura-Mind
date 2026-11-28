import { describe, expect, it } from 'vitest';
import { FAB_BANDS, fabBand, fabRiskIndex } from './fabRiskIndex.js';

describe('FAB risk index', () => {
  it('uses the documented 50-point high-risk boundary', () => {
    expect(fabBand(49.9).id).toBe('medium');
    expect(fabBand(50).id).toBe('high');
    expect(FAB_BANDS.find((band) => band.id === 'high').min).toBe(50);
  });

  it('reports missing inputs instead of inventing a low-risk score', () => {
    const result = fabRiskIndex({
      snapshot: { labFeatures: {}, vitalFeatures: {}, demographics: {} },
      profile: { id: 'profile-empty', name: 'Empty', relation: 'Patient' },
      liveReading: null,
      family: [],
      records: null,
    });

    expect(result.score).toBe(0);
    expect(result.missing.length).toBeGreaterThan(0);
    expect(result.note).toMatch(/not a validated score/i);
  });
});
