/**
 * Genomic Compatibility & Carrier Guidance — /genomic-matchmaker
 *
 * Deterministic carrier-risk and reproductive-risk arithmetic from
 * src/lib/reproductiveGenetics.js. Every figure shown is a published
 * population prior, a Mendelian transmission probability, or a Bayes update
 * with a stated panel detection rate — and the working is printed next to the
 * answer so nothing has to be taken on trust.
 */
import { useMemo, useState } from 'react';
import { Panel, StatCard, Badge, ProtoTag } from '../components/ui/index.js';
import {
  CONDITIONS,
  INHERITANCE,
  REPRODUCTIVE_OPTIONS,
  assessCouple,
  evaluatePartner,
} from '../lib/reproductiveGenetics.js';
import { logEvent } from '../lib/audit.js';

const FAMILY_STATUSES = [
  { id: 'none', label: 'No relevant family history' },
  { id: 'affected-sib', label: 'Affected sibling' },
  { id: 'affected-child', label: 'Affected child' },
  { id: 'affected-parent', label: 'Affected parent (dominant conditions)' },
  { id: 'affected-son', label: 'Affected son (X-linked)' },
  { id: 'affected-brother', label: 'Affected brother (X-linked)' },
];

const TEST_STATUSES = [
  { id: 'untested', label: 'Untested' },
  { id: 'negative', label: 'Panel negative' },
  { id: 'positive', label: 'Panel positive' },
];

const DEFAULT_CONDITIONS = ['cf', 'sma', 'sickle'];

function inhTone(inh) {
  if (inh === 'ar') return 'info';
  if (inh === 'ad') return 'warn';
  return 'proto';
}

function riskTone(p) {
  if (p == null) return 'neutral';
  if (p >= 0.25) return 'bad';
  if (p >= 0.01) return 'warn';
  return 'good';
}

