import { requestJson } from './httpClient.js';

/** 
 * Authentication client for CURA MIND.
 * 
 * Communicates with the backend auth endpoints:
 *   POST /api/v1/auth/session   (login with credentials)
 *   GET  /api/v1/auth/session   (get current user/session info)
 *   DELETE /api/v1/auth/session (logout / invalidate server session)
 *   POST /api/v1/auth/register/json (register new user)
 * 
 * Security:
 *   - The access token lives in an HttpOnly cookie (cura_session).
 *     JavaScript never reads it directly.
 *   - CSRF protection via double-submit cookie pattern (cura_csrf + X-CSRF-Token).
 *   - All JSON requests go through the shared requestJson which sends cookies
 *     with credentials: include and echoes the CSRF cookie in headers.
 *   - Auth-exempt paths are defined in the backend; the client respects them.
 */


/** Login with email/password and establish session cookies. */
export async function login(credentials) {
  return requestJson('/api/v1/auth/session', {
    method: 'POST',
    body: credentials,
  });
}

/** Get the current user info from the server session. */
export async function getSession() {
  return requestJson('/api/v1/auth/session', {
    method: 'GET',
  });
}

/** Logout and invalidate the server session. */
export async function logout() {
  return requestJson('/api/v1/auth/session', {
    method: 'DELETE',
  });
}

/** Register a new user account. */
export async function register(payload) {
  return requestJson('/api/v1/auth/register/json', {
    method: 'POST',
    body: payload,
  });
}

/**
 * Create an isolated anonymous session for public OMNI use.
 *
 * The server issues an HttpOnly guest cookie with the built-in `patient` role.
 * No personal data is submitted; this grants no access to another account's
 * records or to researcher/clinician/admin endpoints.
 */
export async function startGuestSession() {
  return requestJson('/api/v1/auth/guest', {
    method: 'POST',
  });
}

/** Check whether a session is currently active (lightweight validation). */
export async function checkAuth() {
  try {
    await getSession();
    return { authenticated: true };
  } catch {
    return { authenticated: false };
  }
}


