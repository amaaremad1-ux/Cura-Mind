import { beforeEach, describe, expect, it } from 'vitest';
import { compareModels, simulateMetrics } from './experimentStore.js';

beforeEach(() => {
  localStorage.clear();
});

describe('experiment metric guard', () => {
  it('never fabricates simulated metrics', () => {
    expect(simulateMetrics({ dataset: 'demo', biomarkers: ['A'], model: 'lr', horizon: 'h12' }))
      .toMatchObject({ status: 'unavailable', simulated: false });
    expect(compareModels()).toEqual([]);
  });
});
