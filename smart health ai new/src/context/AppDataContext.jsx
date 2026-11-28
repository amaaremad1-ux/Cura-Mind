import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { patient as seedPatient, biomarkers as seedBiomarkers } from '../data/patientData.js';
import { DEVICE_PROFILE, MONTHLY } from '../data/syntheticData.js';
import {
  SEED_BLOOD_TESTS,
  SEED_GENETIC_RECORDS,
  SEED_MEDICAL_RECORDS,
} from '../data/appDataSeed.js';
import { DEMO_SIGNALS } from '../data/demoBioSignals.js';
import { SEED_PROFILES, emptyProfileRecords, PROFILE_RECORD_KINDS } from '../data/healthProfiles.js';
import { SEED_HUB_ITEMS, SEED_RESEARCH_RUNS } from '../data/researchSeeds.js';
import { normalizeSignal } from '../lib/signalModel.js';
import { normalizeVariant } from '../lib/geneticModel.js';
import { nextVersion, buildDatasetManifest, createResearchRun } from '../lib/researchOps.js';
import { runResearchImport } from '../lib/importPipeline.js';
import { makeId } from '../lib/provenance.js';
import { dataStore, DATA_MODES } from '../lib/dataStore.js';
import { useOptionalAuth } from './AuthContext.jsx';

/**
 * Normalized application data model for the Human Health Research &
 * Bio-Signal Intelligence Platform.
 *
 * Local mode remains synchronous and offline. Server mode hydrates from
 * `/api/v1/app-state`, migrates a pre-existing local snapshot once (owned by
 * the same account), and writes with ETag compare-and-swap. Seed data is never
 * uploaded before hydration completes.
 */
function seedSignals() {
  return DEMO_SIGNALS.map((s) =>
    normalizeSignal({ ...s, valuesStorage: 'generated-on-demand' }),
  );
}

const AppDataContext = createContext(null);

let uid = 0;
function nextId(prefix) {
  uid += 1;
  return `${prefix}-${Date.now().toString(36)}-${uid}`;
}

const RESEARCH_WORKSPACE_COLLECTIONS = Object.freeze([
  'graphNodes',
  'graphEdges',
  'evidenceSources',
  'evidenceClaims',
  'cohortConfigurations',
  'cohortAnalyses',
  'modelEvaluations',
  'reports',
  'files',
]);

export function normalizeResearchWorkspace(value) {
  const source = value && typeof value === 'object' ? value : {};
  return Object.fromEntries(
    RESEARCH_WORKSPACE_COLLECTIONS.map((collection) => [
      collection,
      Array.isArray(source[collection]) ? source[collection] : [],
    ]),
  );
}

export function upsertResearchWorkspaceRecord(workspace, collection, record) {
  if (!RESEARCH_WORKSPACE_COLLECTIONS.includes(collection)) {
    throw new Error(`Unsupported research workspace collection: ${collection}`);
  }
  if (!record || typeof record !== 'object' || !record.id) {
    throw new Error('Research workspace records must have a stable id');
  }
  const current = normalizeResearchWorkspace(workspace);
  const records = current[collection];
  const index = records.findIndex((item) => item.id === record.id);
  const next = index < 0
    ? [...records, record]
    : records.map((item, itemIndex) => (itemIndex === index ? { ...item, ...record } : item));
  return { ...current, [collection]: next };
}

function normalizeProfileRecords(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return Object.fromEntries(Object.entries(source).map(([profileId, recordSets]) => {
    const records = recordSets && typeof recordSets === 'object' && !Array.isArray(recordSets)
      ? recordSets
      : {};
    return [profileId, {
      ...records,
      ...Object.fromEntries(PROFILE_RECORD_KINDS.map(({ id }) => [
        id,
        Array.isArray(records[id]) ? records[id] : [],
      ])),
    }];
  }));
}

function normalizeSnapshot(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const geneticSeed = Array.isArray(source.geneticRecords)
    ? source.geneticRecords
    : SEED_GENETIC_RECORDS;
  const signalSeed = Array.isArray(source.bioSignals) && source.bioSignals.length
    ? source.bioSignals.map((signal) => normalizeSignal(signal))
    : seedSignals();

  return {
    medicalRecords: Array.isArray(source.medicalRecords)
      ? source.medicalRecords
      : SEED_MEDICAL_RECORDS,
    bloodTests: Array.isArray(source.bloodTests) ? source.bloodTests : SEED_BLOOD_TESTS,
    geneticRecords: geneticSeed.map((record) => ({
      id: record.id || nextId('gn'),
      ...normalizeVariant(record),
    })),
    conversations: Array.isArray(source.conversations) ? source.conversations : [],
    hubItems: Array.isArray(source.hubItems) ? source.hubItems : SEED_HUB_ITEMS,
    bioSignals: signalSeed,
    researchRuns: Array.isArray(source.researchRuns)
      ? source.researchRuns
      : SEED_RESEARCH_RUNS,
    datasetVersions: Array.isArray(source.datasetVersions)
      ? source.datasetVersions
      : [],
    groundTruthLabels: Array.isArray(source.groundTruthLabels)
      ? source.groundTruthLabels
      : [],
    researchWorkspace: normalizeResearchWorkspace(source.researchWorkspace),
    profiles: Array.isArray(source.profiles) && source.profiles.length
      ? source.profiles
      : SEED_PROFILES,
    activeProfileId:
      source.activeProfileId ??
      (Array.isArray(source.profiles) && source.profiles[0]?.id) ??
      SEED_PROFILES[0].id,
    profileRecords:
      normalizeProfileRecords(source.profileRecords),
  };
}

