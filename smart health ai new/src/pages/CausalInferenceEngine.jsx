import { useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, DataTable, StatusBadge } from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';
import { createClinicalModuleReview, exportClinicalModuleReview } from '../lib/clinicalModuleReview.js';

/**
 * Causal Inference Engine — DAG visualizer separating cause from correlation.
 *
 * Path arithmetic: a directed path's strength is the product of its edge
 * coefficients (standard linear-SEM interpretation). The total causal effect of
 * X on Y sums all directed paths; the observed correlation additionally contains
 * back-door (confounded) paths, which vanish when the confounder set is
 * adjusted for. That gap — corr vs causal — is the whole point of the page.
 */

const NODES = [
  { id: 'adip', label: 'Adiposity (visceral)', x: 60, y: 40, plain: 'extra body fat' },
  { id: 'ir', label: 'Insulin resistance', x: 250, y: 20, plain: 'cells responding poorly to insulin' },
  { id: 'infl', label: 'Chronic inflammation (hs-CRP)', x: 60, y: 150, plain: 'long-term inflammation' },
  { id: 'htn', label: 'Hypertension', x: 250, y: 130, plain: 'high blood pressure' },
  { id: 'dys', label: 'Dyslipidemia', x: 250, y: 240, plain: 'unhealthy cholesterol' },
  { id: 'ckd', label: 'CKD progression', x: 440, y: 200, plain: 'kidney disease getting worse' },
  { id: 'cv', label: 'CV event (MI/stroke)', x: 440, y: 60, plain: 'heart attack or stroke' },
];

const EDGES = [
  { from: 'adip', to: 'ir', w: 0.62 },
  { from: 'adip', to: 'infl', w: 0.48 },
  { from: 'ir', to: 'htn', w: 0.41 },
  { from: 'ir', to: 'dys', w: 0.55 },
  { from: 'infl', to: 'htn', w: 0.29 },
  { from: 'infl', to: 'ckd', w: 0.33 },
  { from: 'htn', to: 'ckd', w: 0.46 },
  { from: 'htn', to: 'cv', w: 0.52 },
  { from: 'dys', to: 'cv', w: 0.44 },
  { from: 'ckd', to: 'cv', w: 0.38 },
];

const CONFOUNDERS = {
  adip: [],
  ir: ['adip'],
  infl: ['adip'],
  htn: ['adip', 'ir', 'infl'],
  dys: ['adip', 'ir'],
  ckd: ['adip', 'infl', 'htn'],
  cv: ['adip', 'htn', 'dys', 'ckd'],
};

/** All directed paths from `from` to `to` (DFS, DAG so no cycles). */
function directedPaths(from, to, adj, current = [], seen = new Set()) {
  if (from === to) return [current];
  const out = [];
  seen.add(from);
  for (const e of adj[from] ?? []) {
    if (seen.has(e.to)) continue;
    out.push(...directedPaths(e.to, to, adj, [...current, e], new Set(seen)));
  }
  return out;
}

function pathStrength(path) {
  return path.reduce((acc, e) => acc * e.w, 1);
}

