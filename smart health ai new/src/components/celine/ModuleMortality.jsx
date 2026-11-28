/** Module 10 — SOFA / qSOFA / APACHE II / mNEWS2 multi-score engine.
 *
 * The previous build derived SOFA from SpO2 alone. SpO2 is not a SOFA input:
 * SOFA scores six organ systems (respiration, coagulation, liver,
 * cardiovascular, CNS, renal) on published 0-4 definitions. This build collects
 * those domains and calls `calculateSofa`, so the number on the card is an
 * actual SOFA rather than a saturation proxy.
 *
 * Teaching model. Not a prognosis, not a triage signal. */
import { useMemo, useState } from 'react';
import { Panel, StatCard, Badge, Slider, ProtoTag } from '../ui/index.js';
import LineChart from '../charts/LineChart.jsx';
import { calculateMnews2AndQsofa, calculateCompositeMortality } from '../../lib/celineClinicalEngine.js';
import { logEvent } from '../../lib/audit.js';

const PRESSORS = [
  { id: 'none', label: 'No vasopressor', args: {} },
  { id: 'dobu', label: 'Dobutamine, any dose', args: { dobutamine: 5 } },
  { id: 'dopa5', label: 'Dopamine <= 5', args: { dopamine: 5 } },
  { id: 'dopa10', label: 'Dopamine > 5', args: { dopamine: 10 } },
  { id: 'nor005', label: 'Norepinephrine <= 0.1', args: { norepinephrine: 0.05 } },
  { id: 'nor02', label: 'Norepinephrine > 0.1', args: { norepinephrine: 0.2 } },
  { id: 'dopa20', label: 'Dopamine > 15', args: { dopamine: 20 } },
];

