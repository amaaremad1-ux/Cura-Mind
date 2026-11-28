import { useMemo, useState } from 'react';
import { Panel, Badge, StatCard, Slider, ProtoTag } from '../ui/index.js';
import { calculateTwinTrajectory } from '../../lib/celineClinicalEngine.js';

const ORGANS = {
  cardiac: {
    label: 'Cardiac (LV contractility)',
    functionLabel: 'Ejection fraction %',
    fn: 55,
    biomarker: 'Systolic BP',
    unit: 'mmHg',
    E0: 120, Emax: 40, EC50: 3.0, direction: 'lower',
    drug: 'Milrinone infusion',
    toxic: 80,
  },
  renal: {
    label: 'Renal (tubular clearance)',
    functionLabel: 'eGFR mL/min/1.73m²',
    fn: 45,
    biomarker: 'Serum Creatinine',
    unit: 'mg/dL',
    E0: 1.1, Emax: 0.4, EC50: 1.5, direction: 'raise',
    drug: 'Dopamine infusion',
    toxic: 3.5,
  },
};

const HOURS = [0, 1, 2, 4, 6, 8, 12, 18, 24];

export default function ModuleTwinIcu({ profile }) {
  const [organKey, setOrganKey] = useState('cardiac');
  const [organFn, setOrganFn] = useState(ORGANS['cardiac'].fn);
  const [dose, setDose] = useState(5);
  const [hour, setHour] = useState(0);

  const organ = ORGANS[organKey];
  const traj = useMemo(() => calculateTwinTrajectory(organ, organFn, dose, hour), [organ, organFn, dose, hour]);

  const peakEffect = traj.effectAt(traj.Cmax);
  const margin = organ.toxic / traj.Cmax;
  const level = margin < 1.2 ? 'crit' : margin < 2 ? 'warn' : 'ok';

  return (
    <div className="celine-module">
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <h2 className="page-title">02 · Digital Twin / ICU Simulator</h2>
          <p className="page-subtitle">Predictive trajectories for {profile?.name ?? 'the subject'} — educational only.</p>
        </div>
        <ProtoTag compact />
      </div>

      <div className="stat-grid" style={{ marginBottom: 16, marginTop: 8 }}>
        <StatCard label={organ.functionLabel} value={organ.fn} unit={organ.unit} tone="info" note={`Baseline organ function`} />
        <StatCard label="Drug Dose" value={dose} unit="units" tone="info" note={organ.drug} />
        <StatCard label="Simulated Hour" value={hour} unit="h" tone="info" />
        <StatCard label={`Projected ${organ.biomarker}`} value={peakEffect.toFixed(1)} unit={organ.unit} tone={level} ci={`margin ×${margin.toFixed(1)}`} />
      </div>

      <div className="celine-grid-2" style={{ marginBottom: 16 }}>
        <Panel title="Organ Function Slider" subtitle={organ.functionLabel}>
          <Slider label="Organ Function %" value={organ.fn} min={5} max={100} step={1} unit="%" onChange={setOrganFn} />
        </Panel>

        <Panel title="Drug Dose Slider" subtitle={organ.drug}>
          <Slider label="Dose" value={dose} min={0} max={20} step={0.5} unit="units" onChange={setDose} />
        </Panel>

        <Panel title="Time Course" subtitle="24-hr simulated trajectory">
          <Slider label="Hour" value={hour} min={0} max={23} step={1} unit="h" onChange={setHour} />
          <div className="h-32 w-full rounded-lg border border-slate-700/60 bg-slate-950/60 relative">
            {HOURS.map((t) => {
              const point = traj.curve.find(c => Math.abs(c.t - t) < 0.5);
              const h = point ? Math.min(1, point.C / organ.toxic) : 0;
              return (
                <div key={t} className="absolute left-[${t * 14}%] bottom-1 flex flex-col items-center text-[10px] text-slate-500">
                  <div className="relative w-1/4 rounded bg-slate-700/40">{Math.max(3, h * 100)}%</div>
                  <span>{t}h</span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <SectionCard title="PK/PD Summary" subtitle={level === 'ok' ? 'Safe margin' : level === 'warn' ? 'Close to limit' : 'Over toxic threshold'}>
          <div className="grid gap-2 text-[11px] text-slate-300">
            <div>Cmax: {traj.Cmax.toFixed(2)} {organ.unit}</div>
            <div>AUC: {traj.AUC.toFixed(1)} mg·h/L</div>
            <div>t½: {traj.halfLife.toFixed(1)} h</div>
            <div>Emax effect: {peakEffect.toFixed(1)} {organ.unit}</div>
          </div>
          <StatusBadge level={level} doctor={`margin ×${margin.toFixed(1)}`} patient={level === 'ok' ? 'Green — safe' : level === 'warn' ? 'Yellow — monitor' : 'Red — over limit'} />
        </SectionCard>

        <SectionCard title="24-Hour Trajectory Chart" subtitle="Drug level over time with toxic threshold line">
          <div className="flex h-32 items-end gap-2">
            {traj.curve.map(({ t, C }) => {
              const over = C > organ.toxic;
              return (
                <div key={t} className="flex flex-1 flex-col items-center gap-1 text-[10px]">
                  <div className="relative flex w-full flex-1 items-end rounded bg-slate-700/40">
                    <div className={`w-full rounded ${over ? 'bg-rose-400/80' : 'bg-cyan-400/70'}`} style={{ height: `${Math.max(3, Math.min(1, C / organ.toxic) * 100)}%` }} title={`t=${t}h, C=${C.toFixed(2)}`} />
                  </div>
                  <span className="text-[10px] text-slate-500">t={t}h</span>
                </div>
              );
            })}
          </div>
          <div className="text-[11px] text-slate-500">
            Toxic threshold: {organ.toxic} {organ.unit} · Current Cmax: {traj.Cmax.toFixed(2)} {organ.unit}
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Safety Margin Analysis" subtitle={level === 'ok' ? 'No intervention needed' : level === 'warn' ? 'Consider dose reduction' : 'Hold dose and reassess'}>
        <StatusBadge level={level} doctor={`margin ×${margin.toFixed(1)}`} patient={level === 'ok' ? 'Green — safe' : level === 'warn' ? 'Yellow — monitor' : 'Red — over limit'} />
        <div className="grid gap-2 text-[11px] leading-relaxed text-slate-300">
          <div>Organ function: {organ.fn}%</div>
          <div>Toxic threshold: {organ.toxic} {organ.unit}</div>
          <div>Current Cmax: {traj.Cmax.toFixed(2)} {organ.unit}</div>
          <div>Margin: ×{margin.toFixed(1)}</div>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-500">
          The twin is a teaching and planning aid built on synthetic physiology. Real dosing decisions require
          therapeutic drug monitoring, validated population-PK models and a licensed prescriber.
        </p>
      </SectionCard>
    </div>
  );
}