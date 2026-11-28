/**
 * DataStore adapter.
 *
 * Two deployment modes share one interface:
 *
 *   local  -> localStorage snapshot, works offline, no accounts.
 *   server -> FastAPI for health, patient profiles and the full application
 *             snapshot (`/api/v1/app-state`), authenticated by an HttpOnly
 *             session cookie.
 *
 * Server mode uses `loadRemoteSnapshot`/`saveRemoteSnapshot` with a
 * compare-and-swap ETag. The synchronous `loadSnapshot`/`saveSnapshot`
 * methods remain the local cache used for offline mode and one-time migration;
 * they are never presented as the server source of truth.
 *
 * Safety note: a production bundle defaults to server mode unless
 * `VITE_DATA_MODE=local` is set explicitly at build time. The localStorage
 * switch is honoured only by a development build, so a visitor cannot flip a
 * production deployment into an unauthenticated local workspace.
 */

import { requestJson } from './httpClient.js';

export const APP_DATA_STORAGE_KEY = 'sha_appdata_v2';
export const APP_DATA_LEGACY_KEY = 'sha_appdata_v1';
export const APP_DATA_OWNER_KEY = 'sha_appdata_owner_v1';
export const DATA_MODE_OVERRIDE_KEY = 'sha_data_mode';

export const DATA_MODES = Object.freeze({ LOCAL: 'local', SERVER: 'server' });

function readEnv() {
  // Read specific keys statically. Referencing `import.meta.env` as an object
  // makes Vite inline every VITE_* value into the public bundle, including
  // provider keys that must never ship to the browser.
  let base = {};
  try {
    base = {
      VITE_DATA_MODE: import.meta.env.VITE_DATA_MODE,
      VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL,
      DEV: Boolean(import.meta.env.DEV),
      PROD: Boolean(import.meta.env.PROD),
    };
  } catch {
    base = {};
  }

  // Developer convenience only. This override is deliberately unavailable in a
  // production bundle: otherwise any visitor could switch the application into
  // unauthenticated local mode.
  if (base.DEV && typeof window !== 'undefined' && window.localStorage) {
    try {
      const storedMode = window.localStorage.getItem(DATA_MODE_OVERRIDE_KEY);
      if (storedMode) {
        const mode = storedMode.trim().toLowerCase();
        if (mode === DATA_MODES.SERVER || mode === DATA_MODES.LOCAL) {
          return { ...base, VITE_DATA_MODE: mode };
        }
      }
    } catch {
      // localStorage unavailable: keep the build-time configuration.
    }
  }

  return base;
}

const RUNTIME_ENV = readEnv();

export function resolveDataMode(env = RUNTIME_ENV) {
  const requested = String(env?.VITE_DATA_MODE || '').trim().toLowerCase();
  if (requested === DATA_MODES.SERVER) return DATA_MODES.SERVER;
  if (requested === DATA_MODES.LOCAL) return DATA_MODES.LOCAL;
  // A production bundle with no explicit mode must not fall back to an
  // unauthenticated local workspace.
  if (env?.PROD === true) return DATA_MODES.SERVER;
  return DATA_MODES.LOCAL;
}

export function resolveApiBaseUrl(env = RUNTIME_ENV) {
  const raw = String(env?.VITE_API_BASE_URL || '').trim();
  if (!raw) return '';
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('VITE_API_BASE_URL must be an absolute HTTP or HTTPS URL.');
  }
  const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && localHost)) {
    throw new Error('The server API base URL must use HTTPS unless it is localhost or 127.0.0.1.');
  }
  return parsed.toString().replace(/\/+$/, '');
}

function defaultStorage() {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  return window.localStorage;
}