export default function ModuleMortality({ profile, live }) {
  const [vent, setVent] = useState(false);
  const [pressor, setPressor] = useState('none');
  const [apache, setApache] = useState(14);
  const [pao2, setPao2] = useState(88);
  const [fio2, setFio2] = useState(21);
  const [platelets, setPlatelets] = useState(210);
  const [bilirubin, setBilirubin] = useState(0.9);
  const [map, setMap] = useState(88);
  const [gcs, setGcs] = useState(15);
  const [creatinine, setCreatinine] = useState(1.0);
  const [urine, setUrine] = useState(1400);

  const ews = useMemo(() => calculateMnews2AndQsofa({
    rr: live?.respiratoryRate ?? 18, spo2: live?.spo2 ?? 98, onAir: true,
    sbp: Math.round(live?.systolic ?? 120), hr: live?.hr ?? 75,
    temp: live?.temperature ?? 37, consciousness: 'Alert', hasArrhythmia: false,
  }), [live]);

  const pressorArgs = useMemo(() => (PRESSORS.find((p) => p.id === pressor) ?? PRESSORS[0]).args, [pressor]);

  const out = useMemo(() => calculateCompositeMortality({
    qSofaScore: ews.qSofaScore,
    apacheScore: apache,
    mnews2Score: ews.newsScore,
    sofa: { pao2, fio2, vent, platelets, bilirubin, map, gcs, creatinine, urineOutput: urine, ...pressorArgs },
  }), [ews, apache, pao2, fio2, vent, platelets, bilirubin, map, gcs, creatinine, urine, pressorArgs]);

  const sofaOut = out.sofaBreakdown;
  const traj = useMemo(() => [{ id: 'shock', label: 'Illustrative ramp on the same heuristic %', color: 'var(--bad)', points: out.septicShock6hTrajectory.map((p, i) => ({ x: i, y: p.probability, label: p.hour })) }], [out]);

  return (
    <div className="celine-module">
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div><h2 className="page-title">10 · Mortality Multi-Score Engine</h2>
        <p className="page-subtitle">SOFA from six organ systems + qSOFA + APACHE II + NEWS2 for {profile?.name ?? 'the subject'}.</p></div>
        <ProtoTag compact />
      </div>

      {Number(String(out.compositeMortality).replace('%', '')) >= 50 && (
        <div className="celine-alert celine-alert-bad" role="alert"><strong>HIGH HEURISTIC ESTIMATE ({out.compositeMortality}):</strong> senior intensivist review + goals-of-care conversation now.</div>
      )}

      <div className="celine-alert" style={{ marginTop: 12 }}>
        {out.compositeCaveat} Published estimates, read separately: SOFA {out.sofaMortality} · APACHE II {out.apacheMortality}.
      </div>

      <div className="stat-grid" style={{ marginBottom: 16, marginTop: 16 }}>
        <StatCard label="Heuristic Composite" value={out.compositeMortality} unit="unvalidated" tone={out.mortalityTone} note={`SOFA ${out.sofaMortality} · APACHE II ${out.apacheMortality}`} />
        <StatCard label="SOFA" value={out.sofaScore} unit="/ 24" tone={out.sofaScore >= 8 ? 'bad' : out.sofaScore >= 4 ? 'warn' : 'good'} note={sofaOut ? 'worst domain ' + sofaOut.worst : 'six domains'} />
        <StatCard label="qSOFA / NEWS2" value={`${out.qSofaScore} / ${out.mnews2Score}`} unit="points" tone={ews.alertTone} note="from the live feed" />
        <StatCard label="APACHE II" value={out.apacheScore} unit="/ 71" tone={out.apacheScore >= 20 ? 'bad' : 'warn'} note={out.apacheBand.band + ' → ' + out.apacheMortality} />
      </div>

      <Panel title="SOFA — six organ systems" subtitle="Vincent et al. 1996, revised 1998. Each domain scores 0-4; total 0-24." aside={<Badge tone={out.sofaScore >= 8 ? 'bad' : out.sofaScore >= 4 ? 'warn' : 'good'}>{out.sofaScore} / 24</Badge>}>
        <div className="celine-grid-2">
          <div>
            <Slider label="PaO2" value={pao2} min={40} max={500} step={1} unit="mmHg" onChange={setPao2} />
            <Slider label="FiO2" value={fio2} min={21} max={100} step={1} unit="%" onChange={setFio2} />
            <Slider label="Platelets" value={platelets} min={5} max={450} step={5} unit="x10^9/L" onChange={setPlatelets} />
            <Slider label="Bilirubin" value={bilirubin} min={0.2} max={16} step={0.1} unit="mg/dL" onChange={setBilirubin} />
          </div>
          <div>
            <Slider label="Mean arterial pressure" value={map} min={30} max={150} step={1} unit="mmHg" onChange={setMap} />
            <Slider label="Glasgow Coma Scale" value={gcs} min={3} max={15} step={1} unit="" onChange={setGcs} />
            <Slider label="Creatinine" value={creatinine} min={0.3} max={8} step={0.1} unit="mg/dL" onChange={setCreatinine} />
            <Slider label="Urine output" value={urine} min={0} max={3000} step={50} unit="mL/day" onChange={setUrine} />
          </div>
        </div>
        <div className="chip-row" style={{ marginTop: 10 }}>
          <button type="button" className={`chip${vent ? ' chip-on' : ''}`} onClick={() => setVent((v) => !v)}>Respiratory support / ventilated</button>
        </div>
        <p className="celine-note" style={{ marginTop: 8 }}>Points 3 and 4 on the respiration domain require respiratory support. PaO2/FiO2 below 200 without ventilation scores 2, not 3.</p>
        <div className="chip-row" style={{ marginTop: 8 }}>
          {PRESSORS.map((p) => (
            <button type="button" key={p.id} className={`chip${pressor === p.id ? ' chip-on' : ''}`} onClick={() => setPressor(p.id)}>{p.label}</button>
          ))}
        </div>
        <p className="celine-note" style={{ marginTop: 8 }}>Vasopressor doses in ug/kg/min. A pressor band outranks MAP: once norepinephrine is running, the MAP value no longer sets the cardiovascular score.</p>

        {sofaOut && (
          <table className="data-table" style={{ marginTop: 12 }}>
            <thead><tr><th>Organ system</th><th>Finding</th><th>Band applied</th><th className="num">Points</th></tr></thead>
            <tbody>
              {sofaOut.domains.map((d) => (
                <tr key={d.key}>
                  <td>{d.label}</td>
                  <td>{d.value ?? '—'}</td>
                  <td>{d.band}</td>
                  <td className="num"><strong>{d.points}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {sofaOut && !sofaOut.complete && <p className="celine-note">{sofaOut.note}</p>}
        <p className="celine-note" style={{ marginTop: 8 }}>{sofaOut ? sofaOut.method : ''}</p>
        <p className="celine-note">{out.sofaPeakBand.band}: {out.sofaPeakBand.pct}% in the Ferreira 2001 cohort. {out.sofaPeakBand.caveat}</p>
      </Panel>

      <div className="celine-grid-2" style={{ marginBottom: 16, marginTop: 16 }}>
        <Panel title="ICU Context" subtitle="APACHE II is entered manually here — it needs the worst value of the first 24 hours">
          <Slider label="APACHE II" value={apache} min={0} max={71} step={1} unit="pts" onChange={setApache} />
          <div className="chip-row" style={{ marginTop: 8 }}>
            <button type="button" className="chip" onClick={() => logEvent('MODEL_EXECUTED', `Mortality bundle: SOFA ${out.sofaScore}, APACHE ${out.apacheScore}, heuristic composite ${out.compositeMortality}.`, {})}>Log score bundle</button>
          </div>
          <p className="celine-rec" style={{ marginTop: 12 }}>{out.apacheBand.band} → {out.apacheMortality} hospital mortality.</p>
          <p className="celine-note">{out.apacheBand.caveat}</p>
          <p className="celine-note">{out.provenance.apache}</p>
          <p className="celine-note">{out.provenance.qsofa}</p>
        </Panel>
        <Panel title="6h illustrative ramp" subtitle="Monotone curve on the same unvalidated heuristic" aside={<Badge tone={out.mortalityTone}>{out.compositeMortality}</Badge>}>
          <LineChart series={traj} height={230} yMin={0} yMax={100} yLabel="Probability %" xLabel="Hours" formatX={(v) => ['0h', '+1h', '+2h', '+3h', '+4h', '+5h', '+6h'][v] ?? v} formatY={(v) => `${v}%`} />
          <p className="celine-note" style={{ marginTop: 8 }}>{out.trajectoryCaveat}</p>
        </Panel>
      </div>
    </div>
  );
}
