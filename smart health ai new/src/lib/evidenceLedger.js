export const EVIDENCE_LEDGER_SCHEMA_VERSION = '1.0.0';

export const VERIFICATION_STATUS = Object.freeze({
  DRAFT: 'draft',
  PENDING: 'pending_review',
  VERIFIED: 'verified',
  CONTRADICTED: 'contradicted',
  UNSUPPORTED: 'unsupported',
});

export const EVIDENCE_GRADE = Object.freeze({
  UNASSESSED: 'unassessed',
  SUPPORTING: 'supporting',
  CONTRADICTORY: 'contradictory',
  CONTEXTUAL: 'contextual',
});

export const EVIDENCE_TYPES = Object.freeze({
  EXTRACTED_FINDING: 'extracted-finding',
  MEASURED_DATA: 'measured-data',
  HYPOTHESIS: 'hypothesis',
  INFERENCE: 'inference',
  RETRIEVAL_EVENT: 'retrieval-event',
  RESEARCH_CLAIM: 'research-claim',
});

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function createEvidenceSource(input = {}) {
  const errors = [];
  if (!text(input.sourceId)) errors.push('Source ID is required');
  if (!text(input.sourceType)) errors.push('Source type is required');
  if (!text(input.origin)) errors.push('Model or source origin is required');
  if (!text(input.title) && !text(input.reference) && !text(input.sourceUrl)) {
    errors.push('A title, reference, or source URL is required');
  }

  return {
    valid: errors.length === 0,
    errors,
    source: errors.length
      ? null
      : {
          sourceId: text(input.sourceId),
          sourceType: text(input.sourceType),
          title: text(input.title),
          sourceUrl: text(input.sourceUrl),
          reference: text(input.reference),
          publicationDate: text(input.publicationDate),
          accessedAt: text(input.accessedAt),
          origin: text(input.origin),
          qualityStatus: text(input.qualityStatus) || 'unassessed',
          qualityDescription: text(input.qualityDescription),
          lastVerified: text(input.lastVerified),
          limitations: Array.isArray(input.limitations) ? [...input.limitations] : [],
        },
  };
}

export function createEvidenceClaim(input = {}) {
  const errors = [];
  const claimText = text(input.claimText);
  if (!claimText) errors.push('Claim text is required');
  if (!text(input.claimId)) errors.push('Claim ID is required');
  if (!text(input.modelOrSourceOrigin)) errors.push('Model or source origin is required');

  const status = Object.values(VERIFICATION_STATUS).includes(input.verificationStatus)
    ? input.verificationStatus
    : VERIFICATION_STATUS.DRAFT;

  return {
    valid: errors.length === 0,
    errors,
    claim: errors.length
      ? null
      : {
          schemaVersion: EVIDENCE_LEDGER_SCHEMA_VERSION,
          claimId: text(input.claimId),
          claimText,
          modelOrSourceOrigin: text(input.modelOrSourceOrigin),
          evidenceType: Object.values(EVIDENCE_TYPES).includes(input.evidenceType)
            ? input.evidenceType
            : EVIDENCE_TYPES.RESEARCH_CLAIM,
          supportingEvidenceIds: Array.isArray(input.supportingEvidenceIds)
            ? [...new Set(input.supportingEvidenceIds)]
            : [],
          contradictoryEvidenceIds: Array.isArray(input.contradictoryEvidenceIds)
            ? [...new Set(input.contradictoryEvidenceIds)]
            : [],
          evidenceGrade: EVIDENCE_GRADE.UNASSESSED,
          verificationStatus: status,
          reviewerStatus: text(input.reviewerStatus) || 'not_reviewed',
          context: text(input.context),
          limitations: Array.isArray(input.limitations) ? [...input.limitations] : [],
        },
  };
}

export function evaluateEvidenceClaim(claim, sources = []) {
  if (!claim) return null;
  const sourceIds = new Set(
    (Array.isArray(sources) ? sources : []).map((source) => source.sourceId).filter(Boolean),
  );
  const supporting = claim.supportingEvidenceIds.filter((id) => sourceIds.has(id));
  const contradictory = claim.contradictoryEvidenceIds.filter((id) => sourceIds.has(id));

  let evidenceGrade = EVIDENCE_GRADE.UNASSESSED;
  if (contradictory.length > 0) evidenceGrade = EVIDENCE_GRADE.CONTRADICTORY;
  else if (supporting.length > 0) evidenceGrade = EVIDENCE_GRADE.SUPPORTING;

  let verificationStatus = claim.verificationStatus;
  if (contradictory.length > 0) verificationStatus = VERIFICATION_STATUS.CONTRADICTED;
  else if (supporting.length === 0) verificationStatus = VERIFICATION_STATUS.UNSUPPORTED;

  return {
    ...claim,
    evidenceGrade,
    verificationStatus,
  };
}
