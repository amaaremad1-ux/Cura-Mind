import { describe, expect, it } from 'vitest';
import {
  MEDICAL_ENTITY_TYPES,
  SOURCE_CLASSES,
  normalizeLabRecord,
  normalizeMedicalEntity,
  dataQualityScorecard,
} from './unifiedMedicalData.js';

describe('unified medical data contracts', () => {
  it('normalizes a lab record without inventing provenance', () => {
    const result = normalizeLabRecord({
      id: 'lab-1',
      subjectId: 'patient-1',
      name: 'Glucose',
      value: '96',
      unit: 'mg/dL',
      observedAt: '2026-11-20',
      source: 'Hospital lab export',
      sourceClass: SOURCE_CLASSES.RESEARCH_DATASET,
    });

    expect(result.valid).toBe(true);
    expect(result.entity.type).toBe(MEDICAL_ENTITY_TYPES.LAB);
    expect(result.entity.value).toBe(96);
  });

  it('rejects unsupported types and records missing provenance', () => {
    expect(normalizeMedicalEntity({ type: 'unknown', subjectId: 'p1' }).valid).toBe(false);
    const missing = normalizeLabRecord({
      subjectId: 'p1',
      name: 'ALT',
      value: 20,
      sourceClass: SOURCE_CLASSES.UNSPECIFIED,
    });
    expect(missing.valid).toBe(false);
    expect(missing.errors).toContain('Source data class is unspecified');
    expect(missing.errors).toContain('Source provenance is missing');
  });

  it('produces explainable quality findings rather than arbitrary scores', () => {
    const scorecard = dataQualityScorecard([
      {
        type: MEDICAL_ENTITY_TYPES.VITAL,
        subjectId: 'p1',
        name: 'Blood pressure',
        value: 120,
        observedAt: 'not-a-date',
        source: 'Manual entry',
        sourceClass: SOURCE_CLASSES.REAL_USER,
      },
      { type: MEDICAL_ENTITY_TYPES.LAB, subjectId: 'p1', name: 'ALT' },
    ]);

    expect(scorecard.recordCount).toBe(2);
    expect(scorecard.dimensions.schemaIntegrity.total).toBe(2);
    expect(scorecard.dimensions.temporalValidity.findings.length).toBeGreaterThan(0);
  });

  it('detects duplicates without double-counting the record denominator', () => {
    const base = {
      type: MEDICAL_ENTITY_TYPES.VITAL,
      subjectId: 'p1',
      name: 'Systolic blood pressure',
      value: 128,
      unit: 'mmHg',
      observedAt: '2026-01-01',
      source: 'Manual entry',
      sourceClass: SOURCE_CLASSES.REAL_USER,
    };
    const scorecard = dataQualityScorecard([
      { ...base, id: 'v1' },
      { ...base, id: 'v2' },
    ]);

    expect(scorecard.duplicates).toHaveLength(1);
    expect(scorecard.duplicates[0]).toMatchObject({
      name: 'Systolic blood pressure',
      count: 2,
      resolution: 'review-required',
    });
    expect(scorecard.dimensions.completeness.total).toBe(2);
    expect(scorecard.dimensions.completeness.passed).toBe(2);
  });

  it('reports same-day conflicts as unresolved and keeps every value', () => {
    const make = (id, value) => ({
      id,
      type: MEDICAL_ENTITY_TYPES.LAB,
      subjectId: 'p1',
      name: 'Glucose',
      value,
      unit: 'mg/dL',
      observedAt: '2026-01-01',
      source: 'Hospital lab',
      sourceClass: SOURCE_CLASSES.REAL_USER,
    });
    const [conflict] = dataQualityScorecard([
      make('lab-1', 96),
      make('lab-2', 132),
    ]).conflicts;

    expect(conflict).toMatchObject({
      name: 'Glucose',
      values: [96, 132],
      resolution: 'unresolved',
    });
    expect(conflict.note).toMatch(/No value was chosen/);
  });

  it('flags missing, unrecognised and implausible units and values', () => {
    const scorecard = dataQualityScorecard([
      {
        id: 'lab-missing-unit',
        type: MEDICAL_ENTITY_TYPES.LAB,
        subjectId: 'p1',
        name: 'Creatinine',
        value: 1.1,
        observedAt: '2026-01-01',
        source: 'Lab export',
        sourceClass: SOURCE_CLASSES.REAL_USER,
      },
      {
        id: 'lab-unknown-unit',
        type: MEDICAL_ENTITY_TYPES.LAB,
        subjectId: 'p1',
        name: 'Ferritin',
        value: 40,
        unit: 'furlongs',
        observedAt: '2026-01-02',
        source: 'Lab export',
        sourceClass: SOURCE_CLASSES.REAL_USER,
      },
      {
        id: 'lab-nonnumeric',
        type: MEDICAL_ENTITY_TYPES.LAB,
        subjectId: 'p1',
        name: 'Glucose',
        value: 'not measured',
        unit: 'mg/dL',
        observedAt: '2026-01-03',
        source: 'Lab export',
        sourceClass: SOURCE_CLASSES.REAL_USER,
      },
      {
        id: 'lab-negative',
        type: MEDICAL_ENTITY_TYPES.LAB,
        subjectId: 'p1',
        name: 'Glucose',
        value: -4,
        unit: 'mg/dL',
        observedAt: '2026-01-04',
        source: 'Lab export',
        sourceClass: SOURCE_CLASSES.REAL_USER,
      },
    ]);

    expect(scorecard.missingUnits).toEqual([
      expect.objectContaining({ id: 'lab-missing-unit', name: 'Creatinine' }),
    ]);
    expect(scorecard.unknownUnits).toEqual([
      expect.objectContaining({ id: 'lab-unknown-unit', unit: 'furlongs' }),
    ]);
    expect(scorecard.invalidValues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'lab-nonnumeric', reason: 'not-a-number' }),
        expect.objectContaining({ id: 'lab-negative', reason: 'negative-for-analyte' }),
      ]),
    );
    expect(scorecard.dimensions.completeness.findings).toEqual(
      expect.arrayContaining([expect.stringMatching(/Unit is missing for numeric Creatinine/)]),
    );
  });

  it('flags implausible dates instead of accepting them', () => {
    const scorecard = dataQualityScorecard([
      {
        id: 'future',
        type: MEDICAL_ENTITY_TYPES.VITAL,
        subjectId: 'p1',
        name: 'Heart rate',
        value: 70,
        unit: 'bpm',
        observedAt: '2999-01-01',
        source: 'Manual entry',
        sourceClass: SOURCE_CLASSES.REAL_USER,
      },
      {
        id: 'before-1900',
        type: MEDICAL_ENTITY_TYPES.VITAL,
        subjectId: 'p1',
        name: 'Heart rate',
        value: 70,
        unit: 'bpm',
        observedAt: '1899-01-01',
        source: 'Manual entry',
        sourceClass: SOURCE_CLASSES.REAL_USER,
      },
      {
        id: 'after-recorded',
        type: MEDICAL_ENTITY_TYPES.VITAL,
        subjectId: 'p1',
        name: 'Heart rate',
        value: 70,
        unit: 'bpm',
        observedAt: '2026-02-01',
        recordedAt: '2026-01-01',
        source: 'Manual entry',
        sourceClass: SOURCE_CLASSES.REAL_USER,
      },
    ]);

    expect(scorecard.suspiciousDates).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'future', issue: 'future-date' }),
        expect.objectContaining({ id: 'before-1900', issue: 'before-1900' }),
        expect.objectContaining({ id: 'after-recorded', issue: 'observed-after-recorded' }),
      ]),
    );
    expect(scorecard.dimensions.temporalValidity.passed).toBe(0);
  });
});
