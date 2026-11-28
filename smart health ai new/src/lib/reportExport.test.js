import { describe, expect, it, vi } from 'vitest';
import {
  downloadTextFile,
  printReport,
  reportFileName,
  reportToJson,
  reportToMarkdown,
  reportToPrintHtml,
} from './reportExport.js';
import { createReportEnvelope, REPORT_STATUS } from './unifiedReportEnvelope.js';

function buildReport(overrides = {}) {
  const envelope = createReportEnvelope({
    reportId: 'report-test-1',
    systemId: 'research-workspace',
    reportType: 'literature-search-summary',
    timestamp: '2026-11-22T10:00:00.000Z',
    authorizationContext: 'research-workspace; no clinical model execution',
    dataSourceReferences: ['source-a', 'source-b'],
    inputSnapshot: { query: 'hba1c outcomes', limit: 8 },
    findings: [
      { type: 'measured-inventory', label: 'Source count', value: 2 },
    ],
    claims: [{
      claimId: 'claim-1',
      claimText: 'Retrieval was performed.',
      verificationStatus: 'pending_review',
    }],
    metrics: { records: 2 },
    warnings: ['One provider was unavailable.'],
    limitations: ['Bibliographic records only.'],
    validationStatus: 'not-applicable-inventory',
    provenance: { builtFrom: 'persisted workspace records' },
    auditTrail: ['created by test'],
    humanReview: { status: 'pending', reviewerId: null, decision: null },
    status: REPORT_STATUS.NEEDS_REVIEW,
    ...overrides,
  });
  return envelope.report;
}

describe('markdown report export', () => {
  it('renders the report identity, findings, evidence and limitations', () => {
    const markdown = reportToMarkdown(buildReport());

    expect(markdown).toMatch(/^# literature-search-summary/);
    expect(markdown).toContain('**Report ID:** report-test-1');
    expect(markdown).toContain('**Status:** needs_human_review');
    expect(markdown).toContain('**Verification:** not-applicable-inventory');
    expect(markdown).toContain('**Authorization context:** research-workspace; no clinical model execution');
    expect(markdown).toContain('- **query:** hba1c outcomes');
    expect(markdown).toContain('- source-a');
    expect(markdown).toContain('- source-b');
    expect(markdown).toContain('**measured-inventory**');
    expect(markdown).toContain('Retrieval was performed. [pending_review]');
    expect(markdown).toContain('records: 2');
    expect(markdown).toContain('Bibliographic records only.');
    expect(markdown).toContain('created by test');
  });

  it('states that missing sections were not recorded rather than inventing values', () => {
    const markdown = reportToMarkdown(buildReport({
      claims: [],
      metrics: {},
      limitations: [],
      warnings: [],
      auditTrail: [],
      provenance: {},
      humanReview: { status: 'not_requested', reviewerId: null, decision: null },
    }));

    expect(markdown).toContain('## Claims\n\nNot recorded');
    expect(markdown).toContain('## Limitations\n\nNot recorded');
    expect(markdown).toContain('## Findings');
  });

  it('returns an empty string for a missing report', () => {
    expect(reportToMarkdown(null)).toBe('');
    expect(reportToMarkdown('not a report')).toBe('');
  });
});

describe('canonical JSON export', () => {
  it('round-trips the envelope without adding or dropping fields', () => {
    const report = buildReport();
    const parsed = JSON.parse(reportToJson(report));

    expect(parsed).toEqual(report);
    expect(parsed.schemaVersion).toBe('1.0.0');
    expect(parsed.reportId).toBe('report-test-1');
  });

  it('serialises an empty object for a missing report', () => {
    expect(JSON.parse(reportToJson(undefined))).toEqual({});
  });
});

describe('report file naming', () => {
  it('builds a filesystem-safe name from the identity only', () => {
    const report = { reportId: 'Report/Test:1', reportType: 'Literature Summary' };
    expect(reportFileName(report, 'md')).toBe('report-test-1-literature-summary.md');
  });

  it('falls back to a stable name when identity is absent', () => {
    expect(reportFileName(null, 'json')).toBe('cura-report-report.json');
    expect(reportFileName({}, 'weird/extension')).toBe('cura-report-report.weirdextension');
  });
});

describe('print HTML export', () => {
  it('produces a standalone, escaped document with no external assets', () => {
    const html = reportToPrintHtml(buildReport({
      findings: [{ type: '<script>alert(1)</script>', value: 'x' }],
    }));

    expect(html).toMatch(/^<!doctype html>/);
    expect(html).toContain('<title>');
    expect(html).toContain('<h1>');
    expect(html).not.toMatch(/<script>alert/);
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toMatch(/src="http/);
    expect(html).not.toMatch(/href="http/);
    expect(html).toContain('@media print');
  });
});

describe('browser download helper', () => {
  it('creates and revokes an object URL and clicks the anchor', () => {
    const anchor = {
      click: vi.fn(),
      remove: vi.fn(),
      style: {},
      setAttribute: vi.fn(),
    };
    const documentRef = {
      createElement: vi.fn(() => anchor),
      body: { appendChild: vi.fn() },
    };
    const urlRef = {
      createObjectURL: vi.fn(() => 'blob:mock'),
      revokeObjectURL: vi.fn(),
    };

    const result = downloadTextFile('test.json', '{}', 'application/json', {
      documentRef,
      urlRef,
    });

    expect(result).toBe(true);
    expect(anchor.download).toBe('test.json');
    expect(anchor.click).toHaveBeenCalledTimes(1);
    expect(urlRef.createObjectURL).toHaveBeenCalledTimes(1);
    expect(urlRef.revokeObjectURL).toHaveBeenCalledWith('blob:mock');
    expect(anchor.remove).toHaveBeenCalledTimes(1);
  });

  it('returns false when no DOM is available', () => {
    expect(downloadTextFile('x.json', '{}', 'application/json', {
      documentRef: null,
      urlRef: null,
    })).toBe(false);
  });
});

describe('print helper', () => {
  it('returns false without a document', () => {
    expect(printReport(buildReport(), { documentRef: null })).toBe(false);
  });

  it('writes the print view into a hidden iframe', () => {
    const frameDocument = {
      open: vi.fn(),
      write: vi.fn(),
      close: vi.fn(),
      readyState: 'loading',
    };
    const iframe = {
      style: {},
      setAttribute: vi.fn(),
      remove: vi.fn(),
      contentDocument: frameDocument,
      contentWindow: { focus: vi.fn(), print: vi.fn() },
    };
    const documentRef = {
      createElement: vi.fn(() => iframe),
      body: { appendChild: vi.fn() },
    };

    const result = printReport(buildReport(), { documentRef });

    expect(result).toBe(true);
    expect(frameDocument.write).toHaveBeenCalledTimes(1);
    expect(frameDocument.write.mock.calls[0][0]).toMatch(/^<!doctype html>/);
    expect(frameDocument.close).toHaveBeenCalledTimes(1);
    expect(iframe.setAttribute).toHaveBeenCalledWith(
      'title',
      'CURA MIND report print view',
    );
  });
});
