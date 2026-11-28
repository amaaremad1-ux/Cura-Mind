import { useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, DataTable, StatusBadge, Bar } from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';
import { createClinicalModuleReview, exportClinicalModuleReview } from '../lib/clinicalModuleReview.js';

/**
 * Adversarial / OOD Guard — data-integrity firewall for incoming lab feeds.
 *
 * Each record is scored with a diagonal Mahalanobis proxy:
 *   D = sqrt( Σ zᵢ² / n ),  zᵢ = (xᵢ − μᵢ) / σᵢ
 * plus hard physiological plausibility rules (values outside survivable ranges
 * are "corrupted" regardless of distance). High D with plausible values =
 * out-of-distribution (rare but possible phenotype); implausible = corrupted;
 * repeated near-identical values = sensor noise / stuck line.
 * Quarantined records never reach the models — that is the safety property.
 */

const REF = {
  pH: { mu: 7.4, sd: 0.05, min: 6.8, max: 7.8, unit: '' },
  K: { mu: 4.2, sd: 0.4, min: 2.5, max: 6.5, unit: 'mmol/L' },
  Na: { mu: 139, sd: 3, min: 120, max: 160, unit: 'mmol/L' },
  Hb: { mu: 13.5, sd: 1.6, min: 4, max: 20, unit: 'g/dL' },
  Glu: { mu: 6.1, sd: 1.8, min: 1.5, max: 35, unit: 'mmol/L' },
  Cr: { mu: 88, sd: 25, min: 20, max: 900, unit: 'µmol/L' },
};

const FEED = [
  { id: 'LAB-88012', src: 'Ward 4 analyzer', pH: 7.38, K: 4.1, Na: 138, Hb: 12.9, Glu: 5.8, Cr: 84 },
  { id: 'LAB-88013', src: 'ED triage', pH: 7.41, K: 3.9, Na: 141, Hb: 14.2, Glu: 7.4, Cr: 96 },
  { id: 'LAB-88014', src: 'ICU bed 2', pH: 7.9, K: 12.4, Na: 137, Hb: 13.1, Glu: 6.2, Cr: 88 }, // corrupted
  { id: 'LAB-88015', src: 'Ward 4 analyzer', pH: 7.4, K: 4.2, Na: 139, Hb: 13.5, Glu: 6.1, Cr: 88 }, // stuck repeat
  { id: 'LAB-88016', src: 'Ward 4 analyzer', pH: 7.4, K: 4.2, Na: 139, Hb: 13.5, Glu: 6.1, Cr: 88.1 }, // stuck repeat
  { id: 'LAB-88017', src: 'Renal clinic', pH: 7.32, K: 5.9, Na: 133, Hb: 9.8, Glu: 5.4, Cr: 410 }, // OOD but plausible
  { id: 'LAB-88018', src: 'Mobile phlebotomy', pH: 7.44, K: 4.0, Na: 140, Hb: 13.8, Glu: 4.9, Cr: 71 },
  { id: 'LAB-88019', src: 'ICU bed 5', pH: 7.25, K: 6.1, Na: 148, Hb: 16.9, Glu: 14.8, Cr: 205 }, // sick but plausible
];

function audit(rec) {
  const keys = Object.keys(REF);
  const zs = keys.map((k) => (rec[k] - REF[k].mu) / REF[k].sd);
  const D = Math.sqrt(zs.reduce((a, z) => a + z * z, 0) / keys.length);
  const impossible = keys.filter((k) => rec[k] < REF[k].min || rec[k] > REF[k].max);
  const worst = impossible.map((k) => `${k}=${rec[k]} (survivable ${REF[k].min}–${REF[k].max})`);
  return { D, impossible, worst, zs };
}

function classify(rec, a, prev) {
  if (a.impossible.length) return { cls: 'corrupted', level: 'crit', why: a.worst.join('; ') };
  if (prev) {
    const same = Object.keys(REF).every((k) => Math.abs(rec[k] - prev[k]) < REF[k].sd * 0.05);
    if (same) return { cls: 'noise', level: 'warn', why: 'near-identical repeat of previous draw (stuck line / copy artifact)' };
  }
  if (a.D > 2.5) return { cls: 'ood', level: 'warn', why: `Mahalanobis D=${a.D.toFixed(2)} — rare but physiologically plausible phenotype` };
  return { cls: 'clean', level: 'ok', why: `within training distribution (D=${a.D.toFixed(2)})` };
}

