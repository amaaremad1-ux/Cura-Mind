import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Panel, Badge, StatCard } from '../components/ui/index.js';
import { PLATFORM_CAPABILITY_MATRIX, CAPABILITY_STATUS, summarizeCapabilityMatrix } from '../lib/platformCapabilityMatrix.js';

const STATUS_META = {
  [CAPABILITY_STATUS.IMPLEMENTED_NATIVE]: { label: 'Implemented natively', tone: 'good', color: 'var(--good)' },
  [CAPABILITY_STATUS.VERIFIED_EXTERNAL]: { label: 'Verified external integration', tone: 'info', color: 'var(--info, #67e8f9)' },
  [CAPABILITY_STATUS.LOCAL_RESEARCH]: { label: 'Research-backed local', tone: 'info', color: 'var(--primary)' },
  [CAPABILITY_STATUS.SIMULATION_DEMO]: { label: 'Simulation / demo', tone: 'warn', color: 'var(--warn)' },
  [CAPABILITY_STATUS.NOT_IMPLEMENTED]: { label: 'Not implemented', tone: 'bad', color: 'var(--bad)' },
};

const STATUS_ORDER = [
  CAPABILITY_STATUS.IMPLEMENTED_NATIVE,
  CAPABILITY_STATUS.VERIFIED_EXTERNAL,
  CAPABILITY_STATUS.LOCAL_RESEARCH,
  CAPABILITY_STATUS.SIMULATION_DEMO,
  CAPABILITY_STATUS.NOT_IMPLEMENTED,
];

function statusMeta(status) {
  return STATUS_META[status] || { label: status || 'Unknown', tone: 'neutral', color: 'var(--ink-400)' };
}