function parseSnapshot(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function createLocalStore({ storage = defaultStorage() } = {}) {
  return {
    mode: DATA_MODES.LOCAL,
    capabilities: Object.freeze({
      health: false,
      auth: false,
      patientProfiles: false,
      appSnapshot: true,
      researchArtifacts: false,
    }),
    loadSnapshot() {
      if (!storage) return null;
      return (
        parseSnapshot(storage.getItem(APP_DATA_STORAGE_KEY)) ||
        parseSnapshot(storage.getItem(APP_DATA_LEGACY_KEY))
      );
    },
    saveSnapshot(snapshot) {
      if (!storage || !snapshot || typeof snapshot !== 'object') return false;
      try {
        storage.setItem(APP_DATA_STORAGE_KEY, JSON.stringify(snapshot));
        return true;
      } catch {
        // Quota exceeded or storage disabled: the provider keeps running
        // in-memory but the caller can see the failure.
        return false;
      }
    },
    clearSnapshot() {
      if (!storage) return false;
      try {
        storage.removeItem(APP_DATA_STORAGE_KEY);
        storage.removeItem(APP_DATA_LEGACY_KEY);
        return true;
      } catch {
        return false;
      }
    },
    getLocalOwner() {
      if (!storage) return null;
      try {
        return storage.getItem(APP_DATA_OWNER_KEY) || null;
      } catch {
        return null;
      }
    },
    claimLocalOwner(userId) {
      if (!storage || !userId) return false;
      try {
        storage.setItem(APP_DATA_OWNER_KEY, String(userId));
        return true;
      } catch {
        return false;
      }
    },
  };
}

function snapshotEnvelope(body) {
  const revision = Number(body?.revision ?? 0);
  return {
    schemaVersion: Number(body?.schema_version ?? 1),
    revision,
    etag: body?.etag ?? (revision > 0 ? `"${revision}"` : null),
    updatedAt: body?.updated_at ?? null,
    data: body?.data ?? null,
  };
}

export function createServerStore({
  baseUrl = resolveApiBaseUrl(),
  fetchImpl = typeof fetch === 'function' ? fetch : null,
  local = createLocalStore(),
} = {}) {
  const api = (path) => `${baseUrl}${path}`;

  return {
    mode: DATA_MODES.SERVER,
    capabilities: Object.freeze({
      health: true,
      auth: true,
      patientProfiles: true,
      appSnapshot: true,
      researchArtifacts: false,
    }),

    // Local cache retained for two honest purposes: one-time migration and a
    // last-resort backup if the API is temporarily unavailable.
    loadSnapshot: () => local.loadSnapshot(),
    saveSnapshot: (snapshot) => local.saveSnapshot(snapshot),
    clearSnapshot: () => local.clearSnapshot(),
    getLocalOwner: () => local.getLocalOwner(),
    claimLocalOwner: (userId) => local.claimLocalOwner(userId),

    async health() {
      return requestJson(api('/api/v1/health'), { fetchImpl });
    },

    async listPatientProfiles(token) {
      return requestJson(api('/api/v1/patient-profiles'), {
        fetchImpl,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    },

    async createPatientProfile(token, profile) {
      return requestJson(api('/api/v1/patient-profiles'), {
        fetchImpl,
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: profile,
      });
    },

    /** Read the authenticated user's server-side application snapshot. */
    async loadRemoteSnapshot() {
      const body = await requestJson(api('/api/v1/app-state'), { fetchImpl });
      return snapshotEnvelope(body);
    },

    /**
     * Compare-and-swap snapshot write.
     *
     * `etag` is the value last returned by the server. Pass `"0"` for the first
     * write. A stale ETag is reported as a 409 ApiError so the provider can
     * present a conflict instead of overwriting another tab's work.
     */
    async saveRemoteSnapshot(snapshot, etag = '"0"') {
      if (!snapshot || typeof snapshot !== 'object') {
        throw new Error('A snapshot object is required.');
      }
      const body = await requestJson(api('/api/v1/app-state'), {
        fetchImpl,
        method: 'PUT',
        headers: { 'If-Match': etag || '"0"' },
        body: { schema_version: 1, data: snapshot },
      });
      return snapshotEnvelope(body);
    },
  };
}

export function createDataStore(options = {}) {
  const mode = options.mode || resolveDataMode();
  const local = createLocalStore(options);
  if (mode === DATA_MODES.SERVER) {
    return createServerStore({ ...options, local });
  }
  return local;
}

/** Shared adapter used by the provider. Overridable in tests. */
export const dataStore = createDataStore();

export function loadSnapshot() {
  return dataStore.loadSnapshot();
}

export function saveSnapshot(snapshot) {
  return dataStore.saveSnapshot(snapshot);
}
