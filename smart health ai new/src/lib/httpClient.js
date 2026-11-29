/**
 * Small JSON HTTP client shared by the browser session, app-state and registry
 * adapters.
 *
 * Security boundaries encoded here:
 *   - cookies are sent with `credentials: "include"`; the access token lives in
 *     an HttpOnly cookie and is never read by JavaScript;
 *   - unsafe requests echo the double-submit CSRF cookie in `X-CSRF-Token`;
 *   - failures become `ApiError` instances carrying the HTTP status so callers
 *     can distinguish "not signed in" (401), "forbidden" (403) and a stale
 *     write (409) without parsing message strings.
 */

export const CSRF_COOKIE_NAME = 'cura_csrf';
export const CSRF_HEADER_NAME = 'X-CSRF-Token';
export const SESSION_COOKIE_NAME = 'cura_session';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const DEFAULT_TIMEOUT_MS = 20_000;

// Resolve both relative auth URLs and absolute data-store URLs through the
// configured backend origin. This keeps cookies and CSRF behavior consistent.
const API_BASE_URL = (() => {
  try {
    let value = String(import.meta.env.VITE_API_BASE_URL || '').trim();
    while (value.endsWith('/')) value = value.slice(0, -1);
    return value;
  } catch {
    return '';
  }
})();

function resolveRequestUrl(url) {
  const value = String(url || '');
  if (!API_BASE_URL || value.startsWith('https://') || value.startsWith('http://')) {
    return value;
  }
  return value.startsWith('/') ? API_BASE_URL + value : API_BASE_URL + '/' + value;
}

export class ApiError extends Error {
  constructor(status, detail, { body = null, code = null } = {}) {
    super(`${status} ${typeof detail === 'string' ? detail : 'Request failed'}`);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.body = body;
    this.code = code;
  }
}

export function isApiError(error) {
  return error instanceof ApiError;
}

export function readCookie(name, cookieSource) {
  if (typeof name !== 'string' || !name) return null;
  const source =
    cookieSource ?? (typeof document !== 'undefined' ? document.cookie || '' : '');
  if (!source) return null;
  for (const part of source.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    if (key !== name) continue;
    const raw = part.slice(index + 1).trim();
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return null;
}

function detailFromBody(body, fallback) {
  if (body == null) return fallback;
  if (typeof body === 'string') return body;
  if (typeof body === 'object') {
    const detail = body.detail ?? body.message ?? body.error;
    if (typeof detail === 'string') return detail;
    if (detail && typeof detail === 'object' && typeof detail.message === 'string') {
      return detail.message;
    }
  }
  return fallback;
}

function codeFromBody(body) {
  if (body && typeof body === 'object' && typeof body.code === 'string') return body.code;
  return null;
}

/**
 * Perform one JSON request.
 *
 * @param {string} url absolute or same-origin URL
 * @param {object} options
 * @param {Function} options.fetchImpl fetch implementation (injectable in tests)
 * @param {string} [options.method]
 * @param {object} [options.body]
 * @param {object} [options.headers]
 * @param {number} [options.timeoutMs]
 */
export async function requestJson(url, options = {}) {
  const {
    fetchImpl = typeof fetch === 'function' ? fetch : null,
    method = 'GET',
    body,
    headers,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = options;

  if (!fetchImpl) throw new Error('fetch is unavailable in this environment');

  const verb = String(method || 'GET').toUpperCase();
  const requestHeaders = { Accept: 'application/json', ...(headers || {}) };
  if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
  if (!SAFE_METHODS.has(verb)) {
    const csrf = readCookie(CSRF_COOKIE_NAME);
    if (csrf && !requestHeaders[CSRF_HEADER_NAME]) {
      requestHeaders[CSRF_HEADER_NAME] = csrf;
    }
  }

  const controller =
    typeof AbortController === 'function' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  let response;
  try {
    response = await fetchImpl(resolveRequestUrl(url), {
      method: verb,
      credentials: 'include',
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller?.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ApiError(0, 'The request timed out. Check the API service and retry.', {
        code: 'timeout',
      });
    }
    throw new ApiError(0, error?.message || 'The API could not be reached.', {
      code: 'network',
    });
  } finally {
    if (timer) clearTimeout(timer);
  }

  const text = await response.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const fallback = response.statusText || 'Request failed';
    throw new ApiError(response.status, detailFromBody(parsed, fallback), {
      body: parsed,
      code: codeFromBody(parsed),
    });
  }

  return parsed;
}


/**
 * Perform a multipart request without setting Content-Type manually; the
 * browser must add the FormData boundary. Cookies and CSRF behavior match
 * requestJson so private document uploads use the same Cura Mind session.
 */
export async function requestMultipart(url, formData, options = {}) {
  const {
    fetchImpl = typeof fetch === 'function' ? fetch : null,
    method = 'POST',
    headers,
    timeoutMs = 60_000,
  } = options;

  if (!fetchImpl) throw new Error('fetch is unavailable in this environment');
  if (!(formData instanceof FormData)) throw new TypeError('A FormData body is required');

  const verb = String(method || 'POST').toUpperCase();
  const requestHeaders = { Accept: 'application/json', ...(headers || {}) };
  if (!SAFE_METHODS.has(verb)) {
    const csrf = readCookie(CSRF_COOKIE_NAME);
    if (csrf && !requestHeaders[CSRF_HEADER_NAME]) {
      requestHeaders[CSRF_HEADER_NAME] = csrf;
    }
  }

  const controller =
    typeof AbortController === 'function' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  let response;
  try {
    response = await fetchImpl(resolveRequestUrl(url), {
      method: verb,
      credentials: 'include',
      headers: requestHeaders,
      body: formData,
      signal: controller?.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new ApiError(0, 'The upload timed out. Check the API service and retry.', {
        code: 'timeout',
      });
    }
    throw new ApiError(0, error?.message || 'The API could not be reached.', {
      code: 'network',
    });
  } finally {
    if (timer) clearTimeout(timer);
  }

  const text = await response.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const fallback = response.statusText || 'Request failed';
    throw new ApiError(response.status, detailFromBody(parsed, fallback), {
      body: parsed,
      code: codeFromBody(parsed),
    });
  }
  return parsed;
}
