import { createReportEnvelope, REPORT_STATUS } from './unifiedReportEnvelope.js';
import { downloadTextFile, reportFileName, reportToJson, reportToMarkdown } from './reportExport.js';

export function createClinicalModuleReview(input = {}) {
  const timestamp = input.timestamp || new Date().toISOString();
  if (!input.systemId || !input.reportType) {
    return {
      valid: false,
      errors: ['System ID and report type are required'],
      report: null,
    };
  }
  const envelope = createReportEnvelope({
    reportId: input.reportId || `${input.systemId || 'clinical-module'}-${Date.now()}`,
    systemId: input.systemId || 'clinical-module',
    reportType: input.reportType || 'clinical-module-draft',
    timestamp,
    subjectReference: input.subjectReference || null,
    dataSourceReferences: Array.isArray(input.sourceReferences) ? input.sourceReferences : [],
    findings: Array.isArray(input.findings) ? input.findings : [],
    evidenceReferences: Array.isArray(input.sourceReferences) ? input.sourceReferences : [],
    uncertainty: input.uncertainty ?? null,
    warnings: Array.isArray(input.warnings) ? input.warnings : [],
    limitations: Array.isArray(input.limitations) ? input.limitations : [],
    metrics: input.metrics && typeof input.metrics === 'object' ? input.metrics : {},
    validationStatus: 'needs-human-review',
    authorizationContext: input.authorizationContext || 'research-or-clinical-draft; no clinical approval',
    provenance: input.provenance && typeof input.provenance === 'object' ? input.provenance : {},
    humanReview: { status: 'pending', reviewerId: null, decision: null },
    status: REPORT_STATUS.NEEDS_REVIEW,
  });
  return envelope;
}

export function exportClinicalModuleReview(report, format = 'json') {
  if (!report) return false;
  if (format === 'md') {
    return downloadTextFile(
      reportFileName(report, 'md'),
      reportToMarkdown(report),
      'text/markdown;charset=utf-8',
    );
  }
  return downloadTextFile(
    reportFileName(report, 'json'),
    reportToJson(report),
    'application/json;charset=utf-8',
  );
}
