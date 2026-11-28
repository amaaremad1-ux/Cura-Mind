import { useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Panel, Badge, StatCard, ProtoTag } from '../../components/ui/index.js';
import MedicalDisclaimer from '../../components/MedicalDisclaimer.jsx';
import DigitalTwinMesh from '../../components/celine/DigitalTwinMesh.jsx';
import OrganZoom from '../../components/celine/OrganZoom.jsx';
import SpatialParallax from '../../components/celine/SpatialParallax.jsx';
import KineticFlowLines from '../../components/celine/KineticFlowLines.jsx';
import { VitalTelemetryStrip } from '../../components/celine/VitalSparkline.jsx';
import { toggleTraumaMode, useTraumaMode } from '../../lib/traumaModeStore.js';
import { LIVE_FEED_SOURCE } from '../../lib/liveVitals.js';
export default function CommandCenterPage() {
  const os = useOutletContext();
  const trauma = useTraumaMode();
  const { activeProfile, snapshot, live, history, fab } = os;
  const vitals = useMemo(() => ([
    { k: 'HR', v: live ? Math.round(live.hr) + ' bpm' : '--', t: live && live.hr >= 120 ? 'bad' : live && live.hr >= 100 ? 'warn' : 'good', n: 'SpO2 ' + (live?.spo2 ?? '--') + '%' },
    { k: 'SBP/DBP', v: live ? Math.round(live.systolic) + '/' + Math.round(live.diastolic) : '--', t: live && live.systolic >= 160 ? 'bad' : live && live.systolic >= 140 ? 'warn' : 'good', n: 'MAP approx' },
    { k: 'SpO2', v: live ? Number(live.spo2).toFixed(1) + ' %' : '--', t: live && live.spo2 <= 90 ? 'bad' : live && live.spo2 <= 94 ? 'warn' : 'good', n: 'RR ' + (live?.respiratoryRate ?? '--') },
    { k: 'FAB Index', v: fab ? Math.round(fab.score) : '--', t: fab && fab.score >= 50 ? 'bad' : fab && fab.score >= 25 ? 'warn' : 'good', n: String(fab?.band ?? 'demo') },
  ]), [live, fab]);
  return (
    <div className="celine-os-page">
      <div className="page-header"><div>
        <h2 className="page-title">Command Center & ER HUD</h2>
        <p className="page-subtitle">Live vitals, Trauma Mode, telemetry stream, 3D twin - {LIVE_FEED_SOURCE}.</p>
      </div><ProtoTag compact /></div>
      <section className="er-hud" aria-label="Emergency HUD">
        <div className="er-hud-left">
          <span className={'er-beacon' + (trauma ? ' hot' : '')} aria-hidden="true" />
          <div><strong>{trauma ? 'TRAUMA MODE - ER HUD ACTIVE' : 'Clinical monitoring - ER HUD standby'}</strong>
          <p>{activeProfile?.name ?? 'No subject'} - HR {live ? Math.round(live.hr) : '--'} - SpO2 {live?.spo2 ?? '--'}% - SBP {live ? Math.round(live.systolic) : '--'}</p></div>
        </div>
        <button type="button" role="switch" aria-checked={!!trauma} className={'btn trauma-switch' + (trauma ? ' on' : '')} onClick={toggleTraumaMode}>{trauma ? 'Stand down' : 'Activate Trauma'}</button>
      </section>
      <KineticFlowLines active accent={trauma ? '248,113,113' : '34,211,238'} />
      <div className="stat-grid">
        {vitals.map((s) => (<StatCard key={s.k} label={s.k} value={s.v} unit="" tone={s.t} note={s.n} />))}
      </div>
      <SpatialParallax><Panel title="24-Hour Telemetry Trends" subtitle="Hourly samples, same generator as live values" aside={<Badge tone="info">live</Badge>}>
        {history?.length ? <VitalTelemetryStrip history={history} windowLabel="24 h" /> : <p className="celine-note">No active profile.</p>}
      </Panel></SpatialParallax>
      <SpatialParallax><Panel title="Digital Twin Body Map" subtitle="Point-cloud twin - organ anchors tinted by demo rules" aside={<Badge tone={trauma ? 'bad' : 'info'}>{trauma ? 'Trauma palette' : 'Clinical palette'}</Badge>}>
        <DigitalTwinMesh profile={activeProfile} snapshot={snapshot} live={live} height={360} subjectLabel={activeProfile?.name ?? null} />
        <OrganZoom live={live} />
      </Panel></SpatialParallax>
      <MedicalDisclaimer />
    </div>
  );
}

