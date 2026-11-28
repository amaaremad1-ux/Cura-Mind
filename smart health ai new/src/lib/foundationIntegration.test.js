import { describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  CSRF_COOKIE_NAME,
  readCookie,
  requestJson,
} from './httpClient.js';
import { login, logout, register } from './authClient.js';
import { DATA_MODES } from './dataStore.js';
import { authorizeArtifactUse } from './registryGate.js';
import { listServerRegistry } from './registryClient.js';

describe('HTTP JSON foundation', () => {
  it('reads cookies safely and echoes the CSRF token on unsafe requests', async () => {
    vi.stubGlobal('document', { cookie: `${CSRF_COOKIE_NAME}=csrf-123` });
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: async () => JSON.stringify({ ok: true }),
    });

    await expect(
      requestJson('/api/v1/test', { method: 'POST', body: { a: 1 }, fetchImpl }),
    ).resolves.toEqual({ ok: true });
    expect(readCookie(CSRF_COOKIE_NAME)).toBe('csrf-123');
    expect(fetchImpl.mock.calls[0][1].headers['X-CSRF-Token']).toBe('csrf-123');
  });

  it('maps HTTP failures to typed API errors', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      statusText: 'Conflict',
      text: async () => JSON.stringify({ detail: 'Revision mismatch', code: 'revision_conflict' }),
    });

    await expect(requestJson('/api/v1/test', { fetchImpl })).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      detail: 'Revision mismatch',
      code: 'revision_conflict',
    });
  });

  it('uses shared auth endpoints for login, registration, and logout', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: async () => JSON.stringify({ ok: true }),
    });
    vi.stubGlobal('fetch', fetchImpl);

    await login({ email: 'a@example.test', password: 'secret' });
    await register({ email: 'b@example.test', password: 'secret', display_name: 'B' });
    await logout();

    expect(fetchImpl.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
      ['/api/v1/auth/session', 'POST'],
      ['/api/v1/auth/register/json', 'POST'],
      ['/api/v1/auth/session', 'DELETE'],
    ]);
  });
});

describe('server registry fail-closed behavior', () => {
  it('lists persisted registry entries and preserves null-safe defaults', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: async () =>
        JSON.stringify({ schema_version: 1, count: 1, entries: [{ artifact_id: 'a' }] }),
    });

    await expect(
      listServerRegistry({ baseUrl: 'http://api.test', fetchImpl }),
    ).resolves.toEqual({
      schemaVersion: 1,
      count: 1,
      entries: [{ artifact_id: 'a' }],
    });
  });

  it('blocks server-mode execution when authorization transport is unavailable', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('network down'));
    const decision = await authorizeArtifactUse(
      'cura-multidisease-risk-heuristic',
      'research',
      {
        store: { mode: DATA_MODES.SERVER },
        fetchImpl,
      },
    );

    expect(decision.allowed).toBe(false);
    expect(decision.source).toBe('server-unavailable');
    expect(decision.reason).toMatch(/blocked/i);
  });

  it('allows server-mode authorization only when the server explicitly allows it', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: async () =>
        JSON.stringify({ allowed: true, reason: 'Research use allowed', disclosure_required: true }),
    });
    const decision = await authorizeArtifactUse(
      'uci-readmission-hist-gradient-boosting',
      'research',
      { store: { mode: DATA_MODES.SERVER }, fetchImpl },
    );

    expect(decision.allowed).toBe(true);
    expect(decision.source).toBe('server');
  });
});