/** Strip transient inline signal buffers before persistence. */
function toPersistedSnapshot(data) {
  const signalsToStore = (data.bioSignals ?? []).map((signal) => {
    const copy = { ...signal };
    delete copy._inlineValues;
    delete copy._inlineTimes;
    delete copy._inlineLabels;
    if (copy.valuesStorage === 'inline') copy.valuesStorage = 'file-reference';
    return copy;
  });
  return {
    medicalRecords: data.medicalRecords ?? [],
    bloodTests: data.bloodTests ?? [],
    geneticRecords: data.geneticRecords ?? [],
    conversations: data.conversations ?? [],
    hubItems: data.hubItems ?? [],
    bioSignals: signalsToStore,
    researchRuns: data.researchRuns ?? [],
    datasetVersions: data.datasetVersions ?? [],
    groundTruthLabels: data.groundTruthLabels ?? [],
    researchWorkspace: normalizeResearchWorkspace(data.researchWorkspace),
    profiles: data.profiles ?? [],
    activeProfileId: data.activeProfileId ?? null,
    profileRecords: data.profileRecords ?? {},
  };
}

function syncErrorMessage(error, fallback) {
  if (error?.status === 401) return 'Your session expired. Sign in again to sync this workspace.';
  if (error?.status === 403) return 'This account is not permitted to sync this workspace.';
  if (error?.status === 0) return 'The API could not be reached. Changes are being kept in this browser.';
  if (typeof error?.detail === 'string') return error.detail;
  return error?.message || fallback;
}