export default function GeneticsPage() {
  const [selected, setSelected] = useState(DEFAULT_CONDITIONS);
  const [partnerA, setPartnerA] = useState({ familyStatus: 'none', tested: 'untested' });
  const [partnerB, setPartnerB] = useState({ familyStatus: 'none', tested: 'untested' });
  const [ancestry, setAncestry] = useState({});

  const ancestryFor = (conditionId, who) => ancestry[`${who}:${conditionId}`] ?? null;
  const setAncestryFor = (conditionId, who, value) => {
    setAncestry((m) => ({ ...m, [`${who}:${conditionId}`]: value }));
  };

  const toggleCondition = (id) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const assessment = useMemo(() => assessCouple({
    conditionIds: selected,
    partnerA: { ...partnerA, ancestryResolver: (c) => ancestry[`a:${c.id}`] ?? null },
    partnerB: { ...partnerB, ancestryResolver: (c) => ancestry[`b:${c.id}`] ?? null },
  }), [selected, partnerA, partnerB, ancestry]);

  const rows = assessment.rows;

  const highest = rows
    .filter((r) => r.couple.affectedPerPregnancy != null)
    .reduce((acc, r) => (acc == null || r.couple.affectedPerPregnancy > acc.couple.affectedPerPregnancy ? r : acc), null);

  return (
    <div className="celine-module">
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <h2 className="page-title">Genomic Compatibility &amp; Carrier Guidance</h2>
          <p className="page-subtitle">
            Carrier priors, panel residual risk and per-pregnancy transmission probabilities for two
            partners across {CONDITIONS.length} conditions — with the arithmetic shown.
          </p>
        </div>
        <ProtoTag compact />
      </div>

      <div className="celine-alert" style={{ marginTop: 12 }}>
        <strong>This is a calculator, not genetic counselling.</strong> Carrier frequencies vary by
        ancestry, region and study; panel detection rates vary by laboratory and by which mutations
        the panel actually covers. A negative result reduces risk and never removes it. Any real
        reproductive decision needs a certified genetic counsellor, the actual laboratory report
        including its detection rate, and a three-generation pedigree — none of which this page has.
      </div>

      <div className="stat-grid" style={{ margin: '16px 0' }}>
        <StatCard
          label="Conditions in scope"
          value={selected.length}
          unit={`of ${CONDITIONS.length}`}
          tone="info"
          note="Toggle conditions below"
        />
        <StatCard
          label="Highest per-pregnancy risk"
          value={highest ? `${highest.couple.affectedPct}%` : '—'}
          unit={highest ? '' : ''}
          tone={riskTone(highest ? highest.couple.affectedPerPregnancy : null)}
          note={highest ? `${highest.condition.name} · ${highest.couple.inheritance}` : 'No computable risk in scope'}
        />
        <StatCard
          label="Partner A residual risk"
          value={highest ? `1 in ${oneInOf(highest.partnerA.posterior)}` : '—'}
          tone="neutral"
          note={highest ? highest.partnerA.result : 'Select a condition'}
        />
        <StatCard
          label="Partner B residual risk"
          value={highest ? `1 in ${oneInOf(highest.partnerB.posterior)}` : '—'}
          tone="neutral"
          note={highest ? highest.partnerB.result : 'Select a condition'}
        />
      </div>

      <Panel title="Conditions in scope" subtitle="Carrier frequency is population-specific, so ancestry is chosen per partner per condition">
        <div className="chip-row">
          {CONDITIONS.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`chip${selected.includes(c.id) ? ' chip-on' : ''}`}
              onClick={() => toggleCondition(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </Panel>

      <div className="celine-grid-2" style={{ margin: '16px 0' }}>
        {[
          { who: 'a', label: 'Partner A', state: partnerA, setState: setPartnerA },
          { who: 'b', label: 'Partner B', state: partnerB, setState: setPartnerB },
        ].map((p) => (
          <Panel key={p.who} title={p.label} subtitle="Family history and panel status applied to every condition in scope">
            <label style={{ display: 'block', marginBottom: 10 }}>
              <span style={{ display: 'block', fontSize: '0.82rem', opacity: 0.85 }}>Family history</span>
              <select
                className="chip"
                value={p.state.familyStatus}
                onChange={(e) => p.setState((s) => ({ ...s, familyStatus: e.target.value }))}
              >
                {FAMILY_STATUSES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
            <label style={{ display: 'block', marginBottom: 10 }}>
              <span style={{ display: 'block', fontSize: '0.82rem', opacity: 0.85 }}>Carrier panel status</span>
              <select
                className="chip"
                value={p.state.tested}
                onChange={(e) => p.setState((s) => ({ ...s, tested: e.target.value }))}
              >
                {TEST_STATUSES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </label>
            <p className="fact-note">
              For X-linked conditions, transmission to sons depends on the transmitting parent's X.
              This calculator treats Partner A as the person who can transmit an X to a son; swap the
              two partners' inputs if that is not the configuration you mean.
            </p>
          </Panel>
        ))}
      </div>

      {rows.length === 0 && (
        <div className="celine-alert" role="status">No condition selected — choose at least one above.</div>
      )}

      {rows.map((r) => (
        <Panel
          key={r.condition.id}
          title={`${r.condition.name} — ${r.condition.gene}`}
          subtitle={INHERITANCE[r.condition.inheritance]}
          aside={<Badge tone={inhTone(r.condition.inheritance)}>{r.condition.inheritance.toUpperCase()}</Badge>}
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Partner</th>
                <th>Ancestry / population prior</th>
                <th className="num">Prior</th>
                <th className="num">Panel detection</th>
                <th className="num">Posterior</th>
              </tr>
            </thead>
            <tbody>
              {['A', 'B'].map((letter) => {
                const who = letter.toLowerCase();
                const p = who === 'a' ? r.partnerA : r.partnerB;
                return (
                  <tr key={letter}>
                    <td>Partner {letter}</td>
                    <td>
                      <select
                        className="chip"
                        value={ancestryFor(r.condition.id, who) ?? r.condition.populations[0].id}
                        onChange={(e) => setAncestryFor(r.condition.id, who, e.target.value)}
                      >
                        {r.condition.populations.map((pop) => (
                          <option key={pop.id} value={pop.id}>{pop.label} — 1 in {pop.carrierOneIn}</option>
                        ))}
                      </select>
                    </td>
                    <td className="num">{pctOf(p.prior)}%</td>
                    <td className="num">{Math.round(p.detection * 100)}%</td>
                    <td className="num">{pctOf(p.posterior)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="info-grid" style={{ marginTop: 12 }}>
            <div className="info-card">
              <strong>Partner A</strong>
              <p className="fact-note" style={{ marginTop: 4 }}>{r.partnerA.priorBasis}</p>
              <p className="fact-note">{r.partnerA.arithmetic}</p>
              <p style={{ marginTop: 6 }}>{r.partnerA.result}</p>
            </div>
            <div className="info-card">
              <strong>Partner B</strong>
              <p className="fact-note" style={{ marginTop: 4 }}>{r.partnerB.priorBasis}</p>
              <p className="fact-note">{r.partnerB.arithmetic}</p>
              <p style={{ marginTop: 6 }}>{r.partnerB.result}</p>
            </div>
          </div>

          <div className={`celine-alert ${r.couple.affectedPerPregnancy >= 0.0625 ? 'celine-alert-bad' : r.couple.affectedPerPregnancy >= 0.01 ? '' : 'celine-alert-good'}`} style={{ marginTop: 12 }}>
            <strong>Risk per pregnancy:</strong>{' '}
            {r.couple.affectedPct == null
              ? 'not computed for this inheritance pattern'
              : `${r.couple.affectedPct}% (about 1 in ${r.couple.affectedOneIn})`}
            {r.couple.carrierOffspringPct != null && ` · carrier offspring ${r.couple.carrierOffspringPct}%`}
            {r.couple.unaffectedNonCarrierPct != null && ` · unaffected non-carrier ${r.couple.unaffectedNonCarrierPct}%`}
            <div className="fact-note" style={{ marginTop: 6 }}>{r.couple.arithmetic}</div>
            <div className="fact-note">{r.couple.note}</div>
          </div>

          <p className="fact-note" style={{ marginTop: 10 }}>
            <strong>Clinical picture if affected:</strong> {r.condition.severity}
          </p>
          <p className="fact-note">
            <strong>Why the detection rate is {Math.round(r.condition.panelDetection * 100)}%:</strong>{' '}
            {r.condition.detectionNote}
          </p>
        </Panel>
      ))}

      {selected.length > 1 && (
        <Panel title="Joint risk across the selected autosomal-recessive conditions" subtitle="Assumes independence — check the note before using it">
          <p style={{ fontSize: '1.4rem', fontWeight: 600 }}>
            {assessment.jointAr.atLeastOneAffectedPct}%
          </p>
          <p className="fact-note">{assessment.jointAr.arithmetic}</p>
          <div className="celine-alert" style={{ marginTop: 10 }}>{assessment.jointAr.note}</div>
        </Panel>
      )}

      <Panel title="Reproductive options" subtitle="Presented without ranking; none of these is a recommendation">
        <table className="data-table">
          <thead>
            <tr><th>Option</th><th>What it involves</th><th>Real limitation</th></tr>
          </thead>
          <tbody>
            {REPRODUCTIVE_OPTIONS.map((o) => (
              <tr key={o.id}>
                <td>{o.label}</td>
                <td>{o.detail}</td>
                <td>{o.limitation}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn"
            onClick={() => logEvent('MODEL_EXECUTED', `Carrier assessment over ${selected.length} condition(s); highest per-pregnancy risk ${highest ? `${highest.couple.affectedPct}% (${highest.condition.name})` : 'not computed'}.`, { conditions: selected, partnerA, partnerB })}
          >
            Log this assessment to the audit trail
          </button>
        </div>
      </Panel>

      <Panel title="Condition catalogue" subtitle="Published population priors and panel limitations">
        <table className="data-table">
          <thead>
            <tr>
              <th>Condition</th>
              <th>Gene</th>
              <th>Inheritance</th>
              <th className="num">Panel detection</th>
              <th>Populations (carrier 1-in-N)</th>
            </tr>
          </thead>
          <tbody>
            {CONDITIONS.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{c.gene}</td>
                <td><Badge tone={inhTone(c.inheritance)}>{INHERITANCE[c.inheritance]}</Badge></td>
                <td className="num">{Math.round(c.panelDetection * 100)}%</td>
                <td>{c.populations.map((p) => `${p.label}: 1/${p.carrierOneIn}`).join(' · ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="fact-note" style={{ marginTop: 10 }}>
          Frequencies are order-of-magnitude published figures for counselling arithmetic, not
          laboratory reference values. Confirm against the panel your clinic actually runs.
        </p>
      </Panel>
    </div>
  );
}

function oneInOf(p) {
  if (p == null || p <= 0) return '—';
  return Math.round(1 / p).toLocaleString('en-US');
}

function pctOf(p) {
  if (p == null) return '—';
  return Number((p * 100).toFixed(3));
}
