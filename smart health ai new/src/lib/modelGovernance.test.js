import { describe, expect, it } from 'vitest';
import { compareEvaluationVersions, evaluateModelOutputs, validateModelInput } from './modelGovernance.js';
import { getRegistryEntry } from './registry.js';

const evaluationInput = {
  id: 'evaluation-test-1',
  artifactId: 'uci-readmission-hist-gradient-boosting',
  dataset: {
    name: 'Research cohort',
    version: 'v1',
    source: 'local-research-data.csv',
  },
  labelDefinition: 'Readmission within 30 days',
  split: 'held-out-test',
  rows: [
    { sampleId: 'a', truth: true, predicted: true, score: 0.9, probability: 0.9 },
    { sampleId: 'b', truth: false, predicted: false, score: 0.1, probability: 0.1 },
    { sampleId: 'c', truth: true, predicted: false, score: 0.4, probability: 0.3 },
    { sampleId: 'd', truth: false, predicted: true, score: 0.8, probability: 0.7 },
  ],
};

describe('model governance evaluation', () => {
  it('computes classification, ranking, and calibration metrics from supplied labeled rows', () => {
    const result = evaluateModelOutputs(evaluationInput);

    expect(result.valid).toBe(true);
    expect(result.evaluation.metrics).toMatchObject({
      auroc: 0.75,
      auprc: 0.833,
      brier: 0.25,
      ece: 0.4,
      recall: 0.5,
      specificity: 0.5,
    });
    expect(result.evaluation.metricAvailability.auroc.status).toBe('computed');
    expect(result.evaluation.intervals.auroc).toMatchObject({
      method: expect.stringMatching(/Hanley/),
    });
    expect(result.evaluation.intervals.recall).toMatchObject({
      method: expect.stringMatching(/Wilson/),
    });
    expect(result.evaluation.intervals.auprc).toBeNull();
    expect(result.report.findings[0].intervals).toEqual(result.evaluation.intervals);
    expect(result.evaluation.confusionMatrix).toEqual({ tp: 1, fp: 1, fn: 1, tn: 1 });
    expect(result.evaluation.calibration).toMatchObject({ n: 4, bins: expect.any(Array) });
    expect(result.report.outputStatus).toBe('needs_human_review');
    expect(result.claim.verificationStatus).toBe('pending_review');
    expect(result.claim.evidenceGrade).toBe('unassessed');
    expect(result.evaluation.validationStatus).toBe('research-evaluation-not-clinical-validation');
    expect(result.report.provenance.leakageCheck).toBe('not-assessable-without-source-split-manifests');
    expect(result.report.inputSnapshot).not.toHaveProperty('rows');
  });

  it('reports absent metrics and missing labels without imputing values', () => {
    const result = evaluateModelOutputs({
      ...evaluationInput,
      rows: [
        { truth: true, predicted: true },
        { truth: false, predicted: false },
        { truth: true, score: 0.8 },
        { predicted: false, score: 0.2 },
      ],
    });

    expect(result.valid).toBe(true);
    expect(result.evaluation.missingData).toMatchObject({
      rowsSupplied: 4,
      rowsWithTruth: 3,
      rowsWithPrediction: 3,
      rowsExcludedFromClassification: 2,
    });
    expect(result.evaluation.metrics.auroc).toBeNull();
    expect(result.evaluation.metricAvailability.auroc.status).toBe('not-computed');
    expect(result.evaluation.metrics.brier).toBeNull();
  });

  it('rejects missing labels, malformed inputs, invalid probabilities, and duplicate sample IDs', () => {
    expect(evaluateModelOutputs({ ...evaluationInput, dataset: null }).errors).toContain(
      'Dataset identity and provenance are required.',
    );
    expect(evaluateModelOutputs({ ...evaluationInput, rows: [] }).errors).toContain(
      'At least one prediction row is required.',
    );
    expect(evaluateModelOutputs({
      ...evaluationInput,
      rows: [{ sampleId: 'x', truth: 'yes', predicted: 1 }],
    }).errors[0]).toMatch(/No rows contain both/);
    expect(evaluateModelOutputs({
      ...evaluationInput,
      rows: [{ sampleId: 'x', truth: true, predicted: true, probability: 1.1 }],
    }).errors).toContain('Row 1 probability must be a finite number from 0 to 1.');
    expect(evaluateModelOutputs({
      ...evaluationInput,
      rows: [
        { sampleId: 'same', truth: true, predicted: true },
        { sampleId: 'same', truth: false, predicted: false },
      ],
    }).errors).toContain('Duplicate sample IDs were supplied; remove duplicates before evaluation.');
  });

  it('compares versions only when dataset, labels, and split match', () => {
    const first = evaluateModelOutputs(evaluationInput).evaluation;
    const second = {
      ...first,
      id: 'evaluation-test-2',
      modelVersion: 'next-source-version',
      metrics: { ...first.metrics, auroc: 0.8 },
    };
    const mismatched = { ...second, dataset: { ...second.dataset, version: 'v2' } };

    expect(compareEvaluationVersions([first, second])).toEqual([
      expect.objectContaining({
        fromVersion: first.modelVersion,
        toVersion: second.modelVersion,
        metricDeltas: expect.objectContaining({ auroc: 0.05 }),
        authorizationEffect: 'none',
      }),
    ]);
    expect(compareEvaluationVersions([first, mismatched])).toEqual([]);
  });

  it('validates model inputs against the existing registry schema', () => {
    const entry = getRegistryEntry('cura-lace-hospital-readmission');
    expect(validateModelInput(entry.governance.inputSchema, {
      losDays: 3,
      admissionType: 'urgent',
      edVisits6m: 1,
      comorbidities: [],
    }).valid).toBe(true);
    expect(validateModelInput(entry.governance.inputSchema, {
      losDays: -1,
      admissionType: 'unknown',
    })).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        'input.losDays must be at least 0',
        'input.admissionType must be one of: emergent, emergency, urgent, elective',
      ]),
    });
  });
});
