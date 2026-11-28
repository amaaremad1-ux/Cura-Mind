/**
 * OMNI AI privacy and execution guards.
 *
 * These helpers are deliberately small and dependency-free. They do not try
 * to be a full DLP engine. They enforce the rules that matter for this
 * prototype:
 *   - user text is never executed as code, SQL or shell;
 *   - obvious identifiers are removed before any external literature query;
 *   - output text is length-capped so a tool cannot flood the console.
 */

const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE = /(?:\+?\d[\s().-]?){8,}\d/g;
const LONG_ID = /\b(?:MRN|ID|SSN|NHI|NHS)[\s:#-]*[A-Z0-9-]{5,}\b/gi;
const STUDY_SUBJECT_ID = /\b(?:PT|SUBJ|PAT|CASE)[-_][A-Z0-9][A-Z0-9-]{3,}\b/gi;
const BARE_LONG_NUMBER = /\b\d{7,}\b/g;

const FORBIDDEN_EXECUTION = [
  /\b(drop|truncate|alter)\s+table\b/i,
  /\b(select|insert|update|delete)\b[\s\S]{0,80}\b(from|into|where)\b/i,
  /\b(rm\s+-rf|del\s+\/[fsq]|format\s+[a-z]:)\b/i,
  /\b(powershell|cmd\.exe|\/bin\/(?:sh|bash)|os\.system|subprocess|child_process)\b/i,
  /\b(eval|Function)\s*\(/,
];

const MAX_TEXT = 4000;

export function clampText(value, max = MAX_TEXT) {
  const text = String(value ?? '');
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

/** True when the request looks like an attempt to execute code or SQL. */
export function looksLikeExecutionRequest(text) {
  const s = String(text ?? '');
  return FORBIDDEN_EXECUTION.some((re) => re.test(s));
}

/** Redact obvious direct identifiers. Names are not reliably detectable. */
export function redactIdentifiers(text) {
  return String(text ?? '')
    .replace(EMAIL, '[redacted-email]')
    .replace(LONG_ID, '[redacted-id]')
    .replace(STUDY_SUBJECT_ID, '[redacted-subject]')
    .replace(PHONE, '[redacted-number]')
    .replace(BARE_LONG_NUMBER, '[redacted-number]');
}

export function hasPotentialIdentifier(text) {
  return redactIdentifiers(text) !== String(text ?? '');
}

/**
 * Build a literature-search query that contains no patient identifiers.
 * Returns `{ ok, query, reason }`. A refused query is never sent externally.
 */
export function safeLiteratureQuery(text, maxLength = 180) {
  const raw = String(text ?? '').trim();
  if (!raw) return { ok: false, query: '', reason: 'A medical topic is required.' };
  if (hasPotentialIdentifier(raw)) {
    return {
      ok: false,
      query: '',
      reason:
        'The request appears to contain an identifier. External literature search is blocked; only local, non-identifying evidence is shown.',
    };
  }
  // Strip conversational scaffolding so the query stays topical.
  const cleaned = raw
    .replace(/^(please\s+)?(find|search|look up|show|give me)\s+(me\s+)?(research|papers?|evidence|studies?)\s+(about|on|for)?\s*/i, '')
    .replace(/[^\p{L}\p{N}\s()\-:.,/+]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
  if (cleaned.length < 2) {
    return { ok: false, query: '', reason: 'The topic is too short to search.' };
  }
  return { ok: true, query: cleaned, reason: null };
}

/** Tool argument validation shared by the registry. */
export function validateString(value, { label = 'value', min = 1, max = 300 } = {}) {
  const s = String(value ?? '').trim();
  if (s.length < min) return { ok: false, reason: `${label} is required.` };
  if (s.length > max) return { ok: false, reason: `${label} is longer than ${max} characters.` };
  if (looksLikeExecutionRequest(s)) {
    return { ok: false, reason: `${label} contains an execution pattern; arbitrary SQL/shell is not permitted.` };
  }
  return { ok: true, value: s };
}

/** JSON-safe clone that also strips functions (used for tool traces). */
export function plainValue(value, depth = 0) {
  if (depth > 6) return '[depth-limit]';
  if (value == null) return value;
  if (typeof value === 'function') return undefined;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => plainValue(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === 'function') continue;
    out[k] = plainValue(v, depth + 1);
  }
  return out;
}
