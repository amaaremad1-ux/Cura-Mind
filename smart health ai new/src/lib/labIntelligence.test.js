import { describe, expect, it } from 'vitest';
import {
  flagReferenceRange,
  normalizeLabObservation,
  reconcileLabObservations,
} from './labIntelligence.js';

describe('laboratory normalization and reconciliation', () => {
  it('maps known aliases while preserving the original name and unit without converting values', () => {
    const result = normalizeLabObservation({
      name: 'Fasting blood glucose',
      value: 5.2,
      unit: 'MMOL/L',
    });

    expect(result).toMatchObject({
      originalName: 'Fasting blood glucose',
      name: 'Glucose',
      canonicalCode: 'glucose',
      value: 5.2,
      unit: 'mmol/L',
      originalUnit: 'MMOL/L',
      unitStatus: 'compatible',
    });
    expect(result.provenance.unitNormalization).toContain('no conversion');
  });

  it('retains unknown names and identifies incompatible units for mapped tests', () => {
    expect(normalizeLabObservation({ name: 'Novel marker', value: 2, unit: 'unit-X' }))
      .toMatchObject({ name: 'Novel marker', canonicalCode: null, unit: 'unit-X', unitStatus: 'unclassified' });
    expect(normalizeLabObservation({ name: 'Glucose', value: 2, unit: 'mmHg' }).unitStatus)
      .toBe('incompatible');
    expect(normalizeLabObservation({ name: 'Glucose', value: 2 }).unitStatus).toBe('missing');
  });

  it('flags only source-provided numeric reference ranges, not diagnoses', () => {
    expect(flagReferenceRange(65, '70-99')).toBe('below source-provided reference range');
    expect(flagReferenceRange(80, '70-99')).toBe('within source-provided reference range');
    expect(flagReferenceRange(105, '<100')).toBe('above source-provided reference range');
    expect(flagReferenceRange(105, 'laboratory-specific')).toBeNull();
  });

  it('reports exact duplicates, same-unit conflicts, incompatible units, and mixed units without resolving them', () => {
    const issues = reconcileLabObservations([
      { id: 'a', name: 'Glucose', value: 90, unit: 'mg/dL', date: '2026-01-01', source: 'Lab A' },
      { id: 'b', name: 'Blood glucose', value: 90, unit: 'mg/dL', date: '2026-01-01', source: 'Lab B' },
      { id: 'c', name: 'Glucose', value: 110, unit: 'mg/dL', date: '2026-01-01', source: 'Lab C' },
      { id: 'd', name: 'Glucose', value: 5.0, unit: 'mmol/L', date: '2026-01-01', source: 'Lab D' },
      { id: 'e', name: 'Glucose', value: 12, unit: 'mmHg', date: '2026-01-01', source: 'Lab E' },
    ]);

    expect(issues.duplicates).toHaveLength(1);
    expect(issues.conflicts).toHaveLength(1);
    expect(issues.incompatibleUnits).toHaveLength(1);
    expect(issues.mixedUnits).toHaveLength(1);
    expect(issues.conflicts[0].resolution).toContain('all values preserved');
  });
});
