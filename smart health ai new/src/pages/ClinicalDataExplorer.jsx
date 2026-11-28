/**
 * Clinical Data Explorer — the 2,000,000-record cleaned synthetic cohort.
 *
 * Everything on this page comes from src/lib/cohortExplorer.js: a seeded PRNG
 * generates each record on demand, and the cleaning pipeline flags missing
 * values, isolates outliers, standardises formats, quarantines impossible
 * values and resolves duplicate MRNs. Sample counts are exact; the 2M figures
 * are extrapolations and are labelled as such everywhere they appear.
 */
import { useMemo, useState } from 'react';
import { Panel, StatCard, Badge, ProtoTag, Meter } from '../components/ui/index.js';
import {
  COHORT_SIZE,
  SAMPLE_SIZES,
  DEFAULT_SAMPLE_SIZE,
  CLEANING_POLICY,
  FIELDS,
  SITES,
  DATE_FORMATS,
  runCleaningPipeline,
} from '../lib/cohortExplorer.js';
import { logEvent } from '../lib/audit.js';

const nf = new Intl.NumberFormat('en-US');

const FLAG_LABELS = {
  clean: 'No flag — record passed every stage untouched',
  missing_values: 'Missing values flagged (retained, never imputed)',
  outlier_isolated: 'Outlier isolated (retained, excluded from reference stats)',
  format_standardised: 'Format / unit standardised to canonical form',
  invalid_value: 'Impossible value — quarantined out of the analytic set',
  duplicate_mrn: 'Duplicate synthetic MRN — earliest kept, later flagged',
};

const FLAG_ORDER = [
  'clean',
  'missing_values',
  'outlier_isolated',
  'format_standardised',
  'invalid_value',
  'duplicate_mrn',
];

function fmtTone(flag) {
  if (flag === 'clean') return 'good';
  if (flag === 'invalid_value') return 'bad';
  if (flag === 'duplicate_mrn' || flag === 'outlier_isolated') return 'warn';
  return 'info';
}

