import { useMemo, useState } from 'react';
import { Panel, Badge, StatCard, Slider, ProtoTag } from '../ui/index.js';
import { calculateXdrInteraction } from '../../lib/celineClinicalEngine.js';

const INTERACTIONS = [
  { id: 'anticoag-antibiotic', name: 'Antibiotic + Anticoagulant', category: 'Infection + Bleeding Risk', baselineRisk: 0.12 },
  { id: 'antihypertensive-diuretic', name: 'Diuretic + Antihypertensive', category: 'Electrolyte Disturbance', baselineRisk: 0.08 },
  { id: 'opioid-benzodiazepine', name: 'Opioid + Benzodiazepine', category: 'Respiratory Depression', baselineRisk: 0.25 },
  { id: 'nsaii-anticoagulant', name: 'NSAID + Anticoagulant', category: 'GI Bleed Risk', baselineRisk: 0.18 },
  { id: 'statin-macrolide', name: 'Statin + Macrolide Antibiotic', category: 'Rhabdomyolysis Risk', baselineRisk: 0.09 },
];

const f1 = (n) => Number(n).toFixed(1);
const f2 = (n) => Number(n).toFixed(2);

export default function ModuleXdr({ profile }) {
  const [interaction, setInteraction] = useState(INTERACTIONS[0].id);
  const [selected] = useState(INTERACTIONS.find((i) => i.id === interaction) ?? INTERACTIONS[0]);
  const [modifyingFactor, setModifyingFactor] = useState(1.0);

  const risk = useMemo(() => calculateXdrInteraction(selected, modifyingFactor), [selected, modifyingFactor]);

  return (
    <div className="celine-module">
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <h2 className="page-title">XDR · eXtended Drug Interaction Report</h2>
          <p className="page-subtitle">Cross-drug interaction screening for {profile?.name ?? 'the subject'}.</p>
        </div>
        <ProtoTag compact />
      </div>

      <div className="stat-grid" style={{ marginBottom: 16, marginTop: 8 }}>
        <StatCard label="Interaction" value={selected.name} unit="" tone="info" />
        <StatCard label="Category" value={selected.category} unit="" tone="warn" />
        <StatCard label="Baseline Risk" value={`${(selected.baselineRisk * 100).toFixed(1)}%`} unit="" tone="warn" />
        <StatCard label="Adjusted Risk" value={`${(risk * 100).toFixed(1)}%`} unit="" tone={risk > 0.25 ? 'bad' : risk > 0.15 ? 'warn' : 'ok'} />
      </div>

      <div className="celine-grid-2" style={{ marginBottom: 16 }}>
        <Panel title="Select Interaction" subtitle="Choose a drug pair to screen">
          <div className="chip-row">
            {INTERACTIONS.map((i) => (
              <button key={i.id} type="button" className={`chip${interaction === i.id ? ' chip-on' : ''}`} onClick={() => setInteraction(i.id)}>
                {i.name}
              </button>
            ))}
          </div>
        </Panel>

        <Panel title="Risk Modifiers" subtitle="Adjust the base risk with patient factors">
          <Slider label="Risk Multiplier" value={modifyingFactor} min={0.5} max={3} step={0.1} unit="×" onChange={setModifyingFactor} />
          <div className="text-[11px] text-slate-400">Elderly ×1.5 · Renal Impairment ×2.0 · Hepatic Failure ×3.0</div>
        </Panel>
      </div>

      <SectionCard title="Interaction Analysis" subtitle={risk > 0.25 ? 'HIGH RISK - contraindicated without specialist review' : risk > 0.15 ? 'MODERATE RISK - monitor closely' : 'LOW RISK - generally safe'}>
        <StatusBadge level={risk > 0.25 ? 'crit' : risk > 0.15 ? 'warn' : 'ok'} doctor={`Adjusted risk ×${f2(risk)} (baseline ×${f2(selected.baselineRisk)})`} patient={risk > 0.25 ? 'High risk - action required' : risk > 0.15 ? 'Moderate risk - monitor' : 'Low risk - generally safe'} />
        <div className="grid gap-2 text-[11px] leading-relaxed text-slate-300">
          <div>Interaction: {selected.name}</div>
          <div>Category: {selected.category}</div>
          <div>Baseline risk: {(selected.baselineRisk * 100).toFixed(1)}%</div>
          <div>Adjusted multiplier: ×{f2(risk)}</div>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          This is a decision-support tool only. Always consult drug reference guides and consider patient-specific factors before prescribing.
        </p>
      </SectionCard>
    </div>
  );
}