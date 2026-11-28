import { describe, expect, it } from 'vitest';
import { createClinicalModuleReview } from './clinicalModuleReview.js';

describe('clinical module review envelope', () => {
  it('creates an explicit needs-human-review report', () => {
    const envelope = createClinicalModuleReview({
      systemId: 'xai-explainability',
      reportType: 'synthetic-attribution-review',
      findings: [{ type: 'attribution', value: 'synthetic only' }],
      sourceReferences: ['synthetic-case:SYN-0142'],
      limitations: ['Synthetic data only'],
      uncertainty: { calibrated: false },
    });

    expect(envelope.valid).toBe(true);
    expect(envelope.report.outputStatus).toBe('needs_human_review');
    expect(envelope.report.humanReview.status).toBe('pending');
    expect(envelope.report.validationStatus).toBe('needs-human-review');
  });

  it('rejects missing core report identity fields', () => {
    const envelope = createClinicalModuleReview({
      systemId: null,
      reportType: null,
      reportId: null,
    });
    expect(envelope.valid).toBe(false);
  });
});
