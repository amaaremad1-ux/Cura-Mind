import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Panel, ProtoTag, Badge } from '../ui/index.js';
import Icon from '../icons.jsx';
import MedicalDisclaimer from '../MedicalDisclaimer.jsx';
import { useAppData } from '../../context/AppDataContext.jsx';
import { buildProfileHealthSnapshot } from '../../lib/healthAggregation.js';
import { fabRiskIndex } from '../../lib/fabRiskIndex.js';
import { liveReadingFor, liveHistoryFor, LIVE_FEED_SOURCE } from '../../lib/liveVitals.js';
import { toggleTraumaMode, useTraumaMode } from '../../lib/traumaModeStore.js';
import useBiometricPulse from '../../hooks/useBiometricPulse.js';
import useModularLayout from '../../hooks/useModularLayout.js';

import CelineParticleCanvas from './CelineParticleCanvas.jsx';
import CommandPalette from './CommandPalette.jsx';
import DigitalTwinMesh from './DigitalTwinMesh.jsx';
import VitalSparkline, { VitalTelemetryStrip } from './VitalSparkline.jsx';
import KineticFlowLines from './KineticFlowLines.jsx';
import SpatialParallax from './SpatialParallax.jsx';
import TraumaHud from './TraumaHud.jsx';
import QuantumSandbox from './QuantumSandbox.jsx';
import TemporalReplay from './TemporalReplay.jsx';
import DicomViewer from './DicomViewer.jsx';
import OrganZoom from './OrganZoom.jsx';
import SpatialGenomeCanvas from './SpatialGenomeCanvas.jsx';
import HematologyModule from './HematologyModule.jsx';
import BloodGasInspector from './BloodGasInspector.jsx';
import ImmuneGuard from './ImmuneGuard.jsx';
import VoiceDictationButton from './VoiceDictationButton.jsx';

import ModuleWarning from './ModuleWarning.jsx';
import ModuleXai from './ModuleXai.jsx';
import ModuleMortality from './ModuleMortality.jsx';
import ModuleTwin from './ModuleTwin.jsx';
import ModuleIcu from './ModuleIcu.jsx';
import ModuleDisaster from './ModuleDisaster.jsx';
import ModulePgx from './ModulePgx.jsx';
import ModuleDosing from './ModuleDosing.jsx';
import ModuleTele from './ModuleTele.jsx';
import ModuleGeo from './ModuleGeo.jsx';
import ModuleVoice from './ModuleVoice.jsx';
import ModuleFhir from './ModuleFhir.jsx';
import ModuleAudit from './ModuleAudit.jsx';

/** Tab metadata — also the search index used by the Ctrl+K palette. */
const MODULE_INDEX = [
  { id: 'warning', n: '1', label: 'Early Warning', keywords: 'news ews deterioration escalation score' },
  { id: 'xai', n: '2', label: 'Explainable Risk', keywords: 'shap explainability drivers contribution' },
  { id: 'mortality', n: '3', label: 'Mortality Composite', keywords: 'survival mortality outcome composite' },
  { id: 'twin', n: '4', label: 'Digital Twin', keywords: 'simulation what-if organ failure trajectory' },
  { id: 'icu', n: '5', label: 'ICU Triage', keywords: 'intensive care bed allocation triage severity' },
  { id: 'disaster', n: '6', label: 'Disaster Triage', keywords: 'mass casualty start sieve field triage' },
  { id: 'pgx', n: '7', label: 'Pharmacogenomics', keywords: 'gene drug metabolism cyp450 interaction' },
  { id: 'geo', n: '8', label: 'Geo-Epidemiology', keywords: 'map region cluster prevalence geography' },
  { id: 'voice', n: '9', label: 'Voice Scribe', keywords: 'speech dictation soap note transcription' },
  { id: 'fhir', n: '10', label: 'FHIR Export', keywords: 'interoperability bundle json hl7 export' },
  { id: 'audit', n: '11', label: 'Crypto Audit', keywords: 'hash chain integrity tamper evidence log' },
  { id: 'dosing', n: '12', label: 'Dose Adaptor', keywords: 'renal dosing bsa creatinine clearance pediatric' },
  { id: 'tele', n: '13', label: 'Tele-Triage', keywords: 'remote monitoring home escalation adherence' },
];