export default function CausalInferenceEngine() {
  const { isDoctor } = useRole();
  const [exposure, setExposure] = useState('ir');
  const [outcome, setOutcome] = useState('cv');
  const [adjusted, setAdjusted] = useState(true);

  const adj = useMemo(() => {
    const map = {};
    for (const e of EDGES) (map[e.from] ??= []).push(e);
    return map;
  }, []);

  const analysis = useMemo(() => {
    const paths = directedPaths(exposure, outcome, adj);
    const causal = paths.reduce((acc, p) => acc + pathStrength(p), 0);
    // Observed correlation proxy: causal + confounded back-door contribution
    // (sum of confounder→exposure × confounder→outcome direct edges).
    const conf = CONFOUNDERS[exposure] ?? [];
    const backDoor = conf.reduce((acc, c) => {
      const ce = EDGES.find((e) => e.from === c && e.to === exposure);
      const co = EDGES.find((e) => e.from === c && e.to === outcome);
      const coPath = directedPaths(c, outcome, adj).reduce((s, p) => s + pathStrength(p), 0);
      return acc + (ce ? ce.w : 0) * (co ? co.w : coPath * 0.5);
    }, 0);
    const observed = causal + (adjusted ? 0 : backDoor);
    const biasShare = observed > 0 ? backDoor / observed : 0;
    const ranked = paths
      .map((p) => ({ path: p, strength: pathStrength(p) }))
      .sort((a, b) => b.strength - a.strength);
    return { paths: ranked, causal, backDoor, observed, biasShare, conf };
  }, [exposure, outcome, adj, adjusted]);

  const nodeById = Object.fromEntries(NODES.map((n) => [n.id, n]));
  const onPathIds = useMemo(() => {
    const set = new Set([exposure, outcome]);
    for (const { path } of analysis.paths) for (const e of path) { set.add(e.from); set.add(e.to); }
    return set;
  }, [analysis, exposure, outcome]);

  const level = analysis.causal >= 0.3 ? 'crit' : analysis.causal >= 0.15 ? 'warn' : 'ok';
  const exportReview = (format) => {
    const envelope = createClinicalModuleReview({
      systemId: 'causal-inference-engine',
      reportType: 'synthetic-causal-dag-review',
      findings: [{
        type: 'directed-effect',
        exposure,
        outcome,
        value: analysis.causal,
        observedAssociation: analysis.observed,
        confounders: analysis.conf,
      }],
      sourceReferences: ['synthetic-causal-dag:7-node-SEM'],
      warnings: ['The graph is a teaching model, not a fitted treatment-effect estimate.'],
      limitations: ['Association and path arithmetic do not prove causation.', 'Sensitivity analysis and real data validation are not performed.'],
      uncertainty: { adjusted, confoundingShare: analysis.biasShare },
      metrics: { directedEffect: analysis.causal, observedAssociation: analysis.observed },
    });
    if (envelope.valid) exportClinicalModuleReview(envelope.report, format);
  };

  return (
    <PageShell
      kicker="Causal AI"
      title="Causal Inference Engine — DAG root-cause isolator"
      doctorLead={`Linear-SEM DAG, 7 nodes / ${EDGES.length} edges. Total directed effect of ${exposure} → ${outcome} = ${analysis.causal.toFixed(3)} over ${analysis.paths.length} directed path(s). ${adjusted ? `Adjusting for {${analysis.conf.join(', ') || '∅'}} closes the back-door:` : 'UNADJUSTED:'} observed association ${analysis.observed.toFixed(3)} ⇒ confounding bias ${(analysis.biasShare * 100).toFixed(0)}% of the raw signal is NOT causal.`}
      patientLead="Some things merely happen together without one causing the other. This page draws the cause-and-effect map and shows which risks are real causes, not just neighbors."
      guidance="When you see two health problems listed together, ask your doctor which one is the cause — treating the cause is what helps."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={adjusted} onChange={(e) => setAdjusted(e.target.checked)} className="accent-emerald-400" />
            Adjust for confounders (close back-door)
          </label>
          <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300" onClick={() => exportReview('json')}>Export JSON</button>
          <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300" onClick={() => exportReview('md')}>Export Markdown</button>
        </div>
      }
    >
      <Grid cols={3}>
        <StatCard label="Total causal effect" value={analysis.causal.toFixed(3)} tone={level} ci="Σ over all directed paths (product of edge β)" patientNote="How much of the outcome is truly driven by the chosen cause." />
        <StatCard label="Observed association" value={analysis.observed.toFixed(3)} tone={adjusted ? 'ok' : 'warn'} ci={adjusted ? 'back-door closed' : 'raw correlation, confounded'} patientNote={adjusted ? 'After fair comparison, what the data shows.' : 'Before fair comparison — partly misleading.'} />
        <StatCard label="Non-causal share of signal" value={`${(analysis.biasShare * 100).toFixed(0)}%`} tone={analysis.biasShare > 0.3 ? 'warn' : 'ok'} ci="back-door / observed" patientNote="The part of the link that is coincidence or shared cause, not real cause." />
      </Grid>

      <SectionCard
        title="Causal DAG"
        subtitle="Highlighted nodes/edges lie on directed paths from the exposure to the outcome. Dashed = confounder links."
        right={
          <div className="flex gap-2">
            <select value={exposure} onChange={(e) => setExposure(e.target.value)} className="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-xs text-cyan-300" aria-label="Exposure">
              {NODES.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
            </select>
            <span className="self-center text-slate-500">→</span>
            <select value={outcome} onChange={(e) => setOutcome(e.target.value)} className="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-xs text-rose-300" aria-label="Outcome">
              {NODES.map((n) => <option key={n.id} value={n.id}>{n.label}</option>)}
            </select>
          </div>
        }
      >
        <svg viewBox="0 0 560 300" className="w-full rounded-lg border border-slate-700/60 bg-slate-950/60" role="img" aria-label="Causal directed acyclic graph">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#67e8f9" />
            </marker>
          </defs>
          {EDGES.map((e) => {
            const a = nodeById[e.from];
            const b = nodeById[e.to];
            const active = onPathIds.has(e.from) && onPathIds.has(e.to);
            return (
              <g key={`${e.from}-${e.to}`}>
                <line
                  x1={a.x + 40} y1={a.y + 14} x2={b.x - 6} y2={b.y + 14}
                  stroke={active ? '#22d3ee' : '#475569'}
                  strokeWidth={active ? 1.5 + e.w * 2 : 1}
                  strokeDasharray={active ? '' : '4 4'}
                  markerEnd="url(#arrow)"
                  opacity={active ? 0.95 : 0.5}
                />
                <text x={(a.x + b.x) / 2 + 18} y={(a.y + b.y) / 2 + 8} fill={active ? '#a5f3fc' : '#64748b'} fontSize="9">
                  β={e.w.toFixed(2)}
                </text>
              </g>
            );
          })}
          {NODES.map((n) => {
            const isExp = n.id === exposure;
            const isOut = n.id === outcome;
            const active = onPathIds.has(n.id);
            return (
              <g key={n.id}>
                <rect
                  x={n.x - 40} y={n.y} width={150} height={28} rx={8}
                  fill={isExp ? 'rgba(34,211,238,0.15)' : isOut ? 'rgba(251,113,133,0.15)' : active ? 'rgba(148,163,184,0.10)' : 'rgba(30,41,59,0.6)'}
                  stroke={isExp ? '#22d3ee' : isOut ? '#fb7185' : active ? '#94a3b8' : '#334155'}
                />
                <text x={n.x + 35} y={n.y + 12} textAnchor="middle" fill="#e2e8f0" fontSize="9.5">
                  {n.label}
                </text>
                <text x={n.x + 35} y={n.y + 23} textAnchor="middle" fill="#64748b" fontSize="8">
                  {isDoctor ? n.id : n.plain}
                </text>
              </g>
            );
          })}
        </svg>
      </SectionCard>

      <SectionCard title="Directed path decomposition" subtitle="Each path's contribution is the product of its edge coefficients.">
        <DataTable
          columns={[
            { key: 'path', label: 'Directed path' },
            { key: 'strength', label: 'Path strength', align: 'right' },
            { key: 'share', label: 'Share of total', align: 'right' },
          ]}
          rows={analysis.paths.map(({ path, strength }) => ({
            key: path.map((e) => `${e.from}>${e.to}`).join(' '),
            path: [path[0].from, ...path.map((e) => e.to)].map((id) => (isDoctor ? id : nodeById[id].plain)).join(' → '),
            strength: strength.toFixed(3),
            share: `${((strength / (analysis.causal || 1)) * 100).toFixed(0)}%`,
          }))}
          empty="No directed path — the association is purely confounded or reverse."
        />
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <StatusBadge level={adjusted ? 'ok' : 'warn'} doctor={adjusted ? 'back-door closed' : 'back-door OPEN'} patient={adjusted ? 'Green — fair comparison' : 'Yellow — comparison not fair yet'} />
          <span>Confounder set for {isDoctor ? exposure : nodeById[exposure].plain}: {analysis.conf.length ? analysis.conf.map((c) => nodeById[c].label).join(', ') : 'none needed'}</span>
        </div>
      </SectionCard>
    </PageShell>
  );
}
