import { useMemo, useState } from 'react';
import { Panel, Badge, Slider } from '../ui/index.js';
import { analyzeBloodGas, davenportXY, davenportIsobar } from '../../lib/celine/bloodGasEngine.js';
/**
 * Live Blood-Gas Inspector: pH / pO2 / pCO2 / HCO3 with a Davenport diagram,
 * now driving the full acid-base workup in `bloodGasEngine.js`.
 *
 * The upgrade is additive. The four original sliders still behave exactly as
 * before; what has been added are the inputs the interpretation actually needs
 * (FiO2, sodium, chloride, albumin, age) and the four results that a bare
 * pH/pCO2/HCO3 triple cannot produce on its own:
 *   - the albumin-corrected anion gap and the delta-delta ratio;
 *   - expected compensation for the respiratory disorders, not just Winter's;
 *   - the alveolar-arterial oxygen gradient against the age-predicted limit,
 *     which is what separates hypoventilation from a gas-exchange defect;
 *   - the Berlin P/F band, which is meaningless without the FiO2 shown beside it.
 */
const ISOBARS = [20, 30, 40, 50, 60];
export default function BloodGasInspector() {
  const [v, setV] = useState({
    ph: 7.38, pco2: 42, hco3: 24, po2: 88, venous: false,
    fio2: 21, sodium: 140, chloride: 104, albumin: 4.0, age: 64,
  });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const g = useMemo(() => analyzeBloodGas({
    ph: v.ph, pco2: v.pco2, hco3: v.hco3, po2: v.po2, venous: v.venous,
    fio2: v.fio2, sodium: v.sodium, chloride: v.chloride, albumin: v.albumin, age: v.age,
  }), [v]);
  const pt = g.davenport ? davenportXY(g.davenport.ph, g.davenport.hco3) : null;
  return (
    <Panel title="Live Blood-Gas Inspector" subtitle={g.mode + ' teaching analysis — ' + g.primary} aside={<Badge tone={g.tone}>{g.primary}</Badge>}>
      <div className="celine-grid-2">
        <div>
          <Slider label="pH" value={v.ph} min={7.0} max={7.7} step={0.01} unit="" onChange={set('ph')} />
          <Slider label="pCO2" value={v.pco2} min={15} max={90} step={1} unit="mmHg" onChange={set('pco2')} />
          <Slider label="HCO3-" value={v.hco3} min={8} max={45} step={0.5} unit="mEq/L" onChange={set('hco3')} />
          <Slider label="pO2" value={v.po2} min={40} max={500} step={1} unit="mmHg" onChange={set('po2')} />
          <Slider label="FiO2" value={v.fio2} min={21} max={100} step={1} unit="%" onChange={set('fio2')} />
          <label className="cf-toggle"><input type="checkbox" checked={v.venous} onChange={(e) => setV((s) => ({ ...s, venous: e.target.checked }))} /> Venous sample (VBG offsets)</label>
          <p className="celine-rec" style={{ marginTop: 8 }}>{g.compensation.statement}</p>
          {g.compensation.secondDisorder ? <p className="celine-note">{g.compensation.secondDisorder}</p> : null}
          <p className="celine-note">{g.oxygen.statement}{g.oxygen.ardsBand ? ' — ' + g.oxygen.ardsBand + '.' : '.'}</p>
          <ul className="note-list">{g.notes.map((n, i) => (<li key={i}>{n}</li>))}</ul>
        </div>
        <div>
          <Slider label="Na+" value={v.sodium} min={110} max={170} step={1} unit="mmol/L" onChange={set('sodium')} />
          <Slider label="Cl-" value={v.chloride} min={80} max={130} step={1} unit="mmol/L" onChange={set('chloride')} />
          <Slider label="Albumin" value={v.albumin} min={1.5} max={5.0} step={0.1} unit="g/dL" onChange={set('albumin')} />
          <Slider label="Age" value={v.age} min={18} max={95} step={1} unit="y" onChange={set('age')} />
          <div className="celine-note" style={{ marginTop: 6 }}>
            {g.aaGradient
              ? 'Alveolar gas: PAO2 ' + g.aaGradient.alveolarPo2 + ' mmHg, A-a gradient ' + g.aaGradient.gradient + ' mmHg (age-predicted limit ' + g.aaGradient.predictedNormal + '). ' + g.aaGradient.verdict
              : 'The A-a gradient needs a pO2 and a pCO2 together.'}
          </div>
          {g.deltaRatio && g.deltaRatio.ratio != null ? (
            <div className="celine-note">Delta-delta ratio {g.deltaRatio.ratio} — {g.deltaRatio.verdict}</div>
          ) : null}
          <svg viewBox="0 0 100 100" className="davenport" role="img" aria-label="Davenport diagram">
            {ISOBARS.map((p) => (<polyline key={p} points={davenportIsobar(p).map((q) => { const c = davenportXY(q.ph, q.hco3); return c.x.toFixed(1) + ',' + c.y.toFixed(1); }).join(' ')} className="dav-iso" />))}
            <rect x="21.4" y="53.3" width="21.4" height="10" className="dav-normal" />
            {pt && (<g><circle cx={pt.x} cy={pt.y} r="3.4" className="dav-pt" /><text x={pt.x} y={Math.max(6, pt.y - 5)} textAnchor="middle" className="dav-label">pH {g.arterialized.ph}</text></g>)}
            <text x="50" y="98" textAnchor="middle" className="dav-axis">pH 7.0 to 7.7</text>
          </svg>
          <p className="celine-note">Davenport square: HCO3 vertical, pH horizontal, pCO2 isobars. Shaded box is the teaching normal zone.</p>
          <p className="celine-note">{g.method}</p>
        </div>
      </div>
    </Panel>
  );
}