export default function AdversarialOODGuard() {
  const { isDoctor } = useRole();
  const [quarantine, setQuarantine] = useState(() => new Set(['LAB-88014']));
  const [strict, setStrict] = useState(2.5);

  const audited = useMemo(() => {
    // Pure fold: the "previous non-noise draw" travels in the accumulator so
    // nothing is reassigned (react immutability rule).
    const step = (acc, rec) => {
      const a = audit(rec);
      let v = classify(rec, a, acc.prev);
      if (v.cls === 'clean' && a.D > strict) {
        v = { cls: 'ood', level: 'warn', why: `D=${a.D.toFixed(2)} exceeds strict threshold ${strict}` };
      }
      return {
        list: [...acc.list, { rec, ...a, ...v }],
        prev: v.cls === 'noise' ? acc.prev : rec,
      };
    };
    return FEED.reduce(step, { list: [], prev: null }).list;
  }, [strict]);

  const counts = audited.reduce(
    (acc, r) => ({ ...acc, [r.cls]: (acc[r.cls] ?? 0) + 1 }),
    { clean: 0, ood: 0, noise: 0, corrupted: 0 },
  );
  const blocked = audited.filter((r) => quarantine.has(r.rec.id) || r.cls === 'corrupted');

  const toggle = (id) =>
    setQuarantine((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const exportReview = (format) => {
    const envelope = createClinicalModuleReview({
      systemId: 'adversarial-ood-guard',
      reportType: 'input-integrity-audit-review',
      sourceReferences: audited.map((item) => `demo-feed:${item.rec.id}`),
      findings: audited.map((item) => ({
        type: item.cls,
        recordId: item.rec.id,
        distance: item.D,
        evidence: item.why,
        quarantined: quarantine.has(item.rec.id) || item.cls === 'corrupted',
      })),
      warnings: ['This demo feed uses fixed reference parameters and does not represent a trained production OOD detector.'],
      limitations: ['No real drift calibration or external validation was performed.', 'Quarantine requires human review and source re-verification.'],
      uncertainty: { strictThreshold: strict, calibrated: false },
      metrics: counts,
    });
    if (envelope.valid) exportClinicalModuleReview(envelope.report, format);
  };

  return (
    <PageShell
      kicker="Model security"
      title="Adversarial / OOD Guard — corrupted-input firewall"
      doctorLead={`Diagonal Mahalanobis screen D = sqrt(Σzᵢ²/n) over ${Object.keys(REF).length} analytes + hard plausibility bounds. Feed of ${FEED.length}: ${counts.clean} clean, ${counts.ood} OOD, ${counts.noise} noise, ${counts.corrupted} corrupted. ${blocked.length} record(s) quarantined ⇒ never reach downstream models.`}
      patientLead="A safety gate checks every lab result for impossible numbers, copy-paste repeats, or unusual patterns before any AI is allowed to read them — like a spell-checker for medical data."
      guidance="This runs automatically behind the scenes. Quarantined results are re-tested in the lab rather than guessed."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs text-slate-300">
            Strict threshold D &gt;
            <input type="range" min={1.5} max={4} step={0.25} value={strict} onChange={(e) => setStrict(Number(e.target.value))} className="w-28 accent-amber-400" />
            <span className="text-amber-300">{strict.toFixed(2)}</span>
          </label>
          <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300" onClick={() => exportReview('json')}>Export JSON</button>
          <button type="button" className="rounded-full border border-slate-600 px-3 py-1 text-xs text-slate-300" onClick={() => exportReview('md')}>Export Markdown</button>
        </div>
      }
    >
      <Grid cols={4}>
        <StatCard label="Clean records" value={counts.clean} tone="ok" patientNote="Results that look normal and safe to use." />
        <StatCard label="Out-of-distribution" value={counts.ood} tone="warn" ci="plausible but rare phenotype" patientNote="Unusual results that get a human double-check." />
        <StatCard label="Noise / stuck line" value={counts.noise} tone="warn" ci="near-identical consecutive draws" patientNote="Suspicious copy-paste repeats, flagged for re-draw." />
        <StatCard label="Corrupted (impossible)" value={counts.corrupted} tone="crit" ci="outside survivable physiologic bounds" patientNote="Numbers that cannot be real — blocked automatically." />
      </Grid>

      <SectionCard title="Incoming feed audit" subtitle="Fixed demonstration feed. Toggle quarantine per record; corrupted records are auto-blocked and require source re-verification.">
        <DataTable
          columns={[
            {
              key: 'id',
              label: 'Record',
            },
            { key: 'src', label: 'Source' },
            { key: 'D', label: 'D score', align: 'right' },
            { key: 'verdict', label: 'Verdict' },
            { key: 'why', label: isDoctor ? 'Evidence' : 'What we noticed' },
            { key: 'action', label: 'Action' },
          ]}
          rows={audited.map((r) => ({
            key: r.rec.id,
            id: r.rec.id,
            src: r.rec.src,
            D: r.D.toFixed(2),
            verdict: <StatusBadge level={r.level} doctor={r.cls.toUpperCase()} patient={r.cls === 'clean' ? 'Green — ok' : r.cls === 'corrupted' ? 'Red — blocked' : 'Yellow — checking'} />,
            why: <span className="text-[11px]">{r.why}</span>,
            action:
              r.cls === 'corrupted' ? (
                <span className="text-[11px] text-rose-300">auto-blocked</span>
              ) : (
                <button
                  type="button"
                  onClick={() => toggle(r.rec.id)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] ${
                    quarantine.has(r.rec.id)
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                      : 'border-slate-600 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {quarantine.has(r.rec.id) ? 'quarantined' : 'quarantine'}
                </button>
              ),
          }))}
        />
        <Bar label="Feed integrity (clean / total)" value={counts.clean / FEED.length} tone={counts.clean / FEED.length > 0.7 ? 'ok' : 'warn'} />
        <p className="text-[11px] leading-relaxed text-slate-500">
          Reference means/SDs are synthetic population priors for this demo feed. In production the guard would be
          fitted on the laboratory's own verified result distribution and re-calibrated per analyzer lot.
        </p>
      </SectionCard>
    </PageShell>
  );
}
