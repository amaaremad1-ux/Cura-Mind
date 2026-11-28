import { describe, expect, it, vi } from 'vitest';
import {
  APP_DATA_LEGACY_KEY,
  APP_DATA_STORAGE_KEY,
  DATA_MODES,
  createDataStore,
  createLocalStore,
  createServerStore,
  resolveDataMode,
  resolveApiBaseUrl,
} from './dataStore.js';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

describe('data mode resolution', () => {
  it('defaults to local when unset or unknown', () => {
    expect(resolveDataMode({})).toBe(DATA_MODES.LOCAL);
    expect(resolveDataMode({ VITE_DATA_MODE: '' })).toBe(DATA_MODES.LOCAL);
    expect(resolveDataMode({ VITE_DATA_MODE: 'cloud' })).toBe(DATA_MODES.LOCAL);
  });

  it('accepts server explicitly', () => {
    expect(resolveDataMode({ VITE_DATA_MODE: 'SERVER' })).toBe(DATA_MODES.SERVER);
  });

  it('accepts HTTPS and local HTTP API bases but rejects unsafe remotes', () => {
    expect(resolveApiBaseUrl({ VITE_API_BASE_URL: 'https://api.example.test/' })).toBe('https://api.example.test');
    expect(resolveApiBaseUrl({ VITE_API_BASE_URL: 'http://127.0.0.1:8000/' })).toBe('http://127.0.0.1:8000');
    expect(() => resolveApiBaseUrl({ VITE_API_BASE_URL: 'http://api.example.test' })).toThrow(/HTTPS/i);
  });

  it('creates a local store by default', () => {
    const store = createDataStore({ storage: memoryStorage() });
    expect(store.mode).toBe(DATA_MODES.LOCAL);
    expect(store.capabilities.appSnapshot).toBe(true);
    expect(store.capabilities.patientProfiles).toBe(false);
  });
});

describe('local store', () => {
  it('round-trips a snapshot', () => {
    const storage = memoryStorage();
    const store = createLocalStore({ storage });
    const snapshot = { medicalRecords: [{ id: 'mr-1' }], activeProfileId: 'p1' };

    expect(store.saveSnapshot(snapshot)).toBe(true);
    expect(store.loadSnapshot()).toEqual(snapshot);
  });

  it('reads the legacy key when the current key is absent', () => {
    const legacy = { conversations: [{ id: 'c1' }] };
    const storage = memoryStorage({ [APP_DATA_LEGACY_KEY]: JSON.stringify(legacy) });
    expect(createLocalStore({ storage }).loadSnapshot()).toEqual(legacy);
  });

  it('prefers the current key over the legacy key', () => {
    const storage = memoryStorage({
      [APP_DATA_LEGACY_KEY]: JSON.stringify({ version: 'old' }),
      [APP_DATA_STORAGE_KEY]: JSON.stringify({ version: 'new' }),
    });
    expect(createLocalStore({ storage }).loadSnapshot()).toEqual({ version: 'new' });
  });

  it('survives malformed JSON and unavailable storage', () => {
    const storage = memoryStorage({ [APP_DATA_STORAGE_KEY]: '{not-json' });
    expect(createLocalStore({ storage }).loadSnapshot()).toBeNull();
    expect(createLocalStore({ storage: null }).saveSnapshot({ a: 1 })).toBe(false);
  });
});

describe('server store', () => {
  it('declares capabilities honestly', () => {
    const store = createServerStore({ baseUrl: 'http://api.test', local: createLocalStore({ storage: memoryStorage() }) });
    expect(store.mode).toBe(DATA_MODES.SERVER);
    expect(store.capabilities.health).toBe(true);
    expect(store.capabilities.patientProfiles).toBe(true);
    expect(store.capabilities.appSnapshot).toBe(true);
    expect(store.capabilities.researchArtifacts).toBe(false);
  });

  it('calls the FastAPI health path', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      text: async () => JSON.stringify({ status: 'healthy' }),
    });
    const store = createServerStore({
      baseUrl: 'http://api.test',
      fetchImpl,
      local: createLocalStore({ storage: memoryStorage() }),
    });

    await expect(store.health()).resolves.toEqual({ status: 'healthy' });
    expect(fetchImpl).toHaveBeenCalledWith(
      'http://api.test/api/v1/health',
      expect.objectContaining({ headers: expect.objectContaining({ Accept: 'application/json' }) }),
    );
  });

  it('sends a bearer token for profile requests and surfaces API errors', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      text: async () => JSON.stringify({ detail: 'Not authenticated' }),
    });
    const store = createServerStore({
      baseUrl: 'http://api.test',
      fetchImpl,
      local: createLocalStore({ storage: memoryStorage() }),
    });

    await expect(store.listPatientProfiles('token-123')).rejects.toThrow('401 Not authenticated');
    const [, options] = fetchImpl.mock.calls[0];
    expect(options.headers.Authorization).toBe('Bearer token-123');
  });

  it('keeps the local cache write path available as an offline backup', () => {
    const storage = memoryStorage();
    const store = createServerStore({ baseUrl: '', local: createLocalStore({ storage }) });
    expect(store.saveSnapshot({ x: 1 })).toBe(true);
    expect(JSON.parse(storage.getItem(APP_DATA_STORAGE_KEY))).toEqual({ x: 1 });
  });
});
