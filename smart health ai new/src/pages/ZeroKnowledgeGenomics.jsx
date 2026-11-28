import { useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, DataTable, StatusBadge, Bar } from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';
import { createClinicalModuleReview, exportClinicalModuleReview } from '../lib/clinicalModuleReview.js';

/**
 * Zero-Knowledge Genomics — ZKP protocol manager for privacy-preserving
 * genomic research sharing.
 *
 * Each request states a CLAIM ("carrier of BRCA1 c.5266dupC", "age ≥ 18",
 * "member of cohort CHF-2024") and a proof system. The simulator walks the
 * commit → prove → verify pipeline with deterministic synthetic timings and
 * proof sizes, and — the part that matters — lists exactly which fields stay
 * hidden. Soundness/completeness are properties of the protocol, not of this
 * demo; the page labels itself as a simulation everywhere.
 */

const REQUESTS = [
  {
    id: 'ZKP-1041',
    partner: 'Nordic Breast Cancer Consortium',
    claim: 'Carrier of BRCA1 c.5266dupC (pathogenic)',
    system: 'Groth16 SNARK',
    setup: 'ceremony (n=87)',
    reveals: ['true/false carrier status'],
    hides: ['full variant list', 'raw VCF', 'identity', 'family pedigree'],
    proveMs: 412,
    proofKb: 0.19,
    verifyMs: 4,
    soundness: '1.2e-77 (simulated)',
  },
  {
    id: 'ZKP-1042',
    partner: 'National Biobank Federation',
    claim: 'Age ≥ 18 and consent on file',
    system: 'Bulletproofs range proof',
    setup: 'transparent (no trusted setup)',
    reveals: ['age-in-range boolean'],
    hides: ['date of birth', 'consent document', 'identity'],
    proveMs: 96,
    proofKb: 0.7,
    verifyMs: 18,
    soundness: '2^-80 (simulated)',
  },
  {
    id: 'ZKP-1043',
    partner: 'CHF2DB Reproduction Study',
    claim: 'Genome clusters within cohort CHF-2024 (set membership)',
    system: 'Merkle-set membership SNARK',
    setup: 'public cohort root',
    reveals: ['membership boolean'],
    hides: ['which cohort member', 'genotype', 'phenotype table'],
    proveMs: 268,
    proofKb: 0.31,
    verifyMs: 6,
    soundness: '1.9e-61 (simulated)',
  },
  {
    id: 'ZKP-1044',
    partner: 'Pharmacogenomics Trial PGX-9',
    claim: 'CYP2C19 metabolizer class ∈ {IM, PM} (eligibility)',
    system: 'PLONK (lookup argument)',
    setup: 'universal SRS',
    reveals: ['eligibility boolean'],
    hides: ['diplotype', 'star-alleles', 'other PGx genes'],
    proveMs: 631,
    proofKb: 1.1,
    verifyMs: 9,
    soundness: '3.4e-44 (simulated)',
  },
];

const STAGES = ['commit', 'prove', 'verify', 'share'];

