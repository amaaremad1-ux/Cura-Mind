/**
 * Unified report export.
 *
 * Every exporter reads the same Unified Report Envelope. Missing values are
 * rendered as "Not recorded" rather than filled with a plausible default.
 *
 * JSON is the canonical machine-readable form. Markdown and a print stylesheet
 * are provided for human review; the browser's own "Save as PDF" is used
 * instead of claiming a PDF generator that does not exist.
 */

const NOT_RECORDED = 'Not recorded';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function valueOrNotRecorded(value) {
  if (value === null || value === undefined || value === '') return NOT_RECORDED;
  if (Array.isArray(value)) return value.length ? value.map((item) => renderInline(item)).join(', ') : NOT_RECORDED;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function renderInline(value) {
  if (value === null || value === undefined) return NOT_RECORDED;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function lines(title, values) {
  const list = (Array.isArray(values) ? values : [values]).filter(
    (value) => value !== null && value !== undefined && value !== '',
  );
  if (!list.length) return [`## ${title}`, '', NOT_RECORDED, ''];
  return [`## ${title}`, '', ...list.map((value) => `- ${renderInline(value)}`), ''];
}

function findingLines(findings) {
  if (!Array.isArray(findings) || !findings.length) return [NOT_RECORDED];
  return findings.map((finding) => {
    if (finding === null || typeof finding !== 'object') return `- ${renderInline(finding)}`;
    const label = finding.type || finding.title || 'finding';
    const parts = Object.entries(finding)
      .filter(([key]) => key !== 'type' && key !== 'title')
      .map(([key, value]) => `${key}: ${renderInline(value)}`);
    return `- **${label}**${parts.length ? ` — ${parts.join('; ')}` : ''}`;
  });
}

function scopeLines(inputSnapshot) {
  if (!inputSnapshot || typeof inputSnapshot !== 'object') return [NOT_RECORDED];
  const entries = Object.entries(inputSnapshot);
  if (!entries.length) return [NOT_RECORDED];
  return entries.map(([key, value]) => `- **${key}:** ${renderInline(value)}`);
}

/**
 * Convert a report envelope into Markdown without adding facts.
 */
export function reportToMarkdown(report) {
  if (!report || typeof report !== 'object') return '';
  const linesOut = [
    `# ${valueOrNotRecorded(report.reportType)}`,
    '',
    `- **Report ID:** ${valueOrNotRecorded(report.reportId || report.id)}`,
    `- **System:** ${valueOrNotRecorded(report.systemId)}`,
    `- **Schema version:** ${valueOrNotRecorded(report.schemaVersion)}`,
    `- **Created:** ${valueOrNotRecorded(report.timestamp)}`,
    `- **Status:** ${valueOrNotRecorded(report.outputStatus || report.status)}`,
    `- **Verification:** ${valueOrNotRecorded(report.validationStatus)}`,
    `- **Authorization context:** ${valueOrNotRecorded(report.authorizationContext)}`,
    '',
    '## Scope and inputs',
    '',
    ...scopeLines(report.inputSnapshot),
    '',
    ...lines('Data sources', report.dataSourceReferences),
    ...lines('Evidence references', report.evidenceReferences),
    ...lines('Warnings', report.warnings),
    '## Findings',
    '',
    ...findingLines(report.findings),
    '',
    ...lines('Claims', (report.claims || []).map((claim) => {
      if (!claim || typeof claim !== 'object') return claim;
      return `${claim.claimText || claim.claimId || 'Claim'} [${claim.verificationStatus || 'unverified'}]`;
    })),
    ...lines('Metrics', Object.entries(report.metrics || {}).map(([key, value]) => `${key}: ${renderInline(value)}`)),
    ...lines('Limitations', report.limitations),
    ...lines('Human review', report.humanReview ? Object.entries(report.humanReview).map(([key, value]) => `${key}: ${renderInline(value)}`) : []),
    ...lines('Audit trail', (report.auditTrail || []).map((entry) => renderInline(entry))),
    ...lines('Provenance', report.provenance ? Object.entries(report.provenance).map(([key, value]) => `${key}: ${renderInline(value)}`) : []),
    '---',
    '',
    '_Exported from CURA MIND. Review the authorization scope and limitations before sharing._',
    '',
  ];
  return linesOut.join('\n');
}

/** Canonical JSON export. */
export function reportToJson(report) {
  return JSON.stringify(report ?? {}, null, 2);
}

/** Filesystem-safe file name derived only from the report identity. */
export function reportFileName(report, extension = 'json') {
  const raw = `${report?.reportId || report?.id || 'cura-report'}-${report?.reportType || 'report'}`;
  const safe = raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 120) || 'cura-report';
  const ext = String(extension || 'json').toLowerCase().replace(/[^a-z0-9]/g, '') || 'json';
  return `${safe}.${ext}`;
}

/**
 * Print-ready standalone HTML with escaped content and no external assets.
 */
export function reportToPrintHtml(report) {
  const title = escapeHtml(`${report?.reportType || 'CURA MIND report'} · ${report?.reportId || report?.id || 'unidentified'}`);
  const body = escapeHtml(reportToMarkdown(report))
    .replace(/^# (.*)$/gm, '<h1>$1</h1>')
    .replace(/^## (.*)$/gm, '<h2>$1</h2>')
    .replace(/^- (.*)$/gm, '<li>$1</li>')
    .replace(/^---$/gm, '<hr />')
    .replace(/\n{2,}/g, '</p><p>');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #1a202c; margin: 32px; line-height: 1.5; }
  h1 { font-size: 22px; margin: 0 0 12px; }
  h2 { font-size: 16px; margin: 20px 0 8px; border-bottom: 1px solid #cbd5e0; padding-bottom: 4px; }
  li { margin: 2px 0 2px 16px; }
  hr { border: 0; border-top: 1px solid #cbd5e0; margin: 20px 0; }
  p { margin: 8px 0; }
  @media print { body { margin: 0; } }
</style>
</head>
<body><p>${body}</p></body>
</html>`;
}

/**
 * Trigger a browser download. Returns false when the environment has no DOM.
 * The object URL is always revoked.
 */
export function downloadTextFile(filename, content, mimeType = 'text/plain', {
  documentRef = typeof document !== 'undefined' ? document : null,
  urlRef = typeof URL !== 'undefined' ? URL : null,
} = {}) {
  if (!documentRef || !urlRef || typeof Blob === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = urlRef.createObjectURL(blob);
  const anchor = documentRef.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  documentRef.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove?.();
    urlRef.revokeObjectURL(url);
  }
  return true;
}

/**
 * Print a report through a hidden iframe so the browser can offer
 * "Save as PDF". Returns false when the environment cannot print.
 */
export function printReport(report, {
  documentRef = typeof document !== 'undefined' ? document : null,
} = {}) {
  if (!documentRef || typeof reportToPrintHtml !== 'function') return false;
  const iframe = documentRef.createElement('iframe');
  iframe.setAttribute('title', 'CURA MIND report print view');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  documentRef.body.appendChild(iframe);
  const frameDocument = iframe.contentDocument || iframe.contentWindow?.document;
  if (!frameDocument) {
    iframe.remove?.();
    return false;
  }
  frameDocument.open();
  frameDocument.write(reportToPrintHtml(report));
  frameDocument.close();
  const cleanup = () => iframe.remove?.();
  const printFrame = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(cleanup, 0);
    }
  };
  if (frameDocument.readyState === 'complete') {
    setTimeout(printFrame, 0);
  } else {
    iframe.onload = printFrame;
  }
  return true;
}
