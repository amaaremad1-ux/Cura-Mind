import { describe, expect, it } from 'vitest';
import {
  aucInterval,
  formatInterval,
  inverseNormalCdf,
  normalMultiplier,
  wilsonInterval,
} from './statisticalIntervals.js';

describe('normal multiplier', () => {
  it('matches the standard 95 percent multiplier', () => {
    expect(normalMultiplier(0.95)).toBeCloseTo(1.959964, 5);
    expect(normalMultiplier(0.99)).toBeCloseTo(2.575829, 5);
  });

  it('inverts the normal CDF consistently', () => {
    expect(inverseNormalCdf(0.5)).toBeCloseTo(0, 8);
    expect(inverseNormalCdf(0.975)).toBeCloseTo(1.959964, 5);
  });

  it('refuses probabilities outside the open unit interval', () => {
    expect(inverseNormalCdf(0)).toBeNull();
    expect(inverseNormalCdf(1)).toBeNull();
    expect(normalMultiplier(1)).toBeNull();
  });
});

describe('Wilson score interval', () => {
  it('is centred and symmetric for a balanced sample', () => {
    const interval = wilsonInterval(50, 100);

    expect(interval.estimate).toBe(0.5);
    expect(interval.lower).toBeCloseTo(0.4038, 3);
    expect(interval.upper).toBeCloseTo(0.5962, 3);
    expect(interval.method).toMatch(/Wilson/);
  });

  it('never leaves the unit interval at the boundaries', () => {
    const none = wilsonInterval(0, 10);
    const all = wilsonInterval(10, 10);

    expect(none.lower).toBe(0);
    expect(none.upper).toBeGreaterThan(0.2);
    expect(none.upper).toBeLessThan(0.3);
    expect(all.lower).toBeGreaterThan(0.7);
    expect(all.lower).toBeLessThan(0.8);
    expect(all.upper).toBe(1);
  });

  it('widens as the confidence level rises', () => {
    const ninety = wilsonInterval(8, 20, 0.9);
    const ninetyNine = wilsonInterval(8, 20, 0.99);

    expect(ninetyNine.upper - ninetyNine.lower).toBeGreaterThan(
      ninety.upper - ninety.lower,
    );
  });

  it('returns null for undefined or invalid proportions', () => {
    expect(wilsonInterval(0, 0)).toBeNull();
    expect(wilsonInterval(5, 4)).toBeNull();
    expect(wilsonInterval(-1, 4)).toBeNull();
  });
});

describe('AUROC interval', () => {
  it('produces a bounded Hanley–McNeil interval around the estimate', () => {
    const interval = aucInterval(0.8, 120, 180);

    expect(interval.estimate).toBe(0.8);
    expect(interval.lower).toBeLessThan(0.8);
    expect(interval.upper).toBeGreaterThan(0.8);
    expect(interval.lower).toBeGreaterThanOrEqual(0);
    expect(interval.upper).toBeLessThanOrEqual(1);
    expect(interval.method).toMatch(/Hanley/);
  });

  it('reports clipping rather than hiding it', () => {
    const interval = aucInterval(0.98, 2, 2);

    expect(interval.upper).toBe(1);
    expect(interval.clipped).toBe(true);
  });

  it('requires at least two observations in each class', () => {
    expect(aucInterval(0.8, 1, 50)).toBeNull();
    expect(aucInterval(0.8, 50, 1)).toBeNull();
    expect(aucInterval(1.2, 50, 50)).toBeNull();
  });
});

describe('interval formatting', () => {
  it('states the method instead of showing a bare range', () => {
    expect(formatInterval(wilsonInterval(5, 10))).toMatch(/95% Wilson/);
    expect(formatInterval(null)).toBe('Not computed');
  });
});