const TREND_WINDOW = { count: 24, stepMs: 3600000 };

/**
 * CelineDashboard — the tabbed home of the 13 championship modules.
 *
 * Every module receives the SAME live application state (active profile, its
 * records, the simulated device reading and the FAB index) so the numbers in
 * one tab can never disagree with another. Nothing is hard-coded per tab.
 *
 * The stage itself is layered: an auto-moving ambient canvas at z-0, and the
 * glass panels, telemetry strip, body mesh and tabs above it at z-10.
 *
 * The suite is a research prototype: each module labels its own output, and
 * the shared disclaimer at the bottom restates that none of it is a diagnosis.
 */
export default function CelineDashboard() {
  const navigate = useNavigate();
  const trauma = useTraumaMode();
  const appData = useAppData() ?? {};
  const {
    profiles = [],
    activeProfile = null,
    activeProfileId = null,
    activeProfileRecords = null,
    bloodTests = [],
    geneticRecords = [],
    conversations = [],
    bioSignals = [],
    setActiveProfileId = null,
  } = appData;

  const [tab, setTab] = useState('warning');
  const [now, setNow] = useState(() => Date.now());
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  /* Ctrl+K / Cmd+K opens the palette from anywhere in the app. */
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const snapshot = useMemo(() => {
    if (!activeProfile) return null;
    try {
      return buildProfileHealthSnapshot({
        profile: activeProfile,
        records: activeProfileRecords,
        appStore: { bloodTests, geneticRecords, conversations, bioSignals },
      });
    } catch {
      return null;
    }
  }, [activeProfile, activeProfileRecords, bloodTests, geneticRecords, conversations, bioSignals]);

  const live = useMemo(
    () => (activeProfile ? liveReadingFor(activeProfile, now) : null),
    [activeProfile, now],
  );

  /** 24 hourly samples from the same generator that produced `live`. */
  const history = useMemo(
    () => (activeProfile ? liveHistoryFor(activeProfile, { atMs: now, ...TREND_WINDOW }) : []),
    [activeProfile, now],
  );

  const fab = useMemo(() => {
    if (!activeProfile) return null;
    const family = (profiles ?? [])
      .filter((p) => p?.id !== activeProfile.id)
      .map((p) => ({ name: p?.name, relation: p?.relation }));
    return fabRiskIndex({
      snapshot,
      profile: activeProfile,
      liveReading: live,
      family,
      records: activeProfileRecords,
    });
  }, [activeProfile, profiles, snapshot, live, activeProfileRecords]);

  /* Organic biometric pulse: blur + glow periods follow HRV/respiration. */
  const pulseStyle = useBiometricPulse(live);

  const meds = useMemo(() => {
    const list = Array.isArray(activeProfileRecords?.meds) ? activeProfileRecords.meds : [];
    return list.map((m) => (typeof m === 'string' ? m : (m?.name ?? m?.drug ?? String(m))));
  }, [activeProfileRecords]);

  const shared = { profile: activeProfile, live, fab, meds, snapshot };

  const closePalette = useCallback(() => setPaletteOpen(false), []);
  const openModule = useCallback((id) => {
    if (MODULE_INDEX.some((m) => m.id === id)) setTab(id);
  }, []);
  const selectProfile = useCallback(
    (id) => {
      if (typeof setActiveProfileId === 'function') setActiveProfileId(id);
    },
    [setActiveProfileId],
  );

  const TABS = useMemo(() => [
    { id: 'warning', label: '1 · Early Warning', node: <ModuleWarning {...shared} /> },
    { id: 'xai', label: '2 · Explainable Risk', node: <ModuleXai {...shared} /> },
    { id: 'mortality', label: '3 · Mortality Composite', node: <ModuleMortality {...shared} /> },
    { id: 'twin', label: '4 · Digital Twin', node: <ModuleTwin {...shared} /> },
    { id: 'icu', label: '5 · ICU Triage', node: <ModuleIcu {...shared} /> },
    { id: 'disaster', label: '6 · Disaster Triage', node: <ModuleDisaster {...shared} /> },
    { id: 'pgx', label: '7 · Pharmacogenomics', node: <ModulePgx {...shared} /> },
    { id: 'geo', label: '8 · Geo-Epidemiology', node: <ModuleGeo {...shared} /> },
    { id: 'voice', label: '9 · Voice Scribe', node: <ModuleVoice {...shared} onNavigate={navigate} /> },
    { id: 'fhir', label: '10 · FHIR Export', node: <ModuleFhir {...shared} /> },
    { id: 'audit', label: '11 · Crypto Audit', node: <ModuleAudit {...shared} /> },
    { id: 'dosing', label: '12 · Dose Adaptor', node: <ModuleDosing {...shared} /> },
    { id: 'tele', label: '13 · Tele-Triage', node: <ModuleTele {...shared} /> },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [activeProfile, live, fab, meds, snapshot, navigate]);

  /* Drag-and-drop modular grid: persisted order, move + resize controls. */
  const TAB_IDS = useMemo(() => TABS.map((t) => t.id), [TABS]);
  const { ordered, move, resize, reset } = useModularLayout(TAB_IDS);
  const byId = useMemo(() => Object.fromEntries(TABS.map((t) => [t.id, t])), [TABS]);
  const visibleTabs = trauma ? ordered.filter((l) => ['warning', 'voice', 'dosing', 'xai', 'twin', 'icu'].includes(l.id)) : ordered;

  const active = TABS.find((t) => t.id === tab) ?? TABS[0];
  const paletteModules = MODULE_INDEX.map((m) => ({
    id: m.id,
    label: `${m.n} · ${m.label}`,
    keywords: m.keywords,
  }));

  return (
    <div className={`celine-suite celine-stage${trauma ? ' trauma' : ''}`} style={pulseStyle}>
      <CelineParticleCanvas />
      <TraumaHud onJump={(id) => setTab(id)} />

      <div className="celine-suite-content">
        <div className="page-header" style={{ marginBottom: 14 }}>
          <div>
            <h1 className="page-title">Clinical Suite — 13 Championship Modules</h1>
            <p className="page-subtitle">
              One shared subject state ({activeProfile?.name ?? 'no active profile'}) feeds every
              module: early warning, explainable risk, mortality, digital twin, ICU and disaster
              triage, pharmacogenomics, geo-epidemiology, voice scribe, FHIR export, cryptographic
              audit, dose adaptation and remote tele-triage.
            </p>
          </div>
          <div className="celine-header-actions">
            <button
              type="button"
              className="btn cmdk-trigger"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
            >
              <Icon name="search" size={14} />
              <span>Search suite</span>
              <kbd>Ctrl</kbd>
              <kbd>K</kbd>
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={trauma}
              className={`btn trauma-switch${trauma ? ' on' : ''}`}
              onClick={toggleTraumaMode}
              title="Trauma Mode recolours the ambient field and panel borders for emergency review"
            >
              <span className="trauma-track" aria-hidden="true">
                <span className="trauma-knob" />
              </span>
              <span>Trauma Mode</span>
            </button>
            <ProtoTag compact />
          </div>
        </div>

        <KineticFlowLines active={history.length > 0} accent={trauma ? '248,113,113' : '34,211,238'} />

        <SpatialParallax>
          <div className="celine-vitals-row">
            <Panel
              title="24-Hour Telemetry Trends"
              subtitle={`${LIVE_FEED_SOURCE} · hourly samples, same generator as the live values`}
              aside={<span className="celine-pulse" aria-hidden="true" />}
            >
              {history.length ? (
                <VitalTelemetryStrip history={history} windowLabel="24 h" />
              ) : (
                <p className="celine-note">No active profile — nothing to trend.</p>
              )}
            </Panel>

            <Panel
              title="Live Reading"
              subtitle="Current sample from the simulated device stream"
            >
              <div className="celine-live-grid">
                <VitalSparkline
                  label="Heart rate"
                  unit="bpm"
                  warn={100}
                  bad={120}
                  values={history.map((r) => r?.hr)}
                  windowLabel="24 h"
                />
                <VitalSparkline
                  label="SpO₂"
                  unit="%"
                  decimals={1}
                  dir="low"
                  warn={94}
                  bad={90}
                  values={history.map((r) => r?.spo2)}
                  windowLabel="24 h"
                />
                <dl className="celine-live-facts">
                  <div>
                    <dt>Systolic / diastolic</dt>
                    <dd>
                      {live ? `${live.systolic}/${live.diastolic} mmHg` : '--'}
                    </dd>
                  </div>
                  <div>
                    <dt>Respiratory rate</dt>
                    <dd>{live ? `${live.respiratoryRate} /min` : '--'}</dd>
                  </div>
                  <div>
                    <dt>Temperature</dt>
                    <dd>{live ? `${live.temperature} °C` : '--'}</dd>
                  </div>
                  <div>
                    <dt>Signal quality</dt>
                    <dd>{live ? `${live.quality}%` : '--'}</dd>
                  </div>
                  <div>
                    <dt>FAB band</dt>
                    <dd>{fab ? `${fab.bandLabel} (${fab.score})` : 'insufficient data'}</dd>
                  </div>
                  <div>
                    <dt>Sample taken</dt>
                    <dd>{live ? new Date(live.at).toLocaleTimeString() : '--'}</dd>
                  </div>
                </dl>
              </div>
            </Panel>
          </div>
        </SpatialParallax>

        <SpatialParallax>
          <Panel
            title="Digital Twin Body Map"
            subtitle="Interactive point-cloud twin — organ anchors tinted by the demo rules listed under each organ. Micro-zoom: body to organ to tissue to DNA helix."
            aside={<Badge tone={trauma ? 'bad' : 'info'}>{trauma ? 'Trauma palette active' : 'Clinical palette'}</Badge>}
          >
            <DigitalTwinMesh
              profile={activeProfile}
              snapshot={snapshot}
              live={live}
              height={360}
              subjectLabel={activeProfile?.name ?? null}
            />
            <OrganZoom live={live} />
          </Panel>
        </SpatialParallax>

        <div className="celine-tabs" role="tablist" aria-label="Clinical suite modules">
          {visibleTabs.map((l) => {
            const t = byId[l.id];
            if (!t) return null;
            const dimmed = trauma && !['warning', 'voice', 'dosing'].includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={t.id === active.id}
                className={`celine-tab${t.id === active.id ? ' on' : ''}${dimmed ? ' trauma-dim' : ''}`}
                onClick={() => setTab(t.id)}
                title={dimmed ? `${t.label} — deprioritised in Trauma Mode` : t.label}
              >
                {t.label}
              </button>
            );
          })}
          <button type="button" className="celine-tab layout-reset" onClick={reset} title="Reset module order">
            Reset layout
          </button>
        </div>

        <div className="celine-deck-grid" aria-label="Spatial deck">
          {visibleTabs.map((l) => {
            const t = byId[l.id];
            if (!t) return null;
            const wide = l.span === 2;
            return (
              <section key={t.id} className={`deck-card${wide ? ' wide' : ''}${t.id === active.id ? ' on' : ''}`} aria-label={t.label}>
                <div className="deck-card-bar">
                  <button type="button" className="deck-btn deck-open" onClick={() => setTab(t.id)} title={`Open ${t.label}`}>{t.label}</button>
                  <span className="deck-ctl">
                    <button type="button" className="deck-btn" onClick={() => move(t.id, -1)} aria-label={`Move ${t.label} earlier`}>‹</button>
                    <button type="button" className="deck-btn" onClick={() => move(t.id, 1)} aria-label={`Move ${t.label} later`}>›</button>
                    <button type="button" className="deck-btn" onClick={() => resize(t.id)} aria-label={`Resize ${t.label}`}>{wide ? '½' : '⤢'}</button>
                  </span>
                </div>
                <div className="deck-card-body">{t.node}</div>
              </section>
            );
          })}
        </div>

        <div id="deck-sandbox"><QuantumSandbox live={live} fab={fab} /></div>
        <div id="deck-replay"><TemporalReplay profile={activeProfile} fabScore={fab?.score ?? null} /></div>
        <div id="deck-dicom"><DicomViewer seed={7} /></div>
        <div id="deck-genome"><SpatialGenomeCanvas /></div>
        <div id="deck-blood">
          <HematologyModule />
          <div style={{ height: 12 }} />
          <BloodGasInspector />
          <div style={{ height: 12 }} />
          <ImmuneGuard meds={meds} />
        </div>

        <MedicalDisclaimer />
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={closePalette}
        modules={paletteModules}
        onOpenModule={openModule}
        profiles={profiles ?? []}
        activeProfileId={activeProfileId}
        onSelectProfile={selectProfile}
        onNavigate={(to) => navigate(to)}
      />
    </div>
  );
}
