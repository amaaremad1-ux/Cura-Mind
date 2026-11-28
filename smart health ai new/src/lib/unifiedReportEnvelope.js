export const REPORT_ENVELOPE_SCHEMA_VERSION = '1.0.0';

export const REPORT_STATUS = Object.freeze({
  DRAFT: 'draft',
  PRODUCED: 'produced',
  FAILED: 'failed',
  NEEDS_REVIEW: 'needs_human_review',
});

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function createReportEnvelope(input = {}) {
  const errors = [];
  if (!text(input.reportId)) errors.push('Report ID is required');
  if (!text(input.systemId)) errors.push('System ID is required');
  if (!text(input.reportType)) errors.push('Report type is required');
  if (!text(input.timestamp)) errors.push('Timestamp is required');
  if (!text(input.authorizationContext)) {
    errors.push('Authorization context is required');
  }

  const status = Object.values(REPORT_STATUS).includes(input.status)
    ? input.status
    : REPORT_STATUS.DRAFT;

  return {
    valid: errors.length === 0,
    errors,
    report: errors.length
      ? null
      : {
          schemaVersion: REPORT_ENVELOPE_SCHEMA_VERSION,
          reportId: text(input.reportId),
          systemId: text(input.systemId),
          reportType: text(input.reportType),
          timestamp: text(input.timestamp),
          subjectReference: text(input.subjectReference),
          dataSourceReferences: Array.isArray(input.dataSourceReferences)
            ? [...input.dataSourceReferences]
            : [],
          inputSnapshot: input.inputSnapshot && typeof input.inputSnapshot === 'object'
            ? input.inputSnapshot
            : null,
          findings: Array.isArray(input.findings) ? [...input.findings] : [],
          claims: Array.isArray(input.claims) ? [...input.claims] : [],
          evidenceReferences: Array.isArray(input.evidenceReferences)
            ? [...input.evidenceReferences]
            : [],
          metrics: input.metrics && typeof input.metrics === 'object' ? input.metrics : {},
          uncertainty: input.uncertainty ?? null,
          warnings: Array.isArray(input.warnings) ? [...input.warnings] : [],
          limitations: Array.isArray(input.limitations) ? [...input.limitations] : [],
          modelId: text(input.modelId),
          modelVersion: text(input.modelVersion),
          validationStatus: text(input.validationStatus) || 'unvalidated',
          authorizationContext: text(input.authorizationContext),
          provenance: input.provenance && typeof input.provenance === 'object'
            ? input.provenance
            : {},
          auditTrail: Array.isArray(input.auditTrail) ? [...input.auditTrail] : [],
          humanReview: input.humanReview && typeof input.humanReview === 'object'
            ? input.humanReview
            : { status: 'not_requested', reviewerId: null, decision: null },
          outputStatus: status,
        },
  };
}
