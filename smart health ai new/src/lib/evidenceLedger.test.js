import { describe, expect, it } from 'vitest';
import {
  VERIFICATION_STATUS,
  createEvidenceClaim,
  createEvidenceSource,
  evaluateEvidenceClaim,
} from './evidenceLedger.js';

describe('evidence ledger', () => {
  it('requires source identity and provenance', () => {
    expect(createEvidenceSource({ sourceId: 's1' }).valid).toBe(false);
    const source = createEvidenceSource({
      sourceId: 's1',
      sourceType: 'dataset',
      origin: 'Recorded dataset export',
      reference: 'CURA-MIND-TEST-DATASET',
    });
    expect(source.valid).toBe(true);
  });

  it('starts claims without fabricated evidence grades', () => {
    const claim = createEvidenceClaim({
      claimId: 'c1',
      claimText: 'The source dataset contains missing observations.',
      modelOrSourceOrigin: 'Data quality module',
    });
    expect(claim.valid).toBe(true);
    expect(claim.claim.evidenceGrade).toBe('unassessed');
    expect(claim.claim.verificationStatus).toBe(VERIFICATION_STATUS.DRAFT);
  });

  it('detects supporting, unsupported, and contradictory evidence from linked IDs', () => {
    const base = createEvidenceClaim({
      claimId: 'c1',
      claimText: 'Example claim',
      modelOrSourceOrigin: 'Test module',
      supportingEvidenceIds: ['source-1'],
      contradictoryEvidenceIds: [],
    }).claim;
    expect(evaluateEvidenceClaim(base, [{ sourceId: 'source-1' }]).evidenceGrade).toBe(
      'supporting',
    );
    expect(evaluateEvidenceClaim(base, []).verificationStatus).toBe(
      VERIFICATION_STATUS.UNSUPPORTED,
    );

    const contradicted = evaluateEvidenceClaim(
      { ...base, contradictoryEvidenceIds: ['source-2'] },
      [{ sourceId: 'source-1' }, { sourceId: 'source-2' }],
    );
    expect(contradicted.verificationStatus).toBe(VERIFICATION_STATUS.CONTRADICTED);
  });
});
