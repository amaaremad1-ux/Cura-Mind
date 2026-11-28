import { useMemo, useState } from 'react';
import { Panel, Badge, Slider } from '../ui/index.js';
import LineChart from '../charts/LineChart.jsx';
import { projectQuantumSandbox } from '../../lib/celine/quantumSandbox.js';
/** QuantumSandbox: slider matrix projecting branching 6/12/24h outcome bands. */
export default function QuantumSandbox({ live, fab }) {
  const [hr, setHr] = useState(() => Math.round(live?.hr ?? 78));
  const [sbp, setSbp] = useState(() => Math.round(live?.systolic ?? 124));
  const [spo2, setSpo2] = useState(() => Number(live?.spo2 ?? 97.5));
  const [dose, setDose] = useState(100);
  const [creat, setCreat] = useState(1.1);
  const proj = useMemo(() => projectQuantumSandbox({ baseFab: fab?.score ?? 30, current: { hr: live?.hr ?? 78, sbp: live?.systolic ?? 124, spo2: live?.spo2 ?? 97.5, dosePct: 100, creat: 1.0 }, next: { hr, sbp, spo2, dosePct: dose, creat } }), [fab?.score, live, hr, sbp, spo2, dose, creat]);
  const series = useMemo(() => ['best', 'plan', 'worst'].map((id, k) => ({ id, label: id === 'best' ? 'Supportive-care FAB' : id === 'plan' ? 'Proposed-intervention FAB' : 'Deterioration FAB', color: k === 0 ? 'var(--good)' : k === 1 ? 'var(--primary)' : 'var(--bad)', points: proj.horizons.map((h) => { const b = h.branches.find((x) => x.id === id); return { x: h.h, y: b.fab, label: h.h + 'h ' + id }; }) })), [proj]);
  return (
    <Panel title="What-If Quantum Sandbox" subtitle="Branching FAB projection at 6 / 12 / 24 h - teaching arithmetic" aside={<Badge tone="info">sandbox</Badge>}>
      <div className="celine-grid-2">
        <div>
          <Slider label="Heart rate (proposed)" value={hr} min={40} max={160} step={1} unit="bpm" onChange={setHr} />
          <Slider label="Systolic BP (proposed)" value={sbp} min={80} max={220} step={1} unit="mmHg" onChange={setSbp} />
          <Slider label="SpO2 (proposed)" value={spo2} min={85} max={100} step={0.5} unit="%" onChange={setSpo2} />
          <Slider label="Drug dose intensity" value={dose} min={0} max={200} step={5} unit="%" onChange={setDose} />
          <Slider label="Creatinine" value={creat} min={0.5} max={3} step={0.1} unit="mg/dL" onChange={setCreat} />
          <p className="celine-note">{proj.method}</p>
        </div>
        <div>
          <LineChart series={series} height={220} yMin={0} yMax={100} yLabel="Projected FAB (approx)" xLabel="Hours" formatX={(v) => v + 'h'} />
          <ul className="note-list" style={{ marginTop: 8 }}>
            {proj.horizons.map((h) => (<li key={h.h}><strong>{h.h}h:</strong> {h.branches.map((b) => b.label.split(' ')[0] + ' FAB ' + b.fab + ' (' + Math.round(b.prob * 100) + '%)').join(' · ')}</li>))}
          </ul>
        </div>
      </div>
    </Panel>
  );
}
