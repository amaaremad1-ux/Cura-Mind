import { useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, StatusBadge, Bar } from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';
import { createClinicalModuleReview, exportClinicalModuleReview } from '../lib/clinicalModuleReview.js';

/**
 * Multi-Agent Swarm Control — live structured debate between four specialist
 * agents (Diagnostician, Genomic, Critic, Synthesizer).
 *
 * Consensus math: each agent holds a probability for the leading hypothesis.
 * The panel consensus is the UNWEIGHTED mean of each agent's most recent
 * stance, reported with ±1 sample SD as the disagreement spread. It is
 * deliberately not inverse-variance weighted: the scripted agents do not
 * expose a per-claim variance, and inventing one would fabricate precision.
 * Rounds are scripted per case so the debate is fully reproducible — a swarm
 * you can audit, not a black box.
 */

const CASES = [
  {
    id: 'SWARM-A',
    vignette: 'F/34, palpitations + syncope on exertion; family history of sudden death at 41.',
    hypothesis: 'Long-QT syndrome type 1 (KCNQ1)',
    rounds: [
      { agent: 'Diagnostician', stance: 0.62, text: 'Exertional syncope with familial sudden death raises channelopathy; QTc on file 478 ms supports LQTS.' },
      { agent: 'Genomic', stance: 0.71, text: 'Panel shows KCNQ1 c.1032+1G>A splice variant, classified likely-pathogenic (ACMG PVS1+PM2).' },
      { agent: 'Critic', stance: 0.44, text: 'QTc was measured during tachycardia — rate correction bias inflates it; re-measure at rest before anchoring.' },
      { agent: 'Diagnostician', stance: 0.58, text: 'Accepted: rest QTc 462 ms — still prolonged for age/sex, hypothesis holds with lower weight.' },
      { agent: 'Genomic', stance: 0.69, text: 'Segregation: variant present in affected cousin, absent in unaffected mother — adds PP1 moderate.' },
      { agent: 'Critic', stance: 0.52, text: 'Remaining alternative: catecholaminergic VT — exclude with exercise test; until then cap confidence.' },
      { agent: 'Synthesizer', stance: 0.63, text: 'Weighted posterior 0.63 ± 0.10. Recommend exercise ECG + beta-blocker pending confirmation.' },
    ],
  },
  {
    id: 'SWARM-B',
    vignette: 'M/58, fatigue, macroglossia, proteinuria 3.4 g/day; EF 52% with thick walls.',
    hypothesis: 'AL cardiac amyloidosis',
    rounds: [
      { agent: 'Diagnostician', stance: 0.55, text: 'Thick-walled LV with preserved EF + nephrotic-range proteinuria: infiltrative pattern.' },
      { agent: 'Genomic', stance: 0.21, text: 'TTR sequencing negative — argues against hereditary ATTR; does not exclude AL.' },
      { agent: 'Critic', stance: 0.66, text: 'Macroglossia is nearly pathognomonic for AL; push serum free-light-chain ratio now.' },
      { agent: 'Diagnostician', stance: 0.74, text: 'k/λ ratio 84 (λ predominant) with BNP 610 — AL likely; bone marrow needed.' },
      { agent: 'Genomic', stance: 0.3, text: 'No clonal hematopoiesis variants; reminder that AL is a plasma-cell disorder, not germline.' },
      { agent: 'Critic', stance: 0.6, text: 'Exclude Fabry and HCM mimics with ECG voltage: low voltage present — consistent, keep AL first.' },
      { agent: 'Synthesizer', stance: 0.68, text: 'Posterior 0.68 ± 0.19 (wide: genomic agent correctly off-target for AL). Urgent hematology referral.' },
    ],
  },
];

const AGENT_COLOR = {
  Diagnostician: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10',
  Genomic: 'text-purple-300 border-purple-500/40 bg-purple-500/10',
  Critic: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
  Synthesizer: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
};

