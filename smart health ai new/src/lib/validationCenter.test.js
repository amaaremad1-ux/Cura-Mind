import { describe, expect, it } from 'vitest';
import {
  buildUciExperiment,
  buildWorkspaceExperiment,
  buildValidationCenter,
  isEvidenceUsable,
  VALIDATION_EMPTY_MESSAGE,
} from './validationCenter.js';
import evidenceArtifact from '../data/uciReadmissionEvidence.json';

const labelledRows = [
  ...Array.from({ length: 10 }, (_, index) => ({
    id: `tp-${index}`,
    truth: true,
    predicted: true,
    score: 0.9,
  })),
  ...Array.from({ length: 10 }, (_, index) => ({
    id: `tn-${index}`,
    truth: false,
    predicted: false,
    score: 0.1,
  })),
];

describe('validation centre uses real recorded data only', () => {
  it('recognizes the complete committed UCI artifact', () => {
    expect(isEvidenceUsable(evidenceArtifact)).toBe(true);
    const experiment = buildUciExperiment(evidenceArtifact);
    expect(experiment.status).toBe('reported');
    expect(experiment.metrics.length).toBeGreaterThanOrEqual(4);
    const best = [...experiment.metrics].sort((a, b) => b.auroc - a.auroc)[0];
    expect(best.modelId).toBe('hist_gradient_boosting');
    expect(best.auroc).toBeCloseTo(0.6627, 4);
    expect(experiment.split.patientDisjoint).toBe(true);
    expect(experiment.split.partitions.find((part) => part.name === 'test').encounters).toBe(14877);
    expect(experiment.calibration.length).toBeGreaterThan(0);
    expect(experiment.featureImportance.length).toBeGreaterThan(0);
    expect(experiment.limitations.join(' ')).toMatch(/no external validation/i);
  });

  it('refuses to display a metric when the artifact is incomplete', () => {
    const experiment = buildUciExperiment({ status: 'pending' });
    expect(experiment.status).toBe('unavailable');
    expect(experiment.metrics).toEqual([]);
    expect(experiment.charts.metricComparison).toBeNull();
    expect(experiment.limitations[0]).toMatch(/no substitute is generated/i);
  });

  it('computes a benchmark from supplied labelled rows without imputing missing labels', () => {
    const experiment = buildWorkspaceExperiment(
      [...labelledRows, { id: 'missing-label', truth: true }],
      { label: 'Synthetic fixture' },
    );

    expect(experiment.status).toBe('computed');
    expect(experiment.limitations.join(' ')).toMatch(/excluded/i);

    const classification = experiment.metrics.find((row) => row.modelId === 'workspace-classifier');
    expect(classification.confusion).toMatchObject({ tp: 10, tn: 10, fp: 0, fn: 0 });
    expect(classification.accuracy).toBe(1);
    expect(classification.sensitivity).toBe(1);
    expect(classification.specificity).toBe(1);
    expect(classification.intervals).toBeTruthy();

    const auc = experiment.metrics.find((row) => row.modelId === 'workspace-scores');
    expect(auc.auroc).toBe(1);
    expect(experiment.statusLabel).toMatch(/not a held-out or external validation/i);
    expect(experiment.limitations.join(' ')).toMatch(/no patient-disjoint split/i);
  });

  it('shows an honest empty state when no labels are attached', () => {
    const experiment = buildWorkspaceExperiment([]);
    expect(experiment.status).toBe('unavailable');
    expect(experiment.metrics).toEqual([]);
    expect(experiment.limitations[0]).toMatch(/no labelled rows/i);
  });

  it('returns no experiment and no chart when both sources are absent', () => {
    const centre = buildValidationCenter(null, { labels: [] });
    expect(centre.empty).toBe(true);
    expect(centre.availableCount).toBe(0);
    expect(centre.message).toBe(VALIDATION_EMPTY_MESSAGE);
    expect(centre.experiments.every((experiment) => experiment.status === 'unavailable')).toBe(true);
  });

  it('summarises both real sources when the artifact and labels exist', () => {
    const centre = buildValidationCenter(evidenceArtifact, { labels: labelledRows });
    expect(centre.empty).toBe(false);
    expect(centre.availableCount).toBe(2);
    expect(centre.message).toBeNull();
    expect(centre.experiments.map((experiment) => experiment.id)).toEqual([
      'uci-readmission-30d',
      'workspace-labels',
    ]);
  });
});
