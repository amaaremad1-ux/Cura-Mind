import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Panel, Badge, Slider, ProtoTag } from '../../components/ui/index.js';
import MedicalDisclaimer from '../../components/MedicalDisclaimer.jsx';
import VoiceDictationButton from '../../components/celine/VoiceDictationButton.jsx';
import SpatialParallax from '../../components/celine/SpatialParallax.jsx';
import { classifyOmniDiagnosis, OMNI_METHOD } from '../../lib/celine/omniDiagnosis.js';
import { GENOME_VARIANTS } from '../../lib/celine/spatialGenome.js';
import { matchTrials } from '../../lib/celine/trialMatcher.js';
import { predictDomino, CASCADE_ORGANS } from '../../lib/celine/organCascade.js';
import { useOfflineSync, OFFLINE_METHOD } from '../../lib/celine/offlineSync.js';
function Gauge({ score, tone }) {
  const r = 54; const c = 2 * Math.PI * r; const off = c * (1 - (score / 100));
  return (
    <svg viewBox="0 0 140 140" className={'omni-gauge tone-' + tone} role="img" aria-label={'Severity ' + score + ' percent'}>
      <circle cx="70" cy="70" r={r} className="gauge-track" fill="none" strokeWidth="12" />
      <circle cx="70" cy="70" r={r} className="gauge-value" fill="none" strokeWidth="12" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} transform="rotate(-90 70 70)" />
      <text x="70" y="66" textAnchor="middle" className="omni-gauge-num">{score}%</text>
      <text x="70" y="84" textAnchor="middle" className="omni-gauge-cap">severity</text>
    </svg>
  );
}


