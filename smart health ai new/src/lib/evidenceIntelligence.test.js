import { describe, expect, it } from 'vitest';
import {
  assessEvidenceReliability,
  buildBiasAndGeneralizationChecks,
  createEvidenceRelationship,
  createReproducibilityManifest,
  detectEvidenceContradictions,
} from './evidenceIntelligence.js';

describe('evidence intelligence', () => {
  it('requires an honest appraised status instead of inventing a score', () => {
    const report = assessEvidenceReliability();
    expect(report.status).toBe('unassessed');
    expect(report.summary.unknown).toBe(8);
  });

  it('creates source-linked relationships and rejects incomplete edges', () => {
    expect(createEvidenceRelationship({
      fromId: 'lab-glucose',
      toId: 'observation-prediabetes',
      relationship: 'associated-with',
      sourceId: 'source-1',
      confidence: 'low',
    }).valid).toBe(true);
    expect(createEvidenceRelationship({ relationship: 'associated-with' }).valid).toBe(false);
  });

  it('preserves contradictory sources as unresolved', () => {
    const contradictions = detectEvidenceContradictions([{
      claimId: 'claim-1',
      claimText: 'The effect is positive',
      contradictoryEvidenceIds: ['source-2'],
    }]);
    expect(contradictions).toHaveLength(1);
    expect(contradictions[0].resolution).toBe('unresolved');
  });

  it('reports data limitations and external-validation gaps', () => {
    const report = buildBiasAndGeneralizationChecks({
      sampleSize: 40,
      missingRate: 0.25,
      groups: [],
      externalValidation: false,
    });
    expect(report.status).toBe('needs-review');
    expect(report.warnings.join(' ')).toMatch(/small sample/i);
    expect(report.warnings.join(' ')).toMatch(/missingness/i);
  });

  it('requires a reproducibility manifest identity and version fields', () => {
    expect(createReproducibilityManifest({ experimentId: 'exp-1' }).valid).toBe(false);
    const manifest = createReproducibilityManifest({
      experimentId: 'exp-1',
      datasetVersion: 'v1',
      modelVersion: 'm1',
      softwareVersion: '1.0.0',
      splitMethod: 'group-held-out',
      seed: 42,
    });
    expect(manifest.valid).toBe(true);
    expect(manifest.manifest.seed).toBe(42);
  });
});
