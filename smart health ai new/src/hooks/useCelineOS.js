import { useMemo, useState, useEffect } from 'react';
import { useAppData } from '../context/AppDataContext.jsx';
import { buildProfileHealthSnapshot } from '../lib/healthAggregation.js';
import { fabRiskIndex } from '../lib/fabRiskIndex.js';
import { liveReadingFor, liveHistoryFor } from '../lib/liveVitals.js';

/** Shared live subject state for every Celine OS page (single source of truth). */
export default function useCelineOS() {
  const appData = useAppData() ?? {};
  const {
    profiles = [], activeProfile = null, activeProfileId = null,
    activeProfileRecords = null, bloodTests = [], geneticRecords = [],
    conversations = [], bioSignals = [], setActiveProfileId = null,
  } = appData;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);
  const snapshot = useMemo(() => {
    if (!activeProfile) return null;
    try {
      return buildProfileHealthSnapshot({
        profile: activeProfile, records: activeProfileRecords,
        appStore: { bloodTests, geneticRecords, conversations, bioSignals },
      });
    } catch { return null; }
  }, [activeProfile, activeProfileRecords, bloodTests, geneticRecords, conversations, bioSignals]);
  const live = useMemo(() => (activeProfile ? liveReadingFor(activeProfile, now) : null), [activeProfile, now]);
  const history = useMemo(
    () => (activeProfile ? liveHistoryFor(activeProfile, { atMs: now, count: 24, stepMs: 3600000 }) : []),
    [activeProfile, now],
  );
  const fab = useMemo(() => {
    if (!activeProfile) return null;
    const family = (profiles ?? []).filter((p) => p?.id !== activeProfile.id)
      .map((p) => ({ name: p?.name, relation: p?.relation }));
    try {
      return fabRiskIndex({ snapshot, profile: activeProfile, liveReading: live, family, records: activeProfileRecords });
    } catch { return { score: 50, band: 'moderate' }; }
  }, [activeProfile, profiles, snapshot, live, activeProfileRecords]);
  const meds = useMemo(() => {
    const list = Array.isArray(activeProfileRecords?.meds) ? activeProfileRecords.meds : [];
    return list.map((m) => (typeof m === 'string' ? m : (m?.name ?? m?.drug ?? String(m))));
  }, [activeProfileRecords]);
  return {
    profiles, activeProfile, activeProfileId, activeProfileRecords,
    setActiveProfileId, snapshot, live, history, fab, meds, now,
    shared: { profile: activeProfile, live, fab, meds, snapshot },
  };
}
