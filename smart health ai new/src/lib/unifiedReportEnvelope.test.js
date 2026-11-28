import { describe, expect, it } from 'vitest';
import {
  REPORT_STATUS,
  createReportEnvelope,
} from './unifiedReportEnvelope.js';

describe('unified report envelope', () => {
  it('requires provenance and authorization context', () => {
    const missing = createReportEnvelope({ reportId: 'r1' });
    expect(missing.valid).toBe(false);
    expect(missing.errors).toContain('System ID is required');
    expect(missing.errors).toContain('Authorization context is required');
  });

  it('creates a conservative report with explicit review and validation states', () => {
    const result = createReportEnvelope({
      reportId: 'r1',
      systemId: 'unified-medical-intelligence',
      reportType: 'quality_scorecard',
      timestamp: '2026-11-21T21:00:00Z',
      authorizationContext: 'local-research; source=static-registry',
      limitations: ['This report has not been clinically validated.'],
    });
    expect(result.valid).toBe(true);
    expect(result.report.outputStatus).toBe(REPORT_STATUS.DRAFT);
    expect(result.report.validationStatus).toBe('unvalidated');
    expect(result.report.humanReview.status).toBe('not_requested');
  });
});
