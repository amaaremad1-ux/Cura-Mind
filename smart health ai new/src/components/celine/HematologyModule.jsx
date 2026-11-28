import { useMemo, useState } from 'react';
import { Panel, Badge, Slider } from '../ui/index.js';
import LineChart from '../charts/LineChart.jsx';
import { analyzeCbc, CBC_DEMO_BANDS, HEMAT_LINEAGE, morphologyFor, WBC_DIFF_KEYS } from '../../lib/celine/hematologyEngine.js';
/** HematologyModule: lineage, CBC, morphology, differentials. */
const TONE = { low: 'warn', high: 'bad', normal: 'good', missing: 'neutral' };
function CellCanvas({ kind, band }) {
  const m = morphologyFor(kind, band);
  return (
    <svg viewBox="0 0 120 76" className="cell-svg" role="img" aria-label={kind + ' schematic: ' + m.note}>
      {kind === 'rbc' && (<g><ellipse cx="60" cy="38" rx={26 * m.size} ry={20 * m.size} className="cell-rbc" /><ellipse cx="60" cy="38" rx={11 * m.size} ry={8 * m.size} className="cell-pallor" /></g>)}
      {kind === 'wbc' && (<g><circle cx="60" cy="38" r={22 * m.size} className="cell-wbc" /><path d="M46 40 Q54 30 62 38 Q68 44 74 36" className="cell-nucleus" fill="none" /></g>)}
      {kind === 'plt' && (<g><ellipse cx="42" cy="36" rx={10 * m.size} ry={7} className="cell-plt" /><ellipse cx="72" cy="44" rx={12 * m.size} ry={8} className="cell-plt" /><ellipse cx="60" cy="30" rx={8} ry={6} className="cell-plt" /></g>)}
    </svg>
  );
}
export default function HematologyModule() {
  const [cbc, setCbc] = useState({ wbc: 7.2, hb: 13.4, plt: 240, mcv: 89, neutPct: 58, lymphPct: 30 });
  const [diff, setDiff] = useState({ Neutrophils: 58, Lymphocytes: 30, Monocytes: 7, Eosinophils: 3, Basophils: 1 });
  const analysis = useMemo(() => analyzeCbc(cbc), [cbc]);
  const diffSeries = useMemo(() => [{ id: 'diff', label: 'Differential %', color: 'var(--primary)', points: WBC_DIFF_KEYS.map((k, i) => ({ x: i, y: diff[k] ?? 0, label: k })) }], [diff]);
  const set = (k) => (v) => setCbc((c) => ({ ...c, [k]: v }));
  return (
    <Panel title="Comprehensive Hematology" subtitle="Lineage, CBC, morphology and differential - teaching demo" aside={<Badge tone={analysis.summaryTone}>{analysis.abnormalCount} flags</Badge>}>
      <div className="hemat-grid">
        <div>
          <strong>Cell lineage</strong>
          <svg viewBox="0 0 100 92" className="lineage-svg" role="img" aria-label="Blood cell lineage diagram">
            {HEMAT_LINEAGE.nodes.filter((n) => n.parent).map((n) => { const p = HEMAT_LINEAGE.nodes.find((x) => x.id === n.parent); return (<line key={n.id} x1={p.x} y1={p.y + 4} x2={n.x} y2={n.y - 2} className="lineage-link" />); })}
            {HEMAT_LINEAGE.nodes.map((n) => (<g key={n.id}><rect x={n.x - 9} y={n.y - 4} width={18} height={10} rx={3} className="lineage-node" /><text x={n.x} y={n.y + 3.4} textAnchor="middle" className="lineage-text">{n.label.split(' ')[0]}</text><title>{n.label} - {n.sub}</title></g>))}
          </svg>
          <p className="celine-note">HSC to RBC, platelets, neutrophils, macrophages, plasma and NK cells.</p>
        </div>
        <div>
          <strong>CBC entry (demo defaults)</strong>
          {Object.entries(CBC_DEMO_BANDS).map(([k, b]) => (<Slider key={k} label={b.label} value={cbc[k]} min={k === 'plt' ? 20 : k === 'mcv' ? 60 : 0} max={k === 'plt' ? 600 : k === 'mcv' ? 120 : k === 'hb' ? 20 : k === 'wbc' ? 20 : 100} step={k === 'mcv' || k === 'plt' ? 1 : 0.1} unit={b.unit} onChange={set(k)} />))}
          <ul className="note-list" style={{ marginTop: 8 }}>{analysis.notes.map((n, i) => (<li key={i}>{n}</li>))}</ul>
        </div>
      </div>
      <div className="hemat-grid" style={{ marginTop: 12 }}>
        {['rbc', 'wbc', 'plt'].map((k) => { const band = k === 'rbc' ? analysis.flags.find((f) => f.key === 'hb')?.band : k === 'wbc' ? analysis.flags.find((f) => f.key === 'wbc')?.band : analysis.flags.find((f) => f.key === 'plt')?.band; return (<div key={k} className="cell-card"><CellCanvas kind={k} band={band ?? 'normal'} /><span className="chip"><Badge tone={TONE[band ?? 'normal']}>{band ?? 'normal'}</Badge> {k.toUpperCase()} view</span><p className="celine-note">{morphologyFor(k, band ?? 'normal').note}</p></div>); })}
      </div>
      <div style={{ marginTop: 12 }}>
        <strong>White-cell differential (%)</strong>
        <div className="celine-grid-2">
          <div>{WBC_DIFF_KEYS.map((k) => (<Slider key={k} label={k} value={diff[k]} min={0} max={90} step={1} unit="%" onChange={(v) => setDiff((d) => ({ ...d, [k]: v }))} />))}</div>
          <LineChart series={diffSeries} height={180} yMin={0} yMax={100} yLabel="Differential %" xLabel="Lineage" formatX={(v) => WBC_DIFF_KEYS[Math.round(v)] ?? v} />
        </div>
        <p className="celine-note">{analysis.method}</p>
      </div>
    </Panel>
  );
}
