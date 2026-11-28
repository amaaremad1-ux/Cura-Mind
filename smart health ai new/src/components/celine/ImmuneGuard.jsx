import { useMemo, useState } from 'react';
import { Panel, Badge, Slider } from '../ui/index.js';
import { checkImmuneSafety, ALLERGY_OPTIONS } from '../../lib/celine/immuneSafety.js';
/** ImmuneGuard: CRP/IL-6, allergies, drug-drug checks. */
export default function ImmuneGuard({ meds = [] }) {
  const [crp, setCrp] = useState(8); const [il6, setIl6] = useState(6);
  const [allergies, setAllergies] = useState(['Penicillin']);
  const g = useMemo(() => checkImmuneSafety({ crp, il6, allergies, meds }), [crp, il6, allergies, meds]);
  const toggle = (a) => setAllergies((l) => (l.includes(a) ? l.filter((x) => x !== a) : [...l, a]));
  return (
    <Panel title="Immune Profile and Drug Safety Guard" subtitle="Inflammatory markers, allergies, interaction checks" aside={<Badge tone={g.count ? 'bad' : 'good'}>{g.count} alerts</Badge>}>
      <div className="celine-grid-2">
        <div>
          <Slider label="CRP" value={crp} min={0} max={120} step={1} unit="mg/L" onChange={setCrp} />
          <Slider label="IL-6" value={il6} min={0} max={120} step={1} unit="pg/mL" onChange={setIl6} />
          <div className="chip-row" style={{ marginTop: 8 }}>{ALLERGY_OPTIONS.map((a) => (<button key={a} type="button" className={'chip' + (allergies.includes(a) ? ' chip-on' : '')} aria-pressed={allergies.includes(a)} onClick={() => toggle(a)}>{a}</button>))}</div>
          <div className="chip-row">{meds.map((m) => (<span key={m} className="chip chip-on">{m}</span>))}</div>
          <p className="celine-note">{g.method}</p>
        </div>
        <div>
          <strong>Markers</strong>
          <ul className="note-list">{g.markers.map((m) => (<li key={m.name}>{m.name} {m.value} {m.unit} - <Badge tone={m.band}>{m.note}</Badge></li>))}</ul>
          <strong>Allergy cross-checks ({g.allergyHits.length})</strong>
          <ul className="note-list">{g.allergyHits.map((h, i) => (<li key={i}><Badge tone="bad">{h.level}</Badge> {h.text}</li>))}{!g.allergyHits.length && <li>No allergy cross-reaction in the teaching map.</li>}</ul>
          <strong>Drug-drug checks ({g.ddi.length})</strong>
          <ul className="note-list">{g.ddi.map((d, i) => (<li key={i}><Badge tone={d.level === 'Critical' ? 'bad' : 'warn'}>{d.level}</Badge> {d.text}</li>))}{!g.ddi.length && <li>No interaction pair in the teaching table.</li>}</ul>
        </div>
      </div>
    </Panel>
  );
}