function uniqueValues(rows, key) {
  return [...new Set(rows.map((row) => row[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function Matches({ label, value }) {
  return (
    <div className="info-card" style={{ minWidth: 0 }}>
      <p className="fact-note" style={{ margin: 0, textTransform: 'uppercase', letterSpacing: 0.4, fontSize: 10 }}>{label}</p>
      <p style={{ margin: '4px 0 0', fontSize: 13 }}>{value || 'Not recorded'}</p>
    </div>
  );
}

export default function GlobalMedicalPlatformsBenchmark() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [systemFilter, setSystemFilter] = useState('all');
  const [selectedPlatform, setSelectedPlatform] = useState(null);
  const [compareIds, setCompareIds] = useState([]);

  const rows = PLATFORM_CAPABILITY_MATRIX;
  const summary = useMemo(() => summarizeCapabilityMatrix(), []);
  const systems = useMemo(() => uniqueValues(rows, 'sharedSystem'), []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (systemFilter !== 'all' && row.sharedSystem !== systemFilter) return false;
      if (!needle) return true;
      return [
        row.platform,
        row.capability,
        row.existing,
        row.gap,
        row.sharedSystem,
        row.connectedModules,
        row.dependencies,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
  }, [rows, query, statusFilter, systemFilter]);

  const compared = useMemo(
    () => rows.filter((row) => compareIds.includes(row.platform)),
    [rows, compareIds],
  );

  const toggleCompare = (platform) => {
    setCompareIds((previous) => {
      if (previous.includes(platform)) return previous.filter((id) => id !== platform);
      if (previous.length >= 4) return previous;
      return [...previous, platform];
    });
  };

  const clearFilters = () => {
    setQuery('');
    setStatusFilter('all');
    setSystemFilter('all');
  };

  return (
    <>
      <Panel
        title="Global Medical Platforms Benchmark"
        subtitle="A capability-overlap inventory of 30 healthcare, biomedical, AI and research platforms. Status labels describe what CURA MIND actually implements, not what a vendor advertises."
      >
        <div className="notice-banner tone-border-info" role="note">
          This is a research comparison, not a claim of superiority. Vendor capabilities are taken from public product
          descriptions and have not been independently benchmarked against CURA MIND. A platform listed as
          <em> not implemented</em> means this repository has no verified implementation or approved credentials for it.
        </div>

        <div className="stat-grid" style={{ marginTop: 14 }}>
          <StatCard label="Platforms reviewed" value={summary.total} note="Reused from the existing 30-platform research inventory" />
          {STATUS_ORDER.map((status) => (
            <StatCard
              key={status}
              label={statusMeta(status).label}
              value={summary.counts[status] ?? 0}
              tone={statusMeta(status).tone}
              note={`${Math.round(((summary.counts[status] ?? 0) / summary.total) * 100)}% of the inventory`}
            />
          ))}
        </div>

        <div style={{ display: 'grid', gap: 16, marginTop: 18, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          {STATUS_ORDER.map((status) => {
            const count = summary.counts[status] ?? 0;
            const pct = summary.total ? Math.round((count / summary.total) * 100) : 0;
            return (
              <div key={status} className="info-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <strong style={{ fontSize: 12 }}>{statusMeta(status).label}</strong>
                  <span className="fact-note">{count}</span>
                </div>
                <div
                  aria-hidden="true"
                  style={{ height: 8, borderRadius: 4, background: 'var(--surface-3)', marginTop: 8, overflow: 'hidden' }}
                >
                  <div style={{ width: `${pct}%`, height: '100%', background: statusMeta(status).color }} />
                </div>
                <p className="fact-note" style={{ margin: '6px 0 0' }}>{pct}% coverage label</p>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel
        title="Search and filter"
        subtitle="Filter by implementation status, shared intelligence system, or any capability keyword."
        aside={<Badge tone="neutral">{filtered.length} shown</Badge>}
      >
        <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <label>
            <span className="form-label">Search</span>
            <input
              aria-label="Search platforms"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name, specialty, capability, module"
            />
          </label>
          <label>
            <span className="form-label">Implementation status</span>
            <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              {STATUS_ORDER.map((status) => (
                <option key={status} value={status}>{statusMeta(status).label} ({summary.counts[status] ?? 0})</option>
              ))}
            </select>
          </label>
          <label>
            <span className="form-label">Shared intelligence system</span>
            <select aria-label="Filter by system" value={systemFilter} onChange={(event) => setSystemFilter(event.target.value)}>
              <option value="all">All systems</option>
              {systems.map((system) => <option key={system} value={system}>{system}</option>)}
            </select>
          </label>
        </div>
        <div className="toolbar" style={{ marginTop: 12 }}>
          <button type="button" className="action-button secondary" onClick={clearFilters} disabled={!query && statusFilter === 'all' && systemFilter === 'all'}>
            Clear filters
          </button>
          <span className="fact-note">
            {compareIds.length ? `${compareIds.length} of 4 selected for comparison` : 'Select up to four platforms to compare side by side.'}
          </span>
        </div>
      </Panel>

      <Panel
        title="Platform inventory"
        subtitle="Select a card to open its detail, or tick Compare to build a side-by-side view."
        aside={<Badge tone={filtered.length ? 'info' : 'warn'}>{filtered.length ? 'Evidence-linked' : 'No match'}</Badge>}
      >
        {filtered.length === 0 ? (
          <div className="empty-state">
            <p>No platform matches these filters.</p>
            <button type="button" className="action-button" onClick={clearFilters}>Reset filters</button>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
            {filtered.map((row) => {
              const meta = statusMeta(row.status);
              const isCompared = compareIds.includes(row.platform);
              return (
                <article
                  key={row.platform}
                  className="info-card"
                  style={{ display: 'flex', flexDirection: 'column', gap: 8, borderLeft: `3px solid ${meta.color}` }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 15 }}>{row.platform}</h3>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                  </div>
                  <p style={{ margin: 0 }}>{row.capability}</p>
                  <p className="fact-note" style={{ margin: 0 }}><strong>Shared system:</strong> {row.sharedSystem}</p>
                  <p className="fact-note" style={{ margin: 0 }}><strong>CURA MIND equivalent:</strong> {row.existing}</p>
                  <p className="fact-note" style={{ margin: 0 }}><strong>Remaining gap:</strong> {row.gap}</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 6 }}>
                    <button type="button" className="action-button" onClick={() => setSelectedPlatform(row.platform)}>
                      Open detail
                    </button>
                    <button
                      type="button"
                      className={`action-button ${isCompared ? '' : 'secondary'}`}
                      aria-pressed={isCompared}
                      onClick={() => toggleCompare(row.platform)}
                    >
                      {isCompared ? '✓ Comparing' : 'Compare'}
                    </button>
                    {row.referenceUrl && (
                      <a className="action-button secondary" href={row.referenceUrl} target="_blank" rel="noreferrer">
                        Official source
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Panel>

      {compared.length > 0 && (
        <Panel
          title="Feature-by-feature comparison"
          subtitle="Only the selected platforms are compared. CURA MIND status is the repository's own implementation label."
          aside={<button type="button" className="action-button secondary" onClick={() => setCompareIds([])}>Clear comparison</button>}
        >
          <div className="mini-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Attribute</th>
                  {compared.map((row) => <th key={row.platform}>{row.platform}</th>)}
                </tr>
              </thead>
              <tbody>
                {[
                  ['Capability area', (row) => row.capability],
                  ['CURA MIND status', (row) => statusMeta(row.status).label],
                  ['Existing CURA MIND implementation', (row) => row.existing],
                  ['Shared intelligence system', (row) => row.sharedSystem],
                  ['Remaining gap', (row) => row.gap],
                  ['Connected modules', (row) => row.connectedModules],
                  ['Dependencies / data', (row) => row.dependencies],
                  ['Evidence basis', (row) => row.source],
                ].map(([label, get]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {compared.map((row) => <td key={row.platform}>{get(row) || 'Not recorded'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fact-note" style={{ marginTop: 10 }}>
            “Implemented natively” means the capability is exercised by local code and covered by tests. “Research-backed
            local” means a deterministic local method exists but has not been externally validated. “Simulation / demo”
            means the interface exists but its outputs are generated placeholders. “Not implemented” means no code path
            or approved credential exists. No vendor performance claim is reproduced here.
          </p>
        </Panel>
      )}

      {selectedPlatform && (() => {
        const row = rows.find((item) => item.platform === selectedPlatform);
        if (!row) return null;
        const meta = statusMeta(row.status);
        return (
          <Panel
            title={row.platform}
            subtitle={row.capability}
            aside={<button type="button" className="action-button secondary" onClick={() => setSelectedPlatform(null)}>Close detail</button>}
          >
            <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
              <Badge tone={meta.tone}>{meta.label}</Badge>
              <Badge tone="neutral">{row.sharedSystem}</Badge>
              {row.referenceUrl && (
                <a className="action-button secondary" href={row.referenceUrl} target="_blank" rel="noreferrer">Open official website</a>
              )}
            </div>
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              <Matches label="Existing CURA MIND implementation" value={row.existing} />
              <Matches label="Remaining gap" value={row.gap} />
              <Matches label="Connected modules" value={row.connectedModules} />
              <Matches label="Dependencies and data" value={row.dependencies} />
              <Matches label="Evidence basis" value={row.source} />
              <Matches label="Reference URL" value={row.referenceUrl} />
            </div>
            <div className="toolbar" style={{ marginTop: 14 }}>
              <button type="button" className="action-button" onClick={() => toggleCompare(row.platform)}>
                {compareIds.includes(row.platform) ? 'Remove from comparison' : 'Add to comparison'}
              </button>
              {row.connectedModules && row.connectedModules !== 'Not connected' && (
                <button type="button" className="action-button secondary" onClick={() => navigate(moduleRoute(row.connectedModules))}>
                  Open related module
                </button>
              )}
            </div>
            <p className="fact-note" style={{ marginTop: 12 }}>
              The official link is provided so the reader can verify the vendor's own description. This page does not
              reproduce proprietary benchmarks, and no CURA MIND advantage is asserted without a measured comparison.
            </p>
          </Panel>
        );
      })()}

      <Panel title="Comparison method and limitations" subtitle="How this inventory should and should not be used">
        <ul>
          <li>The 30-platform list is the existing repository research inventory; it was not replaced with a new arbitrary list.</li>
          <li>Status labels are attached to CURA MIND implementations, not to the external platforms' quality.</li>
          <li>External capabilities come from public product descriptions and official sites; they were not independently benchmarked.</li>
          <li>No performance, accuracy, market-share or clinical-outcome comparison is claimed.</li>
          <li>Platforms marked not implemented lack both an implementation and approved credentials in this repository.</li>
          <li>This page is research intelligence, not procurement or clinical advice.</li>
        </ul>
      </Panel>
    </>
  );
}

function moduleRoute(connectedModules) {
  const first = String(connectedModules).split(',')[0].trim().toLowerCase();
  const routes = {
    geneticexplorer: '/genetic-explorer',
    geneticprofile: '/genetic',
    unifieddashboard: '/unified-dashboard',
    patienttimeline: '/timeline',
    researchdatahub: '/research-hub',
    syntheticcohortengine: '/synthetic-cohort',
    researchexplorerpage: '/knowledge-search',
    omni: '/omni-ai',
    medicalrecords: '/records',
    clinicalnotessoap: '/notes',
    ambientvoicesoap: '/ambient-soap',
    federatedresearch: '/federated',
    patientdigitaltwin: '/digital-twin-sim',
    teleicualerthub: '/tele-icu',
    validationstudy: '/validation',
    researchmethodology: '/research-methodology',
  };
  return routes[first] || '/';
}