export default function OmniPage() {
  const os = useOutletContext();
  const [symptoms, setSymptoms] = useState('Fever and cough, fatigue.');
  const [crp, setCrp] = useState(18);
  const [il6, setIl6] = useState(9);
  const [wbc, setWbc] = useState(11.5);
  const [hba1c, setHba1c] = useState(7.2);
  const [sbp, setSbp] = useState(Math.round(os.live?.systolic ?? 138));
  const [egfr, setEgfr] = useState(58);
  const [fam, setFam] = useState(false);
  const [smoker, setSmoker] = useState(false);
  const [genes, setGenes] = useState(['IL6', 'TNF']);
  const [origin, setOrigin] = useState('kidney');
  const sync = useOfflineSync({ patientId: os.activeProfile?.id ?? 'P-001' });
  const dx = useMemo(() => classifyOmniDiagnosis({
    symptoms, crp, il6, wbc, hba1c, sbp, egfr, familyHistory: fam, smoker,
    age: os.activeProfile?.age ?? 55,
    variants: GENOME_VARIANTS.filter((v) => genes.includes(v.gene)),
  }), [symptoms, crp, il6, wbc, hba1c, sbp, egfr, fam, smoker, os.activeProfile, genes]);
  const trials = useMemo(() => matchTrials({
    categoryId: dx.top.id, risk: dx.top.risk,
    genes: GENOME_VARIANTS.filter((v) => genes.includes(v.gene)),
  }), [dx, genes]);
  const domino = useMemo(() => predictDomino({ origin, severity: dx.composite.score }), [origin, dx]);
  const tg = (g) => setGenes((l) => (l.includes(g) ? l.filter((x) => x !== g) : [...l, g]));
  return (
    <div className="celine-os-page">
      <div className="page-header"><div>
        <h2 className="page-title">Omni-Diagnostic Hub</h2>
        <p className="page-subtitle">Inputs to 4 buckets + severity %. Teaching classifier.</p>
      </div><ProtoTag compact /></div>
      <div className="celine-grid-2">
        <Panel title="Inputs" subtitle="Dictate or type" aside={<VoiceDictationButton label="Dictate" onText={(t) => setSymptoms((s) => (s ? s + ' ' + t : t))} />}>
          <label className="celine-label">Symptoms<textarea className="celine-input" rows={3} value={symptoms} onChange={(e) => setSymptoms(e.target.value)} /></label>
          <Slider label="CRP" value={crp} min={0} max={120} step={1} unit="mg/L" onChange={setCrp} />
          <Slider label="IL-6" value={il6} min={0} max={120} step={1} unit="pg/mL" onChange={setIl6} />
          <Slider label="WBC" value={wbc} min={0} max={30} step={0.1} unit="10^9/L" onChange={setWbc} />
          <Slider label="HbA1c" value={hba1c} min={4} max={14} step={0.1} unit="%" onChange={setHba1c} />
          <Slider label="Systolic BP" value={sbp} min={80} max={220} step={1} unit="mmHg" onChange={setSbp} />
          <Slider label="eGFR" value={egfr} min={5} max={130} step={1} unit="mL/min" onChange={setEgfr} />
          <div className="chip-row">
            <button type="button" className={'chip' + (fam ? ' chip-on' : '')} onClick={() => setFam((v) => !v)}>Family hx</button>
            <button type="button" className={'chip' + (smoker ? ' chip-on' : '')} onClick={() => setSmoker((v) => !v)}>Smoker</button>
          </div>
          <div className="chip-row">{GENOME_VARIANTS.map((v) => (
            <button key={v.rs} type="button" className={'chip' + (genes.includes(v.gene) ? ' chip-on' : '')} onClick={() => tg(v.gene)}>{v.gene}</button>))}
          </div>
          <div className="chip-row">
            <button type="button" className="btn" onClick={() => sync.enqueue('OMNI', { score: dx.composite.score })}>Cache ({sync.pending})</button>
            <button type="button" className="chip" onClick={() => sync.syncNow()}>{sync.online ? 'Sync' : 'Offline'}</button>
          </div>
          <p className="celine-note">{OMNI_METHOD}</p>
          <p className="celine-note">{OFFLINE_METHOD}</p>
        </Panel>
        <div>
          <SpatialParallax><Panel title="Severity" subtitle={dx.composite.label} aside={<Badge tone={dx.composite.tone}>{dx.composite.score}%</Badge>}>
            <div className="omni-hero"><Gauge score={dx.composite.score} tone={dx.composite.tone} />
              <div className="omni-cats">{dx.categories.map((c) => (
                <div key={c.id} className={'omni-cat tone-' + c.tone}>
                  <span className="omni-cat-label">{c.label}</span>
                  <span className="omni-cat-bar"><span style={{ width: c.risk + '%' }} /></span>
                  <span className="omni-cat-num">{c.risk}%</span>
                </div>))}
              </div>
            </div>
            <ul className="note-list">{dx.explanations.map((e, i) => (<li key={i}><Badge tone="info">{e.category}</Badge> {e.label} <strong>{e.delta}</strong></li>))}</ul>
          </Panel></SpatialParallax>
          <Panel title="Trials" subtitle="Demo catalogue">
            <ul className="note-list">{trials.slice(0, 4).map((t) => (
              <li key={t.id}><strong>{t.title}</strong> <Badge tone="info">{t.score}%</Badge><div className="celine-why">{t.therapy}</div></li>))}
            </ul>
          </Panel>
          <Panel title="Domino" subtitle={domino.method}>
            <div className="chip-row">{CASCADE_ORGANS.map((o) => (
              <button key={o.id} type="button" className={'chip' + (origin === o.id ? ' chip-on' : '')} onClick={() => setOrigin(o.id)}>{o.label}</button>))}
            </div>
            <div className="domino-track">{domino.steps.map((s) => (
              <div key={s.organ} className={'domino-node tone-' + s.tone}>
                <span className="domino-dot" style={{ background: 'rgb(' + s.color.join(',') + ')' }} />
                <span className="domino-name">{s.label}</span>
                <span className="domino-when">{s.window}</span>
                <span className="domino-prob">{s.prob}%</span>
              </div>))}
            </div>
          </Panel>
        </div>
      </div>
      <MedicalDisclaimer />
    </div>
  );
}