export default function ClinicalDataExplorer() {
  const [size, setSize] = useState(DEFAULT_SAMPLE_SIZE);
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(25);

  const run = useMemo(() => runCleaningPipeline({ size }), [size]);
  const scale = COHORT_SIZE / run.sampleSize;

  const rows = useMemo(() => {
    if (filter === 'all') return run.sample;
    if (filter === 'quarantined') return run.sample.filter((r) => r.quarantined);
    if (filter === 'clean') return run.sample.filter((r) => r.flags.length === 0);
    return run.sample.filter((r) => r.flags.includes(filter));
  }, [run, filter]);

  const visible = rows.slice(0, limit);

  const missingRows = useMemo(
    () =>
      Object.entries(run.exact.missingByField)
        .map(([field, count]) => ({ field, count, pct: (count / run.sampleSize) * 100 }))
        .sort((a, b) => b.count - a.count),
    [run],
  );

  const outlierRows = useMemo(
    () =>
      Object.entries(run.exact.outlierByField)
        .map(([field, count]) => ({ field, count, pct: (count / run.sampleSize) * 100 }))
        .filter((r) => r.count > 0)
        .sort((a, b) => b.count - a.count),
    [run],
  );

  return (
    <div className="celine-module">
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <h2 className="page-title">Clinical Data Explorer</h2>
          <p className="page-subtitle">
            {nf.format(COHORT_SIZE)}-record cleaned synthetic cohort · deterministic seed {run.seed} ·
            {' '}measured on a {nf.format(run.sampleSize)}-record materialised sample.
          </p>
        </div>
        <ProtoTag compact />
      </div>

      <div className="celine-alert" style={{ marginTop: 12 }}>
        <strong>Read this before quoting any number on the page.</strong> The cohort is declared at{' '}
        {nf.format(COHORT_SIZE)} records and every record is reproducible from its index, but the
        cleaning statistics below are an exact census of a {nf.format(run.sampleSize)}-record sample
        scaled by ×{scale.toFixed(scale < 10 ? 2 : 0)} to the full cohort. Scaled figures are marked
        “extrapolated”. Nothing here is real patient data, and no record is stored — the generator
        is the dataset.
      </div>

      <div className="stat-grid" style={{ margin: '16px 0' }}>
        <StatCard label="Declared cohort" value={nf.format(COHORT_SIZE)} unit="records" tone="info" note="Generated on demand, never materialised in full" />
        <StatCard label="Analytic set" value={nf.format(run.extrapolated.analytic)} unit="records" tone="good" note={`Extrapolated · ${run.rates.analyticPct}% of sample (${nf.format(run.exact.analytic)} exact)`} />
        <StatCard label="Quarantined" value={nf.format(run.extrapolated.quarantined)} unit="records" tone="bad" note={`Extrapolated · ${run.rates.quarantinedPct}% impossible values`} />
        <StatCard label="Duplicates" value={nf.format(run.extrapolated.duplicates)} unit="records" tone="warn" note={`Extrapolated · ${run.rates.duplicatePct}% repeated MRNs`} />
      </div>

      <Panel
        title="Cleaning flags"
        subtitle="Exact sample counts with the extrapolation to the full cohort beside them"
        aside={
          <div className="chip-row">
            {SAMPLE_SIZES.map((s) => (
              <button
                key={s}
                type="button"
                className={`chip${size === s ? ' chip-on' : ''}`}
                onClick={() => { setSize(s); setFilter('all'); }}
              >
                {nf.format(s)}
              </button>
            ))}
          </div>
        }
      >
        <table className="data-table">
          <thead>
            <tr>
              <th>Flag</th>
              <th className="num">Sample count</th>
              <th className="num">% of sample</th>
              <th className="num">Extrapolated to 2M</th>
            </tr>
          </thead>
          <tbody>
            {FLAG_ORDER.map((flag) => {
              const count = run.exact.flagCounts[flag] ?? 0;
              const pct = (count / run.sampleSize) * 100;
              return (
                <tr key={flag}>
                  <td>
                    <Badge tone={fmtTone(flag)}>{flag}</Badge>
                    <span style={{ marginLeft: 8, opacity: 0.8 }}>{FLAG_LABELS[flag]}</span>
                  </td>
                  <td className="num">{nf.format(count)}</td>
                  <td className="num">{pct.toFixed(2)}%</td>
                  <td className="num">{nf.format(Math.round(count * scale))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div style={{ marginTop: 12 }}>
          <Meter
            value={run.rates.analyticPct}
            tone="good"
            label="Share of the sample that survived cleaning into the analytic set"
            suffix="%"
            hint={`Quarantine rate ${run.rates.quarantinedPct}% · untouched-clean rate ${run.rates.cleanPct}%`}
          />
        </div>
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn"
            onClick={() => logEvent('EXPERIMENT_EXECUTED', `Clinical Data Explorer cleaning run: ${nf.format(run.sampleSize)}-record sample, analytic ${nf.format(run.exact.analytic)}, quarantined ${nf.format(run.exact.quarantined)}, duplicates ${nf.format(run.exact.duplicates)}.`, { cohortSize: COHORT_SIZE, sampleSize: run.sampleSize })}
          >
            Log this cleaning run to the audit trail
          </button>
        </div>
      </Panel>

      <div className="celine-grid-2" style={{ margin: '16px 0' }}>
        <Panel title="Cleaning policy" subtitle="What each stage is allowed to do to a record">
          <table className="data-table">
            <thead>
              <tr><th>Stage</th><th>Rule</th><th>Action</th></tr>
            </thead>
            <tbody>
              {CLEANING_POLICY.map((p) => (
                <tr key={p.stage}>
                  <td>{p.stage}</td>
                  <td>{p.rule}</td>
                  <td>{p.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="fact-note" style={{ marginTop: 10 }}>
            The two rules that matter most are the ones that refuse to destroy information: missing
            values are flagged rather than imputed, and outliers are isolated rather than deleted. In
            hepatology the extreme tail is precisely the population of interest, so trimming it would
            bias every downstream score.
          </p>
        </Panel>

        <Panel title="Format standardisation" subtitle="Raw conventions collapsed to canonical form">
          <table className="data-table">
            <thead>
              <tr><th>Raw date convention</th><th className="num">Records</th><th className="num">%</th></tr>
            </thead>
            <tbody>
              {DATE_FORMATS.map((f) => {
                const count = run.exact.dateFormatCounts[f.id] ?? 0;
                return (
                  <tr key={f.id}>
                    <td>{f.label}</td>
                    <td className="num">{nf.format(count)}</td>
                    <td className="num">{((count / run.sampleSize) * 100).toFixed(1)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <table className="data-table" style={{ marginTop: 12 }}>
            <thead>
              <tr><th>Field rewritten</th><th className="num">Times</th></tr>
            </thead>
            <tbody>
              {Object.entries(run.exact.standardisedCounts).map(([k, v]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td className="num">{nf.format(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <table className="data-table" style={{ marginTop: 12 }}>
            <thead>
              <tr><th>Contributing site</th><th className="num">Records</th></tr>
            </thead>
            <tbody>
              {SITES.map((s) => (
                <tr key={s.id}>
                  <td>{s.label}</td>
                  <td className="num">{nf.format(run.exact.siteCounts[s.id] ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>

      <div className="celine-grid-2" style={{ marginBottom: 16 }}>
        <Panel title="Missing values by field" subtitle="Flagged and retained — no imputation anywhere in the pipeline">
          <table className="data-table">
            <thead>
              <tr><th>Field</th><th className="num">Missing</th><th className="num">%</th><th className="num">Extrapolated</th></tr>
            </thead>
            <tbody>
              {missingRows.map((r) => (
                <tr key={r.field}>
                  <td>{r.field}</td>
                  <td className="num">{nf.format(r.count)}</td>
                  <td className="num">{r.pct.toFixed(2)}%</td>
                  <td className="num">{nf.format(Math.round(r.count * scale))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel title="Isolated outliers by field" subtitle="Outside the reference interval, inside physiological bounds">
          <table className="data-table">
            <thead>
              <tr><th>Field</th><th>Reference</th><th className="num">Isolated</th><th className="num">%</th></tr>
            </thead>
            <tbody>
              {outlierRows.length === 0 && (
                <tr><td colSpan={4}>No outliers isolated in this sample.</td></tr>
              )}
              {outlierRows.map((r) => {
                const def = FIELDS.find((f) => f.key === r.field);
                return (
                  <tr key={r.field}>
                    <td>{def ? def.label : r.field}</td>
                    <td>{def ? `${def.ref[0]}–${def.ref[1]} ${def.unit}` : '—'}</td>
                    <td className="num">{nf.format(r.count)}</td>
                    <td className="num">{r.pct.toFixed(2)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="fact-note" style={{ marginTop: 10 }}>
            Quarantine reasons in this sample:{' '}
            {Object.keys(run.dropReasons).length === 0
              ? 'none'
              : Object.entries(run.dropReasons).map(([k, v]) => `${k} (${nf.format(v)})`).join(', ')}
            .
          </p>
        </Panel>
      </div>

      <Panel
        title="Record browser"
        subtitle={`First ${nf.format(run.sample.length)} cleaned records of the materialised sample`}
        aside={
          <div className="chip-row">
            <button type="button" className={`chip${filter === 'all' ? ' chip-on' : ''}`} onClick={() => setFilter('all')}>All</button>
            <button type="button" className={`chip${filter === 'quarantined' ? ' chip-on' : ''}`} onClick={() => setFilter('quarantined')}>Quarantined</button>
            {FLAG_ORDER.map((flag) => (
              <button key={flag} type="button" className={`chip${filter === flag ? ' chip-on' : ''}`} onClick={() => setFilter(flag)}>
                {flag}
              </button>
            ))}
          </div>
        }
      >
        <p className="page-subtitle" style={{ marginTop: 0 }}>
          {nf.format(rows.length)} matching record{rows.length === 1 ? '' : 's'} · showing {nf.format(visible.length)}
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>MRN</th>
                <th>Site</th>
                <th>Recorded</th>
                <th>Sex</th>
                <th className="num">Age</th>
                <th className="num">AST</th>
                <th className="num">ALT</th>
                <th className="num">Plt</th>
                <th className="num">Alb</th>
                <th className="num">FIB-4</th>
                <th className="num">APRI</th>
                <th>Flags</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr><td colSpan={12}>No record in the materialised window carries this flag.</td></tr>
              )}
              {visible.map((r) => (
                <tr key={r.rowId}>
                  <td>{r.mrn}</td>
                  <td>{r.site}</td>
                  <td>{r.recordedOn ?? '—'}</td>
                  <td>{r.sex ?? '—'}</td>
                  <td className="num">{r.age ?? '—'}</td>
                  <td className="num">{r.ast ?? '—'}</td>
                  <td className="num">{r.alt ?? '—'}</td>
                  <td className="num">{r.platelets ?? '—'}</td>
                  <td className="num">{r.albumin ?? '—'}</td>
                  <td className="num">{r.fib4 ?? '—'}</td>
                  <td className="num">{r.apri ?? '—'}</td>
                  <td>
                    {r.quarantined
                      ? <Badge tone="bad">quarantined</Badge>
                      : (r.flags.length === 0
                        ? <Badge tone="good">clean</Badge>
                        : r.flags.map((f) => <Badge key={f} tone={fmtTone(f)}>{f}</Badge>))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > limit && (
          <div style={{ marginTop: 10 }}>
            <button type="button" className="btn" onClick={() => setLimit((l) => l + 50)}>Show 50 more</button>
          </div>
        )}
      </Panel>

      <div className="celine-grid-2" style={{ margin: '16px 0' }}>
        <Panel title="Derived FIB-4 distribution" subtitle="Computed per record from age, AST, ALT and platelets — only where all four survived cleaning">
          <table className="data-table">
            <thead>
              <tr><th>FIB-4 band</th><th className="num">Sample</th><th className="num">%</th><th className="num">Extrapolated</th></tr>
            </thead>
            <tbody>
              {[
                ['low', 'Low risk of advanced fibrosis', 'good'],
                ['indeterminate', 'Indeterminate', 'warn'],
                ['high', 'High risk (F3–F4)', 'bad'],
                ['insufficient', 'Not computable — missing inputs', 'neutral'],
              ].map(([key, label, tone]) => {
                const count = run.exact.fib4Bands[key] ?? 0;
                return (
                  <tr key={key}>
                    <td><Badge tone={tone}>{label}</Badge></td>
                    <td className="num">{nf.format(count)}</td>
                    <td className="num">{((count / run.sampleSize) * 100).toFixed(2)}%</td>
                    <td className="num">{nf.format(Math.round(count * scale))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Panel>

        <Panel title="Field dictionary" subtitle="Canonical units and the two bound sets the pipeline enforces">
          <table className="data-table">
            <thead>
              <tr><th>Field</th><th>Unit</th><th className="num">Reference</th><th className="num">Hard bounds</th></tr>
            </thead>
            <tbody>
              {FIELDS.map((f) => (
                <tr key={f.key}>
                  <td>{f.label}</td>
                  <td>{f.unit}</td>
                  <td className="num">{f.ref[0]}–{f.ref[1]}</td>
                  <td className="num">{f.hard[0]}–{f.hard[1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="fact-note" style={{ marginTop: 10 }}>
            Reference interval = outlier isolation trigger. Hard bounds = quarantine trigger. A value
            between them is kept and flagged; a value outside the hard bounds cannot be rescued by
            any transformation and leaves the analytic set with a recorded reason.
          </p>
        </Panel>
      </div>
    </div>
  );
}