export default function ZeroKnowledgeGenomics() {
  const { isDoctor } = useRole();
  const [selected, setSelected] = useState(REQUESTS[0].id);
  const [stage, setStage] = useState(0);
  const [runs, setRuns] = useState({});

  const req = REQUESTS.find((r) => r.id === selected) ?? REQUESTS[0];

  const runProof = () => {
    // Deterministic simulation: protocol parameters only, no wall-clock reads
    // (render-purity lint) — the register shows verify status, not timestamps.
    setRuns({ ...runs, [req.id]: { proveMs: req.proveMs, verifyMs: req.verifyMs, ok: true } });
    setStage(3);
  };

  const stats = useMemo(() => {
    const totalProofKb = REQUESTS.reduce((a, r) => a + r.proofKb, 0);
    const avgVerify = REQUESTS.reduce((a, r) => a + r.verifyMs, 0) / REQUESTS.length;
    return { totalProofKb, avgVerify };
  }, []);

  const executed = runs[req.id];
  const exportReview = (format) => {
    const envelope = createClinicalModuleReview({
      systemId: 'zero-knowledge-genomics',
      reportType: 'simulated-zkp-request-review',
      sourceReferences: [`simulated-request:${req.id}`],
      findings: [{ type: 'predicate', claim: req.claim, hiddenFields: req.hidden, released: req.released }],
      warnings: ['All proof timing, soundness and verification status are simulated.'],
      limitations: ['No real cryptographic implementation or genomic commitment was executed.', 'This does not establish an operational zero-knowledge protocol.'],
      uncertainty: { executed: Boolean(executed), simulatedParameters: true },
      metrics: { proofKb: req.proofKb, simulatedVerifyMs: req.verifyMs },
    });
    if (envelope.valid) exportClinicalModuleReview(envelope.report, format);
  };

  return (
    <PageShell
      kicker="Privacy cryptography"
      title="Zero-Knowledge Genomics — proof protocol manager"
      doctorLead={`${REQUESTS.length} pending sharing requests. Aggregate proof payload ${stats.totalProofKb.toFixed(2)} kB, mean verify ${stats.avgVerify.toFixed(1)} ms. Zero-knowledge property: the verifier learns only the claimed predicate; genotype, VCF and identity never leave the trust boundary. Soundness figures are simulated protocol parameters, not measured security.`}
      patientLead="You can prove a fact about your genes ('yes, I qualify for this study') without ever showing your DNA file — like proving you're over 18 by showing a badge, not your birth certificate."
      guidance="You stay in control: every share request lists exactly what is revealed and what stays hidden before you approve it."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <select value={selected} onChange={(e) => { setSelected(e.target.value); setStage(0); }} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs text-slate-200" aria-label="Sharing request">
            {REQUESTS.map((r) => (
              <option key={r.id} value={r.id}>{r.id} — {r.partner}</option>
            ))}
          </select>
          <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300" onClick={() => exportReview('json')}>Export JSON</button>
          <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300" onClick={() => exportReview('md')}>Export Markdown</button>
        </div>
      }
    >
      <Grid cols={3}>
        <StatCard label="Proof payload (this claim)" value={req.proofKb.toFixed(2)} unit="kB" tone="deep" ci={req.system} patientNote="The tiny mathematical certificate sent instead of your genes." />
        <StatCard label="Prover time" value={executed ? executed.proveMs : req.proveMs} unit="ms" tone="info" ci="one-time, on-device" patientNote="How long your device takes to prepare the certificate." />
        <StatCard label="Verifier time" value={executed ? executed.verifyMs : req.verifyMs} unit="ms" tone="ok" ci="researcher side" patientNote="How fast the study can check it — without seeing your data." />
      </Grid>

      <SectionCard
        title={`Request ${req.id}: ${req.claim}`}
        subtitle={`${req.partner} · ${req.system} · ${req.setup}`}
        right={
          <button
            type="button"
            onClick={runProof}
            className="rounded-full border border-purple-500/40 bg-purple-500/15 px-4 py-1.5 text-xs font-medium text-purple-300 hover:bg-purple-500/25"
          >
            Run commit → prove → verify
          </button>
        }
      >
        <ol className="grid gap-3 md:grid-cols-4">
          {STAGES.map((s, i) => {
            const active = stage >= i + (executed ? 1 : 0);
            const labels = {
              commit: ['Commit to genotype hash', 'Your genome is locked into a mathematical commitment.'],
              prove: ['Generate ZK proof', 'Your device proves the claim using the locked commitment.'],
              verify: ['Partner verifies proof', 'The partner checks the proof — seeing only yes/no.'],
              share: ['Predicate released', 'Only the single true/false answer is shared.'],
            };
            return (
              <li key={s} className={`rounded-xl border p-3 ${active ? 'border-purple-500/40 bg-purple-500/10' : 'border-slate-700/60 bg-slate-800/40'}`}>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-100">
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${active ? 'bg-purple-500/30 text-purple-200' : 'bg-slate-700 text-slate-400'}`}>{i + 1}</span>
                  {s}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{isDoctor ? labels[s][0] : labels[s][1]}</p>
              </li>
            );
          })}
        </ol>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <h3 className="text-xs font-medium uppercase tracking-wide text-emerald-300">Revealed</h3>
            <ul className="mt-2 space-y-1 text-xs text-emerald-100">
              {req.reveals.map((x) => <li key={x}>• {x}</li>)}
            </ul>
          </div>
          <div className="rounded-xl border border-slate-600/60 bg-slate-800/50 p-4">
            <h3 className="text-xs font-medium uppercase tracking-wide text-slate-300">Never leaves device</h3>
            <ul className="mt-2 space-y-1 text-xs text-slate-400">
              {req.hides.map((x) => <li key={x}>• {x}</li>)}
            </ul>
          </div>
        </div>

        {executed ? (
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
            <StatusBadge level="ok" doctor={`verify OK · ${executed.verifyMs} ms · soundness ${req.soundness}`} patient="Green — proof checked, privacy kept" />
            <span className="text-slate-500">Simulated proof run completed for {req.id}.</span>
          </div>
        ) : null}
        <Bar label="Privacy budget spent (revealed fields / total fields in record)" value={req.reveals.length / (req.reveals.length + req.hides.length)} tone="ok" />
      </SectionCard>

      <SectionCard title="Protocol register" subtitle="All sharing requests and their cryptographic parameters.">
        <DataTable
          columns={[
            { key: 'id', label: 'Request' },
            { key: 'partner', label: 'Partner' },
            { key: 'claim', label: 'Claim (predicate)' },
            { key: 'system', label: 'Proof system' },
            { key: 'proofKb', label: 'Proof kB', align: 'right' },
            { key: 'verifyMs', label: 'Verify ms', align: 'right' },
            { key: 'state', label: 'State' },
          ]}
          rows={REQUESTS.map((r) => ({
            key: r.id,
            id: r.id,
            partner: r.partner,
            claim: r.claim,
            system: r.system,
            proofKb: r.proofKb.toFixed(2),
            verifyMs: r.verifyMs,
            state: runs[r.id] ? <StatusBadge level="ok" doctor="verified" patient="Green — done" /> : <StatusBadge level="warn" doctor="pending" patient="Yellow — waiting" />,
          }))}
        />
        <p className="text-[11px] leading-relaxed text-slate-500">
          Simulation only: timings, proof sizes and soundness values are illustrative protocol parameters. A real
          deployment requires audited circuits, a trusted-setup ceremony (where applicable) and independent
          cryptographic review before any genomic data is committed.
        </p>
      </SectionCard>
    </PageShell>
  );
}
