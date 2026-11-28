import { useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ProtoTag } from '../../components/ui/index.js';
import MedicalDisclaimer from '../../components/MedicalDisclaimer.jsx';
import SpatialParallax from '../../components/celine/SpatialParallax.jsx';
import ModuleWarning from '../../components/celine/ModuleWarning.jsx';
import ModuleXai from '../../components/celine/ModuleXai.jsx';
import ModuleMortality from '../../components/celine/ModuleMortality.jsx';
import ModuleTwin from '../../components/celine/ModuleTwin.jsx';
import ModuleIcu from '../../components/celine/ModuleIcu.jsx';
import ModuleDisaster from '../../components/celine/ModuleDisaster.jsx';
import ModulePgx from '../../components/celine/ModulePgx.jsx';
import ModuleDosing from '../../components/celine/ModuleDosing.jsx';
import ModuleTele from '../../components/celine/ModuleTele.jsx';
import ModuleGeo from '../../components/celine/ModuleGeo.jsx';
import ModuleVoice from '../../components/celine/ModuleVoice.jsx';
import ModuleFhir from '../../components/celine/ModuleFhir.jsx';
import ModuleAudit from '../../components/celine/ModuleAudit.jsx';
const DEFS = [
  { id: 'warning', n: '01', label: 'Early Warning', use: (s) => <ModuleWarning profile={s.profile} live={s.live} /> },
  { id: 'xai', n: '02', label: 'Explainable Risk', use: (s) => <ModuleXai profile={s.profile} live={s.live} /> },
  { id: 'mortality', n: '03', label: 'Mortality Composite', use: (s) => <ModuleMortality profile={s.profile} live={s.live} /> },
  { id: 'twin', n: '04', label: 'Digital Twin', use: (s) => <ModuleTwin profile={s.profile} live={s.live} /> },
  { id: 'icu', n: '05', label: 'ICU Triage', use: (s) => <ModuleIcu profile={s.profile} live={s.live} fab={s.fab} /> },
  { id: 'disaster', n: '06', label: 'Disaster Triage', use: () => <ModuleDisaster /> },
  { id: 'pgx', n: '07', label: 'Pharmacogenomics', use: (s) => <ModulePgx meds={s.meds} /> },
  { id: 'geo', n: '08', label: 'Geo-Epidemiology', use: () => <ModuleGeo /> },
  { id: 'voice', n: '09', label: 'Voice Scribe', use: (s) => <ModuleVoice profile={s.profile} onNavigate={s.openModule} /> },
  { id: 'fhir', n: '10', label: 'FHIR Export', use: (s) => <ModuleFhir profile={s.profile} live={s.live} /> },
  { id: 'audit', n: '11', label: 'Crypto Audit', use: (s) => <ModuleAudit profile={s.profile} /> },
  { id: 'dosing', n: '12', label: 'Dose Adaptor', use: (s) => <ModuleDosing profile={s.profile} /> },
  { id: 'tele', n: '13', label: 'Tele-Triage', use: (s) => <ModuleTele profile={s.profile} meds={s.meds} /> },
];
export default function ModulesPage() {
  const os = useOutletContext();
  const byId = useMemo(() => Object.fromEntries(DEFS.map((d) => [d.id, d])), []);
  const shared = useMemo(() => ({
    profile: os.activeProfile, live: os.live, fab: os.fab, meds: os.meds,
    snapshot: os.snapshot, openModule: os.openModule,
  }), [os.activeProfile, os.live, os.fab, os.meds, os.snapshot, os.openModule]);
  const tabs = Array.isArray(os.ordered) && os.ordered.length ? os.ordered : DEFS.map((d, i) => ({ id: d.id, order: i, span: 1 }));
  return (
    <div className="celine-os-page">
      <div className="page-header"><div>
        <h2 className="page-title">Clinical Modules Matrix</h2>
        <p className="page-subtitle">All 13 engines intact - reorder and resize cards, layout persists locally.</p>
      </div><ProtoTag compact /></div>
      <div className="celine-tabs" role="tablist" aria-label="Clinical modules">
        {tabs.map((l) => { const t = byId[l.id]; if (!t) return null;
          return <button key={t.id} type="button" role="tab" className="celine-tab" onClick={() => document.getElementById('module-' + t.id)?.scrollIntoView({ behavior: 'smooth' })}>{t.n} - {t.label}</button>; })}
        <button type="button" className="celine-tab layout-reset" onClick={() => os.reset && os.reset()}>Reset layout</button>
      </div>
      <div className="celine-deck-grid" aria-label="Module deck">
        {tabs.map((l) => { const t = byId[l.id]; if (!t) return null; const wide = l.span === 2;
          return (
            <section key={t.id} id={'module-' + t.id} className={'deck-card' + (wide ? ' wide' : '')} aria-label={t.label}>
              <div className="deck-card-bar">
                <span className="deck-open">{t.n} - {t.label}</span>
                <span className="deck-ctl">
                  <button type="button" className="deck-btn" onClick={() => os.move && os.move(t.id, -1)} aria-label={'Move ' + t.label + ' earlier'}>‹</button>
                  <button type="button" className="deck-btn" onClick={() => os.move && os.move(t.id, 1)} aria-label={'Move ' + t.label + ' later'}>›</button>
                  <button type="button" className="deck-btn" onClick={() => os.resize && os.resize(t.id)} aria-label={'Resize ' + t.label}>{wide ? '½' : '⤢'}</button>
                </span>
              </div>
              <div className="deck-card-body"><SpatialParallax max={4}>{t.use(shared)}</SpatialParallax></div>
            </section>
          ); })}
      </div>
      <MedicalDisclaimer />
    </div>
  );
}