export function AppDataProvider({ children, store = dataStore, authStatus = null }) {
  const auth = useOptionalAuth();
  const effectiveAuthStatus = authStatus ?? auth?.status ?? 'disabled';
  const serverMode = store?.mode === DATA_MODES.SERVER;
  const userId = auth?.user?.user_id ?? null;
  const serverSyncEnabled = serverMode && effectiveAuthStatus === 'authenticated';

  const [initialSnapshot] = useState(() =>
    normalizeSnapshot(serverMode ? null : store.loadSnapshot()),
  );

  const [medicalRecords, setMedicalRecords] = useState(initialSnapshot.medicalRecords);
  const [bloodTests, setBloodTests] = useState(initialSnapshot.bloodTests);
  const [geneticRecords, setGeneticRecords] = useState(initialSnapshot.geneticRecords);
  const [conversations, setConversations] = useState(initialSnapshot.conversations);
  const [hubItems, setHubItems] = useState(initialSnapshot.hubItems);
  const [bioSignals, setBioSignals] = useState(initialSnapshot.bioSignals);
  const [researchRuns, setResearchRuns] = useState(initialSnapshot.researchRuns);
  const [datasetVersions, setDatasetVersions] = useState(initialSnapshot.datasetVersions);
  const [groundTruthLabels, setGroundTruthLabels] = useState(
    initialSnapshot.groundTruthLabels,
  );
  const [researchWorkspace, setResearchWorkspace] = useState(
    initialSnapshot.researchWorkspace,
  );
  const [activeConversationId, setActiveConversationId] = useState(null);

  // ---------- Multi-profile (family) state ----------
  // One record set per profile. The primary profile's data continues to come
  // from the application-wide stores above; these collections hold whatever
  // has been entered for THIS profile on the unified dashboard.
  const [profiles, setProfiles] = useState(initialSnapshot.profiles);
  const [activeProfileId, setActiveProfileIdState] = useState(
    initialSnapshot.activeProfileId,
  );
  const [profileRecords, setProfileRecords] = useState(initialSnapshot.profileRecords);

  const [hydrated, setHydrated] = useState(!serverMode);
  const [dataSync, setDataSync] = useState(() => ({
    mode: store?.mode ?? DATA_MODES.LOCAL,
    status: serverMode ? 'waiting' : 'local',
    hydrated: !serverMode,
    revision: 0,
    etag: null,
    updatedAt: null,
    error: null,
    conflict: null,
    fallback: null,
    source: serverMode ? null : 'local',
  }));

  const etagRef = useRef(null);
  const lastSavedJsonRef = useRef(null);
  const pendingRef = useRef(null);
  const savingRef = useRef(false);
  const conflictRef = useRef(false);
  const saveTimerRef = useRef(null);
  const cancelledRef = useRef(false);

  const applyNormalized = useCallback((normalized) => {
    setMedicalRecords(normalized.medicalRecords);
    setBloodTests(normalized.bloodTests);
    setGeneticRecords(normalized.geneticRecords);
    setConversations(normalized.conversations);
    setHubItems(normalized.hubItems);
    setBioSignals(normalized.bioSignals);
    setResearchRuns(normalized.researchRuns);
    setDatasetVersions(normalized.datasetVersions);
    setGroundTruthLabels(normalized.groundTruthLabels);
    setResearchWorkspace(normalized.researchWorkspace);
    setProfiles(normalized.profiles);
    setActiveProfileIdState(normalized.activeProfileId);
    setProfileRecords(normalized.profileRecords);
    return normalized;
  }, []);

  const applySnapshot = useCallback(
    (raw) => applyNormalized(normalizeSnapshot(raw)),
    [applyNormalized],
  );

  const persistedSnapshot = useMemo(
    () =>
      toPersistedSnapshot({
        medicalRecords,
        bloodTests,
        geneticRecords,
        conversations,
        hubItems,
        bioSignals,
        researchRuns,
        datasetVersions,
        groundTruthLabels,
        researchWorkspace,
        profiles,
        activeProfileId,
        profileRecords,
      }),
    [
      medicalRecords,
      bloodTests,
      geneticRecords,
      conversations,
      hubItems,
      bioSignals,
      researchRuns,
      datasetVersions,
      groundTruthLabels,
      researchWorkspace,
      profiles,
      activeProfileId,
      profileRecords,
    ],
  );
  const snapshotRef = useRef(persistedSnapshot);
  snapshotRef.current = persistedSnapshot;

  // ---------- Server hydration / one-time migration ----------
  useEffect(() => {
    cancelledRef.current = false;
    if (!serverMode || !serverSyncEnabled || hydrated) return undefined;

    let cancelled = false;
    (async () => {
      setDataSync((current) => ({ ...current, status: 'loading', error: null }));
      try {
        const remote = await store.loadRemoteSnapshot();
        if (cancelled) return;

        if (remote.data) {
          const normalized = normalizeSnapshot(remote.data);
          applyNormalized(normalized);
          etagRef.current = remote.etag;
          lastSavedJsonRef.current = JSON.stringify(toPersistedSnapshot(normalized));
          store.claimLocalOwner?.(userId);
          setDataSync({
            mode: store.mode,
            status: 'synced',
            hydrated: true,
            revision: remote.revision,
            etag: remote.etag,
            updatedAt: remote.updatedAt,
            error: null,
            conflict: null,
            fallback: null,
            source: 'server',
          });
        } else {
          const localSnapshot = store.loadSnapshot?.();
          const localOwner = store.getLocalOwner?.();
          const canMigrateLocal =
            Boolean(localSnapshot) && (!localOwner || !userId || localOwner === userId);
          const normalized = normalizeSnapshot(canMigrateLocal ? localSnapshot : null);
          const payload = toPersistedSnapshot(normalized);
          const created = await store.saveRemoteSnapshot(payload, '"0"');
          if (cancelled) return;
          applyNormalized(normalized);
          etagRef.current = created.etag;
          lastSavedJsonRef.current = JSON.stringify(payload);
          store.claimLocalOwner?.(userId);
          setDataSync({
            mode: store.mode,
            status: 'synced',
            hydrated: true,
            revision: created.revision,
            etag: created.etag,
            updatedAt: created.updatedAt,
            error: null,
            conflict: null,
            fallback: null,
            source: canMigrateLocal ? 'migrated-local' : 'seeded',
          });
        }
        setHydrated(true);
      } catch (error) {
        if (cancelled) return;
        const localSnapshot = store.loadSnapshot?.();
        const localOwner = store.getLocalOwner?.();
        const canUseLocal =
          Boolean(localSnapshot) && (!localOwner || !userId || localOwner === userId);
        const normalized = normalizeSnapshot(canUseLocal ? localSnapshot : null);
        applyNormalized(normalized);
        store.saveSnapshot?.(toPersistedSnapshot(normalized));
        lastSavedJsonRef.current = JSON.stringify(toPersistedSnapshot(normalized));
        setDataSync((current) => ({
          ...current,
          status: error?.status === 401 ? 'error' : 'offline',
          hydrated: true,
          error: syncErrorMessage(error, 'The workspace could not be loaded from the server.'),
          fallback: 'local',
        }));
        setHydrated(true);
        if (error?.status === 401) void auth?.refresh?.();
      }
    })();

    return () => {
      cancelled = true;
      cancelledRef.current = true;
    };
  }, [
    applyNormalized,
    auth,
    hydrated,
    serverMode,
    serverSyncEnabled,
    store,
    userId,
  ]);

  // ---------- Serialized compare-and-swap writes ----------
  const flushSave = useCallback(
    async function flush() {
      if (!serverSyncEnabled || savingRef.current || conflictRef.current) return;
      const payload = pendingRef.current;
      if (!payload) return;

      pendingRef.current = null;
      savingRef.current = true;
      setDataSync((current) => ({ ...current, status: 'saving', error: null }));

      try {
        const result = await store.saveRemoteSnapshot(
          payload.snapshot,
          etagRef.current || '"0"',
        );
        etagRef.current = result.etag;
        lastSavedJsonRef.current = payload.json;
        store.claimLocalOwner?.(userId);
        setDataSync((current) => ({
          ...current,
          status: 'synced',
          hydrated: true,
          revision: result.revision,
          etag: result.etag,
          updatedAt: result.updatedAt,
          error: null,
          conflict: null,
          fallback: null,
          source: 'server',
        }));
      } catch (error) {
        if (error?.status === 409) {
          conflictRef.current = true;
          pendingRef.current = null;
          setDataSync((current) => ({
            ...current,
            status: 'conflict',
            conflict: {
              attemptedAt: new Date().toISOString(),
              currentRevision: error.body?.detail?.current_revision ?? null,
              currentEtag: error.body?.detail?.current_etag ?? null,
            },
            error:
              'This workspace changed in another tab. Reload the server copy or explicitly keep this tab’s copy.',
          }));
        } else if (error?.status === 401) {
          store.saveSnapshot?.(payload.snapshot);
          lastSavedJsonRef.current = payload.json;
          setDataSync((current) => ({
            ...current,
            status: 'error',
            fallback: 'local',
            error: syncErrorMessage(error, 'Your session expired.'),
          }));
          void auth?.refresh?.();
        } else {
          store.saveSnapshot?.(payload.snapshot);
          lastSavedJsonRef.current = payload.json;
          setDataSync((current) => ({
            ...current,
            status: 'offline-saved',
            fallback: 'local',
            error: syncErrorMessage(
              error,
              'The server could not be reached. Changes are kept in this browser.',
            ),
          }));
        }
      } finally {
        savingRef.current = false;
        if (pendingRef.current && !conflictRef.current) {
          saveTimerRef.current = setTimeout(() => {
            void flush();
          }, 50);
        }
      }
    },
    [auth, serverSyncEnabled, store, userId],
  );

  useEffect(() => {
    if (!hydrated) return undefined;
    const json = JSON.stringify(persistedSnapshot);
    if (json === lastSavedJsonRef.current) return undefined;

    if (!serverMode) {
      if (store.saveSnapshot?.(persistedSnapshot)) {
        lastSavedJsonRef.current = json;
      }
      return undefined;
    }

    if (!serverSyncEnabled) return undefined;

    if (conflictRef.current) return undefined;

    if (dataSync.fallback === 'local') {
      // Keep a local backup while the server is unavailable. The user must
      // explicitly retry or reload; we never silently overwrite the server.
      store.saveSnapshot?.(persistedSnapshot);
      lastSavedJsonRef.current = json;
      return undefined;
    }

    pendingRef.current = { snapshot: persistedSnapshot, json };
    setDataSync((current) =>
      current.status === 'saving' ? current : { ...current, status: 'dirty' },
    );
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void flushSave();
    }, 650);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    dataSync.fallback,
    flushSave,
    hydrated,
    persistedSnapshot,
    serverMode,
    serverSyncEnabled,
    store,
  ]);

  const reloadFromServer = useCallback(async () => {
    if (!serverMode) return null;
    const remote = await store.loadRemoteSnapshot();
    const normalized = normalizeSnapshot(remote.data ?? {});
    applyNormalized(normalized);
    etagRef.current = remote.etag;
    lastSavedJsonRef.current = JSON.stringify(toPersistedSnapshot(normalized));
    pendingRef.current = null;
    conflictRef.current = false;
    store.claimLocalOwner?.(userId);
    setHydrated(true);
    setDataSync({
      mode: store.mode,
      status: 'synced',
      hydrated: true,
      revision: remote.revision,
      etag: remote.etag,
      updatedAt: remote.updatedAt,
      error: null,
      conflict: null,
      fallback: null,
      source: 'server',
    });
    return remote;
  }, [applyNormalized, serverMode, store, userId]);

  /**
   * Explicit "keep this tab" resolution. It reads the latest ETag first, then
   * writes once. This is the only path that intentionally discards a remote
   * revision, and the UI must label it as such.
   */
  const overwriteServer = useCallback(async () => {
    if (!serverMode) return null;
    const remote = await store.loadRemoteSnapshot();
    const payload = snapshotRef.current;
    const result = await store.saveRemoteSnapshot(payload, remote.etag || '"0"');
    etagRef.current = result.etag;
    lastSavedJsonRef.current = JSON.stringify(payload);
    pendingRef.current = null;
    conflictRef.current = false;
    store.claimLocalOwner?.(userId);
    setDataSync((current) => ({
      ...current,
      status: 'synced',
      revision: result.revision,
      etag: result.etag,
      updatedAt: result.updatedAt,
      error: null,
      conflict: null,
      fallback: null,
      source: 'server',
    }));
    return result;
  }, [serverMode, store, userId]);

  /**
   * Retry after an offline fallback. If the server revision moved, surface a
   * conflict rather than overwriting it.
   */
  const retrySync = useCallback(async () => {
    if (!serverMode) return null;
    const remote = await store.loadRemoteSnapshot();
    const knownRevision = dataSync.revision ?? 0;
    if (remote.revision !== knownRevision && remote.revision !== 0) {
      conflictRef.current = true;
      setDataSync((current) => ({
        ...current,
        status: 'conflict',
        conflict: {
          attemptedAt: new Date().toISOString(),
          currentRevision: remote.revision,
          currentEtag: remote.etag,
        },
        error:
          'The server copy changed while this browser was offline. Reload it or explicitly keep this tab’s copy.',
      }));
      return remote;
    }

    etagRef.current = remote.etag;
    setDataSync((current) => ({
      ...current,
      status: 'synced',
      error: null,
      conflict: null,
      fallback: null,
    }));
    const payload = snapshotRef.current;
    const json = JSON.stringify(payload);
    if (json !== lastSavedJsonRef.current) {
      pendingRef.current = { snapshot: payload, json };
      void flushSave();
    }
    return remote;
  }, [dataSync.revision, flushSave, serverMode, store]);

  // ---------- Medical records ----------
  const addMedicalRecord = useCallback((record) => {
    const stored = {
      id: nextId('mr'),
      status: 'idle',
      extractionAvailable: false,
      extracted: [],
      imported: false,
      uploadedAt: new Date().toISOString(),
      ...record,
    };
    setMedicalRecords((prev) => [stored, ...prev]);
    return stored;
  }, []);

  const updateMedicalRecord = useCallback((id, patch) => {
    setMedicalRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  }, []);

  const deleteMedicalRecord = useCallback((id) => {
    setMedicalRecords((prev) => prev.filter((r) => r.id !== id));
  }, []);

  // ---------- Blood & laboratory ----------
  const addBloodTest = useCallback((entry) => {
    const stored = {
      id: nextId('bt'),
      referenceRange: null,
      referenceSource: null,
      notes: '',
      ...entry,
      date: entry.date || new Date().toISOString().slice(0, 10),
    };
    setBloodTests((prev) => [stored, ...prev]);
    return stored;
  }, []);

  const addBloodTests = useCallback((entries) => {
    const stored = entries.map((e) => ({
      id: nextId('bt'),
      referenceRange: null,
      referenceSource: null,
      notes: '',
      ...e,
    }));
    setBloodTests((prev) => [...stored, ...prev]);
    return stored;
  }, []);

  const deleteBloodTest = useCallback((id) => {
    setBloodTests((prev) => prev.filter((b) => b.id !== id));
  }, []);

  // ---------- Genetic ----------
  const addGeneticRecord = useCallback((record) => {
    const stored = { id: nextId('gn'), ...normalizeVariant(record) };
    setGeneticRecords((prev) => [stored, ...prev]);
    return stored;
  }, []);

  const addGeneticRecords = useCallback((records) => {
    const stored = records.map((r) => ({ id: nextId('gn'), ...normalizeVariant(r) }));
    setGeneticRecords((prev) => [...stored, ...prev]);
    return stored;
  }, []);

  const deleteGeneticRecord = useCallback((id) => {
    setGeneticRecords((prev) => prev.filter((g) => g.id !== id));
  }, []);

  // ---------- Hub ----------
  const addHubItem = useCallback((item) => {
    const stored = {
      id: nextId('hub'),
      status: 'Uploaded',
      linked: { medicalRecordIds: [], labIds: [], geneticIds: [], signalIds: [] },
      uploadedAt: new Date().toISOString(),
      ...item,
    };
    setHubItems((prev) => [stored, ...prev]);
    return stored;
  }, []);

  const updateHubItem = useCallback((id, patch) => {
    setHubItems((prev) => prev.map((h) => (h.id === id ? { ...h, ...patch } : h)));
  }, []);

  const deleteHubItem = useCallback((id) => {
    setHubItems((prev) => prev.filter((h) => h.id !== id));
  }, []);

  // ---------- Bio-signals ----------
  const addBioSignal = useCallback((record, samples) => {
    const stored = normalizeSignal(
      { id: nextId('sig'), ...record },
      samples ? { values: samples.values, times: samples.times, labels: samples.labels } : undefined,
    );
    setBioSignals((prev) => [stored, ...prev]);
    return stored;
  }, []);

  const addBioSignals = useCallback((records) => {
    const stored = records.map((r) => {
      const inline = r._inlineValues ? { values: r._inlineValues, times: r._inlineTimes, labels: r._inlineLabels } : undefined;
      return normalizeSignal({ id: r.id || nextId('sig'), ...r }, inline);
    });
    setBioSignals((prev) => [...stored, ...prev]);
    return stored;
  }, []);

  const updateBioSignal = useCallback((id, patch) => {
    setBioSignals((prev) =>
      prev.map((s) => (s.id === id ? normalizeSignal({ ...s, ...patch }) : s)),
    );
  }, []);

  const deleteBioSignal = useCallback((id) => {
    setBioSignals((prev) => prev.filter((s) => s.id !== id));
  }, []);

  // ---------- Research runs & datasets ----------
  const addResearchRun = useCallback((partial) => {
    const run = createResearchRun(partial);
    setResearchRuns((prev) => [run, ...prev]);
    return run;
  }, []);

  const deleteResearchRun = useCallback((id) => {
    setResearchRuns((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const freezeDataset = useCallback((opts) => {
    const version = opts.version || nextVersion(datasetVersions);
    const manifest = buildDatasetManifest({ ...opts, version });
    setDatasetVersions((prev) => [...prev, manifest]);
    return manifest;
  }, [datasetVersions]);

  const deleteDatasetVersion = useCallback((id) => {
    setDatasetVersions((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const setGroundTruth = useCallback((labels) => {
    setGroundTruthLabels(Array.isArray(labels) ? labels : []);
  }, []);

  const addGroundTruthLabel = useCallback((row) => {
    const stored = { id: makeId('gt'), ...row };
    setGroundTruthLabels((prev) => [...prev, stored]);
    return stored;
  }, []);

  /**
   * Full research import: updates hub status honestly and commits only what
   * parsers actually produced (labs / variants / signals).
   */
  const importResearchFile = useCallback(
    async (file, { declaredCategory = null, subjectId = null } = {}) => {
      const hubId = nextId('hub');
      const placeholder = {
        id: hubId,
        name: file.name,
        category: declaredCategory || 'research',
        status: 'Uploaded',
        format: null,
        filename: file.name,
        source: 'Uploaded file',
        dataClass: 'research-dataset',
        uploadedAt: new Date().toISOString(),
        note: null,
        linked: { medicalRecordIds: [], labIds: [], geneticIds: [], signalIds: [] },
        provenance: null,
      };
      setHubItems((prev) => [placeholder, ...prev]);

      const result = await runResearchImport(file, {
        declaredCategory,
        subjectId,
        onStatus: (status) => {
          setHubItems((prev) =>
            prev.map((h) => (h.id === hubId ? { ...h, status } : h)),
          );
        },
      });

      const labIds = [];
      const geneticIds = [];
      const signalIds = [];

      if (result.labs?.length) {
        const stored = result.labs.map((e) => ({
          id: nextId('bt'),
          referenceRange: e.referenceRange ?? null,
          referenceSource: e.referenceSource ?? (e.referenceRange ? 'dataset-provided' : null),
          notes: '',
          panel: e.panel || 'Custom',
          name: e.name,
          value: e.value,
          unit: e.unit,
          date: e.date || null,
          source: `Uploaded: ${file.name}`,
          sourceClass: 'research-dataset',
          dataClass: 'research-dataset',
          subjectId,
          uploadedAt: new Date().toISOString(),
          extractionMethod: e.extractionMethod || result.provenance?.parser || 'research dataset parser',
          validationStatus: 'source-imported; research use only',
          provenance: {
            ...(e.provenance && typeof e.provenance === 'object' ? e.provenance : {}),
            datasetId: hubId,
            filename: file.name,
            originalName: e.originalName || e.name,
            originalUnit: e.originalUnit ?? e.unit ?? null,
            observationDateSource: e.date ? 'source-provided' : 'missing; not inferred from upload date',
          },
        }));
        setBloodTests((prev) => [...stored, ...prev]);
        labIds.push(...stored.map((s) => s.id));
      }

      if (result.variants?.length) {
        const stored = result.variants.map((r) => ({
          id: nextId('gn'),
          ...normalizeVariant(r),
          sourceClass: 'research-dataset',
          dataClass: 'research-dataset',
          subjectId,
          uploadedAt: new Date().toISOString(),
          provenance: {
            datasetId: hubId,
            filename: file.name,
            limitation: 'Research import; not patient-specific clinical data or interpretation.',
          },
        }));
        setGeneticRecords((prev) => [...stored, ...prev]);
        geneticIds.push(...stored.map((s) => s.id));
      }

      if (result.signals?.length) {
        const stored = result.signals.map((s) => {
          const inline = s._inlineValues
            ? { values: s._inlineValues, times: s._inlineTimes, labels: s._inlineLabels }
            : undefined;
          return normalizeSignal({ ...s, id: s.id || nextId('sig') }, inline);
        });
        setBioSignals((prev) => [...stored, ...prev]);
        signalIds.push(...stored.map((s) => s.id));
      }

      setHubItems((prev) =>
        prev.map((h) =>
          h.id === hubId
            ? {
                ...h,
                name: result.filename || file.name,
                category: result.category,
                status: result.status,
                format: result.format,
                filename: result.filename,
                note: result.note,
                provenance: result.provenance,
                linked: { medicalRecordIds: [], labIds, geneticIds, signalIds },
              }
            : h,
        ),
      );

      return { hubId, result, labIds, geneticIds, signalIds };
    },
    [],
  );

  // ---------- Conversations ----------
  const startConversation = useCallback((title = 'New conversation') => {
    const conv = {
      id: nextId('conv'),
      title,
      createdAt: new Date().toISOString(),
      messages: [],
    };
    setConversations((prev) => [conv, ...prev]);
    setActiveConversationId(conv.id);
    return conv;
  }, []);

  const appendMessage = useCallback((conversationId, message) => {
    const stored = {
      id: nextId('msg'),
      at: new Date().toISOString(),
      ...message,
    };
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId ? { ...c, messages: [...c.messages, stored] } : c,
      ),
    );
    return stored;
  }, []);

  const renameConversation = useCallback((conversationId, title) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, title } : c)),
    );
  }, []);

  const deleteConversation = useCallback((conversationId) => {
    setConversations((prev) => prev.filter((c) => c.id !== conversationId));
    setActiveConversationId((cur) => (cur === conversationId ? null : cur));
  }, []);

  const clearConversations = useCallback(() => {
    setConversations([]);
    setActiveConversationId(null);
  }, []);

  // ---------- Profiles (multi-profile / family) ----------
  const setActiveProfileId = useCallback((id) => {
    setActiveProfileIdState(id);
  }, []);

  const addProfile = useCallback((profile = {}) => {
    const stored = {
      name: 'Unnamed profile',
      relation: 'Other relative',
      age: null,
      sex: 'Other / not stated',
      isPrimary: false,
      heightCm: null,
      weightKg: null,
      flags: [],
      ...profile,
      id: profile.id || nextId('profile'),
      createdAt: new Date().toISOString(),
    };
    setProfiles((prev) => [...prev, stored]);
    setProfileRecords((prev) => ({ ...prev, [stored.id]: emptyProfileRecords() }));
    setActiveProfileIdState(stored.id);
    return stored;
  }, []);

  const updateProfile = useCallback((id, patch) => {
    setProfiles((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }, []);

  /**
   * Removes a family profile and everything entered for it. The primary
   * profile and the last remaining profile can never be removed — the
   * dashboard must always have someone to display.
   */
  const removeProfile = useCallback(
    (id) => {
      const target = profiles.find((p) => p.id === id);
      if (!target || target.isPrimary || profiles.length <= 1) return false;
      const remaining = profiles.filter((p) => p.id !== id);
      setProfiles(remaining);
      setProfileRecords((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      if (activeProfileId === id) setActiveProfileIdState(remaining[0].id);
      return true;
    },
    [profiles, activeProfileId],
  );

  const setProfileFlags = useCallback((id, flags) => {
    setProfiles((prev) => prev.map((p) => (p.id === id ? { ...p, flags } : p)));
  }, []);

  /** Append one entry to a profile collection (labs / vitals / genes / notes). */
  const addProfileRecord = useCallback((profileId, kind, entry) => {
    if (!PROFILE_RECORD_KINDS.some((k) => k.id === kind)) return null;
    const stored = { id: nextId(kind.slice(0, 2)), createdAt: new Date().toISOString(), ...entry };
    setProfileRecords((prev) => {
      const bucket = prev[profileId] ?? emptyProfileRecords();
      return { ...prev, [profileId]: { ...bucket, [kind]: [stored, ...bucket[kind]] } };
    });
    return stored;
  }, []);

  const deleteProfileRecord = useCallback((profileId, kind, id) => {
    setProfileRecords((prev) => {
      const bucket = prev[profileId];
      if (!bucket || !Array.isArray(bucket[kind])) return prev;
      return { ...prev, [profileId]: { ...bucket, [kind]: bucket[kind].filter((e) => e.id !== id) } };
    });
  }, []);

  const clearProfileRecords = useCallback((profileId) => {
    setProfileRecords((prev) => ({ ...prev, [profileId]: emptyProfileRecords() }));
  }, []);

  const saveResearchWorkspaceRecord = useCallback((collection, record) => {
    setResearchWorkspace((previous) =>
      upsertResearchWorkspaceRecord(previous, collection, record),
    );
    return record;
  }, []);

  const removeResearchWorkspaceRecord = useCallback((collection, id) => {
    if (!RESEARCH_WORKSPACE_COLLECTIONS.includes(collection)) return false;
    setResearchWorkspace((previous) => {
      const current = normalizeResearchWorkspace(previous);
      return {
        ...current,
        [collection]: current[collection].filter((record) => record.id !== id),
      };
    });
    return true;
  }, []);

  const value = useMemo(() => {
    const activeConversation =
      conversations.find((c) => c.id === activeConversationId) ?? null;

    // Fall back to the first profile when a stored id no longer exists (e.g.
    // after a family profile was removed in another tab).
    const activeProfile =
      profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? null;
    const activeProfileRecords = activeProfile
      ? (profileRecords[activeProfile.id] ?? emptyProfileRecords())
      : emptyProfileRecords();

    return {
      patient: seedPatient,
      profile: {
        id: seedPatient.id,
        age: seedPatient.age,
        sex: seedPatient.sex,
        height: seedPatient.height,
        weight: seedPatient.weight,
        bmi: seedPatient.bmi,
        physician: seedPatient.physician,
        clinic: seedPatient.clinic,
        flags: seedPatient.flags,
      },
      biomarkers: seedBiomarkers,
      deviceData: DEVICE_PROFILE,
      longitudinalData: MONTHLY,

      medicalRecords,
      bloodTests,
      geneticRecords,
      conversations,
      activeConversation,
      activeConversationId,

      hubItems,
      bioSignals,
      researchRuns,
      datasetVersions,
      groundTruthLabels,
      researchWorkspace,

      profiles,
      activeProfileId,
      activeProfile,
      profileRecords,
      activeProfileRecords,
      getProfileRecords: (profileId) => profileRecords[profileId] ?? emptyProfileRecords(),

      dataMode: store.mode,
      dataHydrated: hydrated,
      dataSync,
      reloadFromServer,
      overwriteServer,
      retrySync,

      addMedicalRecord,
      updateMedicalRecord,
      deleteMedicalRecord,
      addBloodTest,
      addBloodTests,
      deleteBloodTest,
      addGeneticRecord,
      addGeneticRecords,
      deleteGeneticRecord,
      addHubItem,
      updateHubItem,
      deleteHubItem,
      addBioSignal,
      addBioSignals,
      updateBioSignal,
      deleteBioSignal,
      addResearchRun,
      deleteResearchRun,
      freezeDataset,
      deleteDatasetVersion,
      setGroundTruth,
      addGroundTruthLabel,
      importResearchFile,
      startConversation,
      appendMessage,
      renameConversation,
      deleteConversation,
      clearConversations,
      setActiveConversationId,
      addProfile,
      updateProfile,
      removeProfile,
      setActiveProfileId,
      setProfileFlags,
      addProfileRecord,
      deleteProfileRecord,
      clearProfileRecords,
      saveResearchWorkspaceRecord,
      removeResearchWorkspaceRecord,
    };
  }, [
    medicalRecords,
    bloodTests,
    geneticRecords,
    conversations,
    activeConversationId,
    hubItems,
    bioSignals,
    researchRuns,
    datasetVersions,
    groundTruthLabels,
    researchWorkspace,
    addMedicalRecord,
    updateMedicalRecord,
    deleteMedicalRecord,
    addBloodTest,
    addBloodTests,
    deleteBloodTest,
    addGeneticRecord,
    addGeneticRecords,
    deleteGeneticRecord,
    addHubItem,
    updateHubItem,
    deleteHubItem,
    addBioSignal,
    addBioSignals,
    updateBioSignal,
    deleteBioSignal,
    addResearchRun,
    deleteResearchRun,
    freezeDataset,
    deleteDatasetVersion,
    setGroundTruth,
    addGroundTruthLabel,
    importResearchFile,
    startConversation,
    appendMessage,
    renameConversation,
    deleteConversation,
    clearConversations,
    addProfile,
    updateProfile,
    removeProfile,
    setProfileFlags,
    addProfileRecord,
    deleteProfileRecord,
    clearProfileRecords,
    saveResearchWorkspaceRecord,
    removeResearchWorkspaceRecord,
    profiles,
    activeProfileId,
    profileRecords,
    hydrated,
    dataSync,
    reloadFromServer,
    overwriteServer,
    retrySync,
    store.mode,
  ]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside <AppDataProvider>');
  }
  return ctx;
}