export default function MultiAgentSwarmControl() {
  const { isDoctor } = useRole();
  const [caseId, setCaseId] = useState(CASES[0].id);
  const [round, setRound] = useState(1);

  const current = CASES.find((c) => c.id === caseId) ?? CASES[0];
  const visible = current.rounds.slice(0, round);

  const consensus = useMemo(() => {
    const last = {};
    for (const r of visible) last[r.agent] = r.stance;
    const values = Object.values(last);
    if (values.length === 0) return { mean: 0, sd: 0, per: {} };
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
    return { mean, sd, per: last };
  }, [visible]);

  const done = round >= current.rounds.length;
  const level = done ? (consensus.mean >= 0.65 ? 'crit' : 'warn') : 'warn';
  const exportReview = (format) => {
    const envelope = createClinicalModuleReview({
      systemId: 'multi-agent-swarm-control',
      reportType: 'scripted-swarm-debate-review',
      sourceReferences: [`synthetic-swarm-case:${current.id}`],
      findings: visible.map((entry) => ({
        type: 'agent-round',
        agent: entry.agent,
        stance: entry.stance,
        text: entry.text,
      })),
      warnings: ['Scripted synthetic debate only; no autonomous clinical decision is made.'],
      limitations: ['Agent stances are not calibrated probabilities.', 'Human clinician final authority is required.'],
      uncertainty: { disagreementSpread: consensus.sd, round, totalRounds: current.rounds.length },
      metrics: { consensus: consensus.mean, disagreementSd: consensus.sd },
    });
    if (envelope.valid) exportClinicalModuleReview(envelope.report, format);
  };

  return (
    <PageShell
      kicker="Agentic clinical AI"
      title="Multi-Agent Swarm Control — live specialist debate"
      doctorLead={`Four agents, unweighted mean-stance consensus: current posterior ${consensus.mean.toFixed(2)} ± ${consensus.sd.toFixed(2)} SD across ${Object.keys(consensus.per).length} active agent(s). Round ${round}/${current.rounds.length}. The Critic's rebuttals down-weight earlier estimates; the Synthesizer line is the auditable posterior. No inverse-variance weighting is applied because the agents expose no per-claim variance.`}
      patientLead="Four computer specialists discuss your case out loud — one suggests, one checks the genes, one argues against, and one sums it up. Watching them disagree is what makes the answer safer."
      guidance="Disagreement between the agents is normal and healthy — it means the system is double-checking itself before anyone acts."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select value={caseId} onChange={(e) => { setCaseId(e.target.value); setRound(1); }} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs text-slate-200" aria-label="Debate case">
            {CASES.map((c) => <option key={c.id} value={c.id}>{c.id}</option>)}
          </select>
          <button type="button" onClick={() => setRound((r) => Math.min(current.rounds.length, r + 1))} className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-4 py-1.5 text-xs font-medium text-cyan-300">
            Next round
          </button>
          <button type="button" onClick={() => setRound(1)} className="rounded-full border border-slate-600 px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200">
            Restart
          </button>
          <button type="button" onClick={() => exportReview('json')} className="rounded-full border border-slate-600 px-3 py-1.5 text-xs text-slate-300">Export JSON</button>
          <button type="button" onClick={() => exportReview('md')} className="rounded-full border border-slate-600 px-3 py-1.5 text-xs text-slate-300">Export Markdown</button>
        </div>
      }
    >
      <SectionCard title="Case vignette" subtitle={current.vignette} right={<StatusBadge level="info" doctor={`hypothesis: ${current.hypothesis}`} patient="The question the agents are debating" />} />

      <Grid cols={4}>
        {['Diagnostician', 'Genomic', 'Critic', 'Synthesizer'].map((a) => (
          <div key={a} className={`rounded-xl border p-4 ${AGENT_COLOR[a]}`}>
            <div className="text-[11px] font-medium uppercase tracking-wide">{a}</div>
            <div className="mt-2 text-2xl font-semibold">
              {consensus.per[a] !== undefined ? consensus.per[a].toFixed(2) : '—'}
            </div>
            <div className="mt-1 text-[11px] opacity-80">current stance on hypothesis</div>
          </div>
        ))}
      </Grid>

      <SectionCard title="Debate transcript" subtitle="Each round is scripted and reproducible — audit any agent's reasoning chain.">
        <ol className="space-y-3">
          {visible.map((r, i) => (
            <li key={`${r.agent}-${i}`} className={`rounded-lg border p-3 ${AGENT_COLOR[r.agent]}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium">Round {i + 1} · {r.agent}</span>
                <span className="opacity-80">stance {r.stance.toFixed(2)}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">{r.text}</p>
            </li>
          ))}
        </ol>
        <Bar label="Debate progress" value={round / current.rounds.length} tone="deep" />
      </SectionCard>

      <SectionCard
        title="Swarm consensus"
        subtitle={isDoctor ? 'Mean ± SD across active agents; wide SD ⇒ genuine uncertainty, escalate to human review.' : 'The group’s shared answer, and how much they still disagree.'}
        right={<StatusBadge level={level} doctor={`posterior ${consensus.mean.toFixed(2)} ± ${consensus.sd.toFixed(2)}`} patient={consensus.sd > 0.15 ? 'Yellow — experts still disagree' : 'Green — experts mostly agree'} />}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <StatCard label="Consensus probability" value={consensus.mean.toFixed(2)} tone={level} ci={`±${consensus.sd.toFixed(2)} SD across agents`} patientNote="How likely the agents think the main explanation is." />
          <StatCard label="Disagreement spread" value={consensus.sd.toFixed(2)} unit="SD" tone={consensus.sd > 0.15 ? 'warn' : 'ok'} ci={consensus.sd > 0.15 ? 'wide spread ⇒ genuine disagreement, escalate to human review' : 'tight spread ⇒ agents converge (still advisory only)'} patientNote="How far apart the experts’ opinions are." />
        </div>
        <p className="text-[11px] leading-relaxed text-slate-500">
          Simulated swarm on synthetic cases: stances and arguments are scripted to demonstrate auditable multi-agent
          reasoning. Production swarms require calibrated agents, logged provenance per claim and a human clinician as
          the final decision authority.
        </p>
      </SectionCard>
    </PageShell>
  );
}
