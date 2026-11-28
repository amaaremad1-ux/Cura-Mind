import { useMemo, useState } from 'react';
import { useAppData } from '../context/AppDataContext.jsx';
import {
  assessCohortFeasibility,
  COHORT_CRITERION_OPERATORS,
  createCohortCriterion,
} from '../lib/cohortFeasibility.js';
import {
  createEvidenceClaim,
  createEvidenceSource,
  evaluateEvidenceClaim,
} from '../lib/evidenceLedger.js';
import {
  PLATFORM_CAPABILITY_MATRIX,
  CAPABILITY_STATUS,
} from '../lib/platformCapabilityMatrix.js';
import {
  createKnowledgeEdge,
  createKnowledgeNode,
  searchKnowledgeGraph,
} from '../lib/researchKnowledgeGraph.js';
import { createReportEnvelope, REPORT_STATUS } from '../lib/unifiedReportEnvelope.js';
import {
  downloadTextFile,
  printReport,
  reportFileName,
  reportToJson,
  reportToMarkdown,
} from '../lib/reportExport.js';
import { searchAuthoritativeSources } from '../lib/omni/omniEvidence.js';
import { searchLiterature } from '../lib/literatureIntelligence.js';
import { safeLiteratureQuery } from '../lib/omni/omniPrivacy.js';

const TABS = [
  ['research', 'Research question'],
  ['graph', 'Knowledge graph'],
  ['cohort', 'Cohort workbench'],
  ['platforms', 'Capability intelligence'],
  ['evidence', 'Evidence & reports'],
];

const ENTITY_TYPES = [
  'disease',
  'biomarker',
  'gene',
  'drug',
  'study',
  'clinical-finding',
  'dataset',
  'citation',
];

const STATUS_LABELS = {
  [CAPABILITY_STATUS.IMPLEMENTED_NATIVE]: 'Implemented natively',
  [CAPABILITY_STATUS.VERIFIED_EXTERNAL]: 'Verified external integration',
  [CAPABILITY_STATUS.LOCAL_RESEARCH]: 'Research-backed local implementation',
  [CAPABILITY_STATUS.SIMULATION_DEMO]: 'Simulation / demo',
  [CAPABILITY_STATUS.NOT_IMPLEMENTED]: 'Not implemented',
};

const STATUS_TONES = {
  [CAPABILITY_STATUS.IMPLEMENTED_NATIVE]: '#86efac',
  [CAPABILITY_STATUS.VERIFIED_EXTERNAL]: '#67e8f9',
  [CAPABILITY_STATUS.LOCAL_RESEARCH]: '#93c5fd',
  [CAPABILITY_STATUS.SIMULATION_DEMO]: '#fcd34d',
  [CAPABILITY_STATUS.NOT_IMPLEMENTED]: '#fca5a5',
};

function stableId(prefix, value) {
  const slug = String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 52);
  return `${prefix}-${slug || 'record'}`;
}

function displayDate(value) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

function Panel({ title, subtitle, children, actions }) {
  return (
    <section className="panel" style={{ marginBottom: 16 }}>
      <header className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h2 className="panel-title">{title}</h2>
          {subtitle && <p className="panel-subtitle">{subtitle}</p>}
        </div>
        {actions}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}

function ResearchQuestion({ workspace, save }) {
  const [query, setQuery] = useState('');
  const [queryType, setQueryType] = useState('disease');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [provider, setProvider] = useState('');
  const [sources, setSources] = useState([]);
  const [claimId, setClaimId] = useState(null);
  const [reports, setReports] = useState([]);

  const search = async (event) => {
    event.preventDefault();
    setError('');
    setSources([]);
    setClaimId(null);
    setReports([]);
    const screened = safeLiteratureQuery(query);
    if (!screened.ok) {
      setError(screened.reason);
      return;
    }

    setLoading(true);
    try {
      const live = await searchLiterature(screened.query, { limit: 8 });
      const fallback = searchAuthoritativeSources(screened.query, { limit: 6 });
      const citations =
        live.status === 'live'
          ? live.citations.map((citation) => ({
              ...citation,
              publisher: citation.source || 'Europe PMC',
              limitation: 'Bibliographic record only; study design and applicability require appraisal.',
            }))
          : fallback.sources.map((source) => ({
              id: source.id,
              title: source.title,
              publisher: source.publisher,
              url: source.url,
              date: source.date,
              quality: source.qualityLabel,
              qualityNote: source.qualityNote,
              lastVerified: source.lastVerified,
              limitation: source.limitation,
            }));

      const storedSources = citations.map((citation) => {
        const sourceId = stableId(
          'source',
          citation.doi || citation.pmid || citation.id || citation.url || citation.title,
        );
        const created = createEvidenceSource({
          sourceId,
          sourceType: live.status === 'live' ? 'biomedical-literature-index' : 'curated-public-source',
          origin: citation.publisher || 'Literature source',
          title: citation.title,
          sourceUrl: citation.url,
          reference: citation.doi || citation.pmid || citation.id,
          publicationDate: citation.year || citation.date,
          accessedAt: live.retrievedAt || new Date().toISOString(),
          qualityStatus: live.status === 'live' ? 'not-appraised' : citation.quality || 'unassessed',
          qualityDescription: citation.sourceQuality || citation.qualityNote || 'Source record not independently appraised.',
          lastVerified: citation.lastVerified,
          limitations: [citation.limitation || 'Study design and applicability require appraisal.'],
        });
        return created.valid ? { ...created.source, id: sourceId, citation } : null;
      }).filter(Boolean);

      const id = stableId('claim', screened.query);
      const liveProviders = (live.providers || [])
        .filter((provider) => provider.status === 'live')
        .map((provider) => provider.provider)
        .join(' + ');
      const claimResult = createEvidenceClaim({
        claimId: id,
        claimText: `Literature retrieval was performed for "${screened.query}".`,
        modelOrSourceOrigin: 'CURA MIND Research Intelligence Workspace',
        evidenceType: 'retrieval-event',
        supportingEvidenceIds: storedSources.map((source) => source.sourceId),
        verificationStatus: storedSources.length ? 'pending_review' : 'unsupported',
        context: `Search category: ${queryType}; retrieval provider: ${live.status === 'live' ? liveProviders || 'public biomedical index' : 'curated public source catalogue'}.`,
        limitations: ['Retrieval relevance is not evidence appraisal or clinical validation.'],
      });
      const evaluatedClaim = claimResult.valid
        ? evaluateEvidenceClaim(claimResult.claim, storedSources)
        : null;

      for (const source of storedSources) {
        save('evidenceSources', source);
      }
      if (evaluatedClaim) {
        save('evidenceClaims', { ...evaluatedClaim, id: evaluatedClaim.claimId });
      }
      setSources(storedSources);
      setClaimId(evaluatedClaim?.claimId ?? null);
      setReports(citations.map((citation, index) => ({
        ...citation,
        sourceId: storedSources[index]?.sourceId,
      })));
      setProvider(
        live.status === 'live'
          ? `Live retrieval returned ${storedSources.length} record(s) after removing ${live.duplicatesRemoved || 0} duplicate(s). ${(live.providers || []).map((provider) => `${provider.provider}: ${provider.status} (${provider.count})`).join('; ')}.`
          : live.status === 'no-results'
            ? 'The available biomedical indexes returned no records. Curated public source links are shown.'
            : `${(live.providers || []).map((provider) => provider.error).filter(Boolean)[0] || 'Literature retrieval is unavailable'}. Curated public source links are shown.`,
      );

      const searchNode = createKnowledgeNode({
        id: stableId('research-question', screened.query),
        type: 'research-question',
        label: screened.query,
        sourceReferences: storedSources.map((source) => source.sourceId),
        metadata: { queryType, retrievedAt: live.retrievedAt || new Date().toISOString() },
      }).node;
      if (searchNode) save('graphNodes', { ...searchNode, id: searchNode.id });
    } catch (caught) {
      setError(caught?.message || 'Research search failed.');
    } finally {
      setLoading(false);
    }
  };

  const addCitationToGraph = (citation) => {
    const source = sources.find((item) => item.sourceId === citation.sourceId);
    if (!source) return;
    const question = createKnowledgeNode({
      id: stableId('research-question', query),
      type: 'research-question',
      label: query.trim(),
      sourceReferences: [source.sourceId],
      metadata: { queryType },
    });
    const citationNode = createKnowledgeNode({
      id: stableId('citation', source.sourceId),
      type: 'citation',
      label: source.title || 'Untitled citation',
      sourceReferences: [source.sourceId],
      metadata: {
        sourceType: source.sourceType,
        origin: source.origin,
        url: source.sourceUrl,
        reference: source.reference,
        publicationDate: source.publicationDate,
      },
    });
    const edge = createKnowledgeEdge({
      fromId: question.node.id,
      toId: citationNode.node.id,
      relation: 'retrieved_for_query',
      sourceReference: source.sourceId,
      evidenceStatus: 'retrieval-metadata',
      limitations: ['Retrieval association is not a scientific association or evidence of causality.'],
    });
    save('graphNodes', { ...question.node, id: question.node.id });
    save('graphNodes', { ...citationNode.node, id: citationNode.node.id });
    if (edge.valid) save('graphEdges', { ...edge.edge, id: `${edge.edge.fromId}-${edge.edge.toId}` });
  };

  const createReport = () => {
    const linkedSources = sources.map((source) => source.sourceId);
    const reportId = stableId('research-report', `${query}-${Date.now()}`);
    const envelope = createReportEnvelope({
      reportId,
      systemId: 'advanced-medical-research-intelligence',
      reportType: 'literature-search-summary',
      timestamp: new Date().toISOString(),
      dataSourceReferences: linkedSources,
      inputSnapshot: { query: query.trim(), queryType },
      findings: reports.map((result) => ({
        type: 'bibliographic-finding',
        title: result.title,
        citationReference: result.sourceId,
        dataClass: 'retrieved-literature-record',
      })),
      claims: claimId ? [workspace.evidenceClaims.find((claim) => claim.id === claimId)].filter(Boolean) : [],
      evidenceReferences: linkedSources,
      warnings: ['Search results are not a systematic review.'],
      limitations: ['No full-text appraisal was performed.', 'No clinical recommendation is generated.'],
      validationStatus: 'not_applicable-literature-retrieval',
      authorizationContext: 'research-workspace; literature-only query; no patient records sent',
      provenance: {
        query: query.trim(),
        queryType,
        provider,
        sourceCount: linkedSources.length,
      },
      humanReview: { status: 'pending', reviewerId: null, decision: null },
      status: REPORT_STATUS.NEEDS_REVIEW,
    });
    if (!envelope.valid) {
      setError(envelope.errors.join('. '));
      return;
    }
    save('reports', {
      ...envelope.report,
      id: reportId,
      relatedEvidenceIds: linkedSources,
      relatedEntityIds: [stableId('research-question', query)],
    });
  };

  return (
    <>
      <Panel
        title="Start with a research question"
        subtitle="Searches a screened non-identifying topic. Evidence retrieval does not establish truth or clinical applicability."
      >
        <form onSubmit={search} style={{ display: 'grid', gridTemplateColumns: 'minmax(160px, 1fr) minmax(240px, 3fr) auto', gap: 10 }}>
          <select aria-label="Research topic type" value={queryType} onChange={(event) => setQueryType(event.target.value)}>
            {['disease', 'virus', 'gene', 'biomarker', 'drug', 'study'].map((type) => <option key={type}>{type}</option>)}
          </select>
          <input aria-label="Research question" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="e.g. HbA1c and cardiovascular outcomes" />
          <button type="submit" className="action-button" disabled={!query.trim() || loading}>
            {loading ? 'Searching…' : 'Search literature'}
          </button>
        </form>
        {error && <div className="notice-banner tone-border-bad" role="alert" style={{ marginTop: 12 }}>{error}</div>}
        {provider && <p className="fact-note" role="status" style={{ marginTop: 10 }}>{provider}</p>}
      </Panel>

      {reports.length > 0 && (
        <Panel
          title="Retrieved records"
          subtitle={`${reports.length} source record(s); they are evidence leads, not appraised conclusions.`}
          actions={<button className="action-button" type="button" onClick={createReport}>Create report</button>}
        >
          <div className="info-grid">
            {reports.map((citation) => (
              <article className="info-card" key={citation.sourceId}>
                <div className="info-card-head"><strong>{citation.title}</strong><span>{citation.year || citation.date || 'Date not recorded'}</span></div>
                <p>{citation.publisher || citation.journal || 'Source not recorded'}{citation.authors ? ` · ${citation.authors}` : ''}</p>
                {citation.abstractText && <p>{citation.abstractText}</p>}
                <p className="fact-note">{citation.limitation || 'Bibliographic record; appraise study design and bias.'}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {citation.url && <a href={citation.url} target="_blank" rel="noreferrer">Open source</a>}
                  <button type="button" className="action-button" onClick={() => addCitationToGraph(citation)}>Link source in graph</button>
                </div>
              </article>
            ))}
          </div>
          {claimId && <p className="fact-note" style={{ marginTop: 12 }}>Ledger claim: {claimId}; status pending human appraisal.</p>}
        </Panel>
      )}
      {!loading && !error && !reports.length && query.trim() && provider && (
        <Panel title="No matching source records"><p>No citation records were returned. No source was fabricated.</p></Panel>
      )}
    </>
  );
}

function KnowledgeGraphWorkspace({ workspace, save, openEvidence, focusNodeId }) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedNodeId, setSelectedNodeId] = useState(() =>
    focusNodeId && workspace.graphNodes.some((node) => node.id === focusNodeId) ? focusNodeId : null,
  );
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [newEntityType, setNewEntityType] = useState('study');
  const [newEntityName, setNewEntityName] = useState('');
  const [newEntitySource, setNewEntitySource] = useState('');

  const graphNodes = workspace.graphNodes;
  const graphEdges = workspace.graphEdges;
  const visibleGraph = useMemo(() => {
    const searched = query.trim()
      ? searchKnowledgeGraph(graphNodes, graphEdges, query)
      : { nodes: graphNodes, edges: graphEdges };
    const filteredNodes = searched.nodes.filter((node) => typeFilter === 'all' || node.type === typeFilter);
    const visibleIds = new Set(filteredNodes.map((node) => node.id));
    return {
      nodes: filteredNodes.slice(0, 60),
      edges: searched.edges.filter((edge) => visibleIds.has(edge.fromId) && visibleIds.has(edge.toId)),
      truncated: filteredNodes.length > 60,
    };
  }, [graphEdges, graphNodes, query, typeFilter]);
  const positions = useMemo(() => {
    const count = visibleGraph.nodes.length;
    return new Map(visibleGraph.nodes.map((node, index) => {
      const angle = (2 * Math.PI * index) / Math.max(count, 1) - Math.PI / 2;
      const radius = count < 3 ? 0 : 185;
      return [node.id, { x: 400 + Math.cos(angle) * radius, y: 245 + Math.sin(angle) * radius }];
    }));
  }, [visibleGraph.nodes]);

  const addEntity = (event) => {
    event.preventDefault();
    const source = workspace.evidenceSources.find((item) => item.id === newEntitySource);
    const entity = createKnowledgeNode({
      id: stableId(newEntityType, `${newEntityName}-${Date.now()}`),
      type: newEntityType,
      label: newEntityName,
      sourceReferences: source ? [source.sourceId] : [],
      metadata: { authoredBy: 'researcher', dataClass: 'user-entered' },
    });
    if (!entity.valid) return;
    save('graphNodes', { ...entity.node, id: entity.node.id, metadata: { ...entity.node.metadata, sourceId: source?.sourceId || null } });
    setSelectedNodeId(entity.node.id);
    setNewEntityName('');
  };

  const addSourceRelation = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fromId = String(form.get('from') || '');
    const toId = String(form.get('to') || '');
    const sourceId = String(form.get('source') || '');
    const edge = createKnowledgeEdge({
      fromId,
      toId,
      relation: String(form.get('relation') || ''),
      sourceReference: sourceId,
      evidenceStatus: 'source_linked; researcher asserted',
      limitations: ['Researcher-entered relation; source should be reviewed before interpretation.'],
    });
    if (!edge.valid) return;
    save('graphEdges', { ...edge.edge, id: `${fromId}-${edge.edge.relation}-${toId}` });
    event.currentTarget.reset();
  };

  const selectedNode = graphNodes.find((node) => node.id === selectedNodeId);
  const selectedEdge = graphEdges.find((edge) => edge.id === selectedEdgeId);

  return (
    <>
      <Panel
        title="Research Knowledge Graph"
        subtitle="Source-linked literature and researcher-entered entities. Retrieved-for-query links are retrieval metadata, not scientific relationships."
        actions={<span className="badge">{graphNodes.length} entities · {graphEdges.length} relations</span>}
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <input aria-label="Search graph" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search entities and neighbors" />
          <select aria-label="Filter graph entity type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="all">All entity types</option>
            {[...new Set(graphNodes.map((node) => node.type))].sort().map((type) => <option key={type}>{type}</option>)}
          </select>
        </div>
        {!graphNodes.length ? (
          <div className="empty-state">No graph entities yet. Search literature and use “Link source in graph” to add cited records.</div>
        ) : !visibleGraph.nodes.length ? (
          <div className="empty-state">No graph entities match these filters.</div>
        ) : (
          <>
            <div className="info-card" style={{ overflow: 'auto' }}>
              <svg viewBox="0 0 800 500" role="img" aria-label="Interactive research knowledge graph" style={{ width: '100%', minWidth: 560, height: 500 }}>
                {visibleGraph.edges.map((edge) => {
                  const start = positions.get(edge.fromId);
                  const end = positions.get(edge.toId);
                  if (!start || !end) return null;
                  return (
                    <g
                      key={edge.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Relationship: ${edge.relation}`}
                      onClick={() => setSelectedEdgeId(edge.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') setSelectedEdgeId(edge.id);
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke="#64748b" strokeWidth="2" />
                      <text x={(start.x + end.x) / 2} y={(start.y + end.y) / 2 - 5} fill="#cbd5e1" textAnchor="middle" fontSize="11">
                        {edge.relation.replaceAll('_', ' ')}
                      </text>
                    </g>
                  );
                })}
                {visibleGraph.nodes.map((node) => {
                  const position = positions.get(node.id);
                  const selected = node.id === selectedNodeId;
                  return (
                    <g
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${node.type}: ${node.label}`}
                      onClick={() => { setSelectedNodeId(node.id); setSelectedEdgeId(null); }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          setSelectedNodeId(node.id);
                          setSelectedEdgeId(null);
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      <circle cx={position.x} cy={position.y} r={selected ? 32 : 27} fill={selected ? '#0e7490' : '#1e293b'} stroke={selected ? '#67e8f9' : '#94a3b8'} strokeWidth="2" />
                      <text x={position.x} y={position.y + 44} fill="#e2e8f0" textAnchor="middle" fontSize="12">
                        {node.label.length > 24 ? `${node.label.slice(0, 21)}…` : node.label}
                      </text>
                      <text x={position.x} y={position.y + 4} fill="#a5f3fc" textAnchor="middle" fontSize="9">
                        {node.type.slice(0, 13)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            {visibleGraph.truncated && <p className="fact-note">Showing the first 60 filtered nodes for responsiveness. Narrow the search to explore more.</p>}
          </>
        )}
      </Panel>

      <div className="info-grid two-col">
        <Panel title="Add a research entity" subtitle="Entities can be created without claiming scientific relationships; attach an existing source where possible.">
          <form onSubmit={addEntity} style={{ display: 'grid', gap: 8 }}>
            <select aria-label="New entity type" value={newEntityType} onChange={(event) => setNewEntityType(event.target.value)}>
              {ENTITY_TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>
            <input aria-label="New entity name" value={newEntityName} onChange={(event) => setNewEntityName(event.target.value)} required placeholder="Entity name" />
            <select aria-label="Entity source" value={newEntitySource} onChange={(event) => setNewEntitySource(event.target.value)}>
              <option value="">No source attached</option>
              {workspace.evidenceSources.map((source) => <option key={source.id} value={source.id}>{source.title || source.sourceId}</option>)}
            </select>
            <button type="submit" className="action-button">Add entity</button>
          </form>
        </Panel>
        <Panel title="Add a source-linked relation" subtitle="Relationships require a selected Evidence Ledger source and remain marked researcher-asserted.">
          <form onSubmit={addSourceRelation} style={{ display: 'grid', gap: 8 }}>
            <select name="from" aria-label="Relation source entity" required>
              {graphNodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}
            </select>
            <input name="relation" aria-label="Relation label" required placeholder="e.g. cited_with (avoid causal wording)" />
            <select name="to" aria-label="Relation target entity" required>
              {graphNodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}
            </select>
            <select name="source" aria-label="Relation evidence source" required>
              {workspace.evidenceSources.map((source) => <option key={source.id} value={source.sourceId}>{source.title || source.sourceId}</option>)}
            </select>
            <button type="submit" className="action-button" disabled={!graphNodes.length || !workspace.evidenceSources.length}>Add sourced relation</button>
          </form>
        </Panel>
      </div>

      <Panel title={selectedEdge ? 'Relationship detail' : 'Entity detail'} subtitle="Provenance and source links are shown without converting retrieval metadata into medical fact.">
        {selectedEdge ? (
          <div>
            <strong>{graphNodes.find((node) => node.id === selectedEdge.fromId)?.label || selectedEdge.fromId}</strong>
            {' → '}
            <strong>{selectedEdge.relation.replaceAll('_', ' ')}</strong>
            {' → '}
            <strong>{graphNodes.find((node) => node.id === selectedEdge.toId)?.label || selectedEdge.toId}</strong>
            <p>Evidence state: {selectedEdge.evidenceStatus || 'not stated'}</p>
            <p>Source reference: {selectedEdge.sourceReference}</p>
            <button type="button" className="action-button" onClick={() => openEvidence(selectedEdge.sourceReference)}>Review linked evidence</button>
            {(selectedEdge.limitations || []).map((limitation) => <p className="fact-note" key={limitation}>{limitation}</p>)}
          </div>
        ) : selectedNode ? (
          <div>
            <h3>{selectedNode.label}</h3>
            <p>Type: {selectedNode.type}</p>
            <p>Node ID: <code>{selectedNode.id}</code></p>
            <p>Source references: {(selectedNode.sourceReferences || []).join(', ') || 'None attached'}</p>
            {(selectedNode.sourceReferences || []).map((sourceId) => {
              const source = workspace.evidenceSources.find((item) => item.sourceId === sourceId);
              return (
                <div key={sourceId} className="info-card" style={{ marginTop: 8 }}>
                  <strong>{source?.title || sourceId}</strong>
                  <p>{source?.sourceType || 'Source type not stated'} · {source?.origin || 'Origin not stated'}</p>
                  {source?.sourceUrl && <a href={source.sourceUrl} target="_blank" rel="noreferrer">Open source</a>}
                  <button type="button" className="action-button" onClick={() => openEvidence(sourceId)} style={{ marginLeft: 8 }}>Review evidence</button>
                </div>
              );
            })}
            <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(selectedNode.metadata || {}, null, 2)}</pre>
          </div>
        ) : <p>Select a graph node or relation to inspect its details.</p>}
      </Panel>
    </>
  );
}

const FIELD_CONFIG = {
  value: { label: 'Measurement value', type: 'number' },
  name: { label: 'Measurement name', type: 'text' },
  unit: { label: 'Unit', type: 'text' },
  date: { label: 'Recorded date', type: 'date' },
  sourceClass: { label: 'Data class', type: 'text' },
};

function availableOperators(field) {
  if (FIELD_CONFIG[field]?.type === 'number') {
    return [
      COHORT_CRITERION_OPERATORS.EXISTS,
      COHORT_CRITERION_OPERATORS.EQUALS,
      COHORT_CRITERION_OPERATORS.MIN,
      COHORT_CRITERION_OPERATORS.MAX,
      COHORT_CRITERION_OPERATORS.BETWEEN,
    ];
  }
  return [COHORT_CRITERION_OPERATORS.EXISTS, COHORT_CRITERION_OPERATORS.EQUALS];
}

function CohortWorkbench({ appData, workspace, save, openEvidence, openGraph, openReport }) {
  const [groups, setGroups] = useState([{ id: 'group-1', operator: 'and', criteria: [] }]);
  const [configName, setConfigName] = useState('');
  const [selectedConfig, setSelectedConfig] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [analysisRunId, setAnalysisRunId] = useState(null);
  const [analysisClaim, setAnalysisClaim] = useState(null);
  const [analysisSourceId, setAnalysisSourceId] = useState(null);
  const [error, setError] = useState('');

  const rows = useMemo(() => (appData.bloodTests || []).map((record) => ({
    name: record.name || '',
    value: record.value == null || record.value === '' ? null : Number(record.value),
    unit: record.unit || '',
    date: record.date || '',
    sourceClass: /demo|synthetic/i.test(record.source || '') ? 'synthetic-demo' : 'user-or-imported',
  })), [appData.bloodTests]);
  const synthetic = rows.some((row) => row.sourceClass === 'synthetic-demo');
  const metadata = {
    datasetName: 'Current workspace laboratory records',
    source: 'AppDataContext.bloodTests',
    recordCount: rows.length,
    dataMode: appData.dataMode || 'unknown',
    includesSyntheticDemo: synthetic,
    lineage: 'Locally stored lab records; no records are sent to literature providers.',
    capturedAt: new Date().toISOString(),
  };

  const updateCriterion = (groupId, index, patch) => {
    setGroups((current) => current.map((group) => group.id !== groupId ? group : ({
      ...group,
      criteria: group.criteria.map((criterion, itemIndex) =>
        itemIndex === index
          ? { ...criterion, ...patch, ...(patch.field ? { operator: availableOperators(patch.field)[0], value: '', upper: '' } : {}) }
          : criterion,
      ),
    })));
  };

  const addCriterion = (groupId) => setGroups((current) => current.map((group) =>
    group.id === groupId
      ? { ...group, criteria: [...group.criteria, { field: 'name', operator: COHORT_CRITERION_OPERATORS.EXISTS, value: '', upper: '' }] }
      : group,
  ));
  const removeCriterion = (groupId, index) => setGroups((current) => current.map((group) =>
    group.id === groupId
      ? { ...group, criteria: group.criteria.filter((_, itemIndex) => itemIndex !== index) }
      : group,
  ));
  const addGroup = () => setGroups((current) => [
    ...current,
    { id: `group-${Date.now()}`, operator: 'and', criteria: [] },
  ]);
  const removeGroup = (groupId) => setGroups((current) => current.length <= 1
    ? current
    : current.filter((group) => group.id !== groupId));

  const runAnalysis = () => {
    setError('');
    setAnalysisSourceId(null);
    const checkedGroups = groups.map((group) => ({
      operator: group.operator,
      criteria: group.criteria.map((criterion) => {
        const value = criterion.operator === COHORT_CRITERION_OPERATORS.BETWEEN
          ? [criterion.value, criterion.upper]
          : criterion.value;
        return createCohortCriterion({
          field: criterion.field,
          operator: criterion.operator,
          value,
          label: `${FIELD_CONFIG[criterion.field]?.label || criterion.field} ${criterion.operator}`,
        });
      }),
    }));
    const invalid = checkedGroups.flatMap((group) => group.criteria.flatMap((item) => item.errors));
    if (invalid.length) {
      setError(invalid.join('. '));
      setAnalysis(null);
      setAnalysisRunId(null);
      setAnalysisClaim(null);
      return;
    }
    const result = assessCohortFeasibility(
      rows,
      { groups: checkedGroups.map((group) => ({
        operator: group.operator,
        criteria: group.criteria.map((item) => item.criterion),
      })) },
      metadata,
    );
    setAnalysis(result);
    setAnalysisRunId(null);
    setAnalysisClaim(null);
    if (result.datasetAvailable) {
      const runId = stableId('cohort-analysis', `${Date.now()}-${JSON.stringify(groups)}`);
      const createdAt = new Date().toISOString();
      setAnalysisRunId(runId);
      save('cohortAnalyses', {
        id: runId,
        createdAt,
        groups,
        result,
        datasetMetadata: metadata,
        dataClass: synthetic ? 'includes-synthetic-demo' : 'user-or-imported-records',
      });
      const sourceId = stableId('source', runId);
      setAnalysisSourceId(sourceId);
      const source = createEvidenceSource({
        sourceId,
        sourceType: 'local-dataset-measurement',
        origin: metadata.source,
        title: metadata.datasetName,
        reference: runId,
        accessedAt: metadata.capturedAt,
        limitations: [result.limitation, synthetic ? 'The input contains synthetic demo entries.' : 'The count describes records in the current workspace, not a population.'],
      });
      if (source.valid) save('evidenceSources', { ...source.source, id: sourceId, recordCount: rows.length });
      const claim = createEvidenceClaim({
        claimId: `${runId}-count`,
        claimText: `${result.matchedCount} of ${rows.length} supplied laboratory record(s) matched the configured criteria.`,
        modelOrSourceOrigin: 'CURA MIND Cohort Feasibility Workbench',
        evidenceType: 'measured-data',
        supportingEvidenceIds: [sourceId],
        verificationStatus: 'pending_review',
        context: result.estimatedSizeBasis,
        limitations: [result.limitation],
      });
      if (claim.valid) {
        const evaluated = evaluateEvidenceClaim(claim.claim, [{ sourceId }]);
        save('evidenceClaims', { ...evaluated, id: claim.claim.claimId });
        setAnalysisClaim(evaluated);
      }
      const datasetNode = createKnowledgeNode({
        id: stableId('dataset', metadata.datasetName),
        type: 'dataset',
        label: metadata.datasetName,
        sourceReferences: [sourceId],
        metadata: { lineage: metadata.lineage, dataClass: synthetic ? 'includes-synthetic-demo' : 'user-or-imported' },
      });
      const analysisNode = createKnowledgeNode({
        id: runId,
        type: 'cohort-analysis',
        label: `Feasibility run · ${result.matchedCount}/${rows.length} records`,
        sourceReferences: [sourceId],
        metadata: { analysisId: runId, criteria: groups, createdAt, resultBasis: result.estimatedSizeBasis },
      });
      if (datasetNode.valid) {
        const existingDataset = workspace.graphNodes.find((node) => node.id === datasetNode.node.id);
        save('graphNodes', {
          ...datasetNode.node,
          id: datasetNode.node.id,
          sourceReferences: [...new Set([...(existingDataset?.sourceReferences || []), sourceId])],
        });
      }
      if (analysisNode.valid) save('graphNodes', { ...analysisNode.node, id: analysisNode.node.id });
      const relation = createKnowledgeEdge({
        fromId: runId,
        toId: datasetNode.node.id,
        relation: 'analyzed_local_dataset',
        sourceReference: sourceId,
        evidenceStatus: 'analysis-lineage',
        limitations: [result.limitation],
      });
      if (relation.valid) save('graphEdges', { ...relation.edge, id: `${runId}-analyzed-${datasetNode.node.id}` });
    }
  };

  const createFeasibilityReport = () => {
    if (!analysis || !analysisRunId) return;
    const reportId = stableId('cohort-report', analysisRunId);
    const sourceId = stableId('source', analysisRunId);
    const envelope = createReportEnvelope({
      reportId,
      systemId: 'advanced-medical-research-intelligence',
      reportType: 'cohort-feasibility',
      timestamp: new Date().toISOString(),
      dataSourceReferences: [sourceId],
      inputSnapshot: { dataset: metadata, criteria: groups },
      findings: [
        { type: 'measured-record-count', label: 'Matching records', value: analysis.matchedCount },
        { type: 'measured-record-count', label: 'Excluded records', value: analysis.excludedCount },
        { type: 'measured-record-count', label: 'Examined records', value: rows.length },
      ],
      claims: analysisClaim ? [analysisClaim] : [],
      evidenceReferences: [sourceId],
      warnings: analysis.dataQualityWarnings,
      limitations: [
        analysis.limitation,
        'Rows are not reconciled to unique participants.',
        'The supplied local records do not represent a population cohort.',
      ],
      validationStatus: 'not-applicable-feasibility-count',
      authorizationContext: 'local-research-data; no model executed; no external cohort API connected',
      provenance: { dataset: metadata, criteria: groups, analysisId: analysisRunId },
      humanReview: { status: 'pending', reviewerId: null, decision: null },
      status: REPORT_STATUS.NEEDS_REVIEW,
    });
    if (envelope.valid) {
      save('reports', {
        ...envelope.report,
        id: reportId,
        relatedEvidenceIds: [sourceId],
        relatedEntityIds: [analysisRunId, stableId('dataset', metadata.datasetName)],
      });
    } else {
      setError(envelope.errors.join('. '));
    }
  };

  const saveConfig = () => {
    if (!configName.trim()) {
      setError('Enter a name before saving this research configuration.');
      return;
    }
    const id = stableId('cohort-config', configName);
    save('cohortConfigurations', {
      id,
      name: configName.trim(),
      groups,
      updatedAt: new Date().toISOString(),
      datasetReference: metadata.datasetName,
    });
  };

  const loadConfig = () => {
    const config = workspace.cohortConfigurations.find((item) => item.id === selectedConfig);
    if (!config) return;
    setGroups(Array.isArray(config.groups)
      ? config.groups
      : [{ id: 'group-1', operator: config.logic === 'or' ? 'or' : 'and', criteria: config.criteria || [] }]);
    setConfigName(config.name || '');
    setAnalysis(null);
    setError('');
  };

  const loadAnalysis = (saved) => {
    setAnalysis(saved.result);
    setAnalysisRunId(saved.id);
    setGroups(Array.isArray(saved.groups) ? saved.groups : [{ id: 'group-1', operator: 'and', criteria: [] }]);
    setAnalysisSourceId(stableId('source', saved.id));
    setAnalysisClaim(workspace.evidenceClaims.find((claim) => claim.id === `${saved.id}-count`) || null);
    setError('');
  };

  return (
    <>
      <Panel
        title="Cohort feasibility workbench"
        subtitle="Analyzes only lab records already present in this workspace. The unit is records, not unique participants."
        actions={<span className="badge">{rows.length} available record(s)</span>}
      >
        <div className="notice-banner tone-border-warn" style={{ marginBottom: 12 }}>
          {synthetic
            ? 'The available workspace data includes synthetic/demo entries. Counts are not research cohort estimates.'
            : 'No external cohort network is connected. Counts describe only supplied local records.'}
        </div>
        <div className="info-card" style={{ marginBottom: 12 }}>
          <strong>Dataset lineage</strong>
          <p>{metadata.datasetName} · {metadata.source} · {metadata.dataMode} mode</p>
          <p className="fact-note">{metadata.lineage}</p>
        </div>
        {workspace.cohortConfigurations.length > 0 && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <select aria-label="Saved cohort configuration" value={selectedConfig} onChange={(event) => setSelectedConfig(event.target.value)}>
              <option value="">Load saved configuration…</option>
              {workspace.cohortConfigurations.map((config) => <option key={config.id} value={config.id}>{config.name}</option>)}
            </select>
            <button className="action-button" type="button" onClick={loadConfig} disabled={!selectedConfig}>Load</button>
          </div>
        )}
        {groups.map((group, groupIndex) => (
          <section className="info-card" key={group.id} style={{ marginBottom: 10 }}>
            <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong>Criteria group {groupIndex + 1}</strong>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <label>
                  Within group{' '}
                  <select
                    aria-label={`Criteria group ${groupIndex + 1} logic`}
                    value={group.operator}
                    onChange={(event) => setGroups((current) => current.map((item) =>
                      item.id === group.id ? { ...item, operator: event.target.value } : item,
                    ))}
                  >
                    <option value="and">AND</option>
                    <option value="or">OR</option>
                  </select>
                </label>
                <button className="action-button" type="button" onClick={() => removeGroup(group.id)} disabled={groups.length < 2}>Remove group</button>
              </div>
            </header>
            {group.criteria.map((criterion, index) => (
              <div className="info-card" key={`${group.id}-criterion-${index}`} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1fr auto', gap: 8, marginBottom: 8 }}>
                <select aria-label={`Group ${groupIndex + 1} criterion ${index + 1} field`} value={criterion.field} onChange={(event) => updateCriterion(group.id, index, { field: event.target.value })}>
                  {Object.entries(FIELD_CONFIG).map(([field, config]) => <option key={field} value={field}>{config.label}</option>)}
                </select>
                <select aria-label={`Group ${groupIndex + 1} criterion ${index + 1} operator`} value={criterion.operator} onChange={(event) => updateCriterion(group.id, index, { operator: event.target.value, value: '', upper: '' })}>
                  {availableOperators(criterion.field).map((operator) => <option key={operator} value={operator}>{operator}</option>)}
                </select>
                {criterion.operator !== COHORT_CRITERION_OPERATORS.EXISTS ? (
                  <input
                    aria-label={`Group ${groupIndex + 1} criterion ${index + 1} value`}
                    type={FIELD_CONFIG[criterion.field]?.type === 'number' ? 'number' : 'text'}
                    value={criterion.value}
                    onChange={(event) => updateCriterion(group.id, index, { value: event.target.value })}
                    placeholder={criterion.operator === 'between' ? 'Minimum' : 'Value'}
                  />
                ) : <span className="fact-note">Value must be present</span>}
                {criterion.operator === COHORT_CRITERION_OPERATORS.BETWEEN ? (
                  <input aria-label={`Group ${groupIndex + 1} criterion ${index + 1} maximum`} type="number" value={criterion.upper} onChange={(event) => updateCriterion(group.id, index, { upper: event.target.value })} placeholder="Maximum" />
                ) : <span />}
                <button className="action-button" type="button" onClick={() => removeCriterion(group.id, index)}>Remove</button>
              </div>
            ))}
            <button className="action-button" type="button" onClick={() => addCriterion(group.id)}>Add criterion to group</button>
          </section>
        ))}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          <button className="action-button" type="button" onClick={addGroup}>Add AND/OR group</button>
          <button className="action-button" type="button" onClick={runAnalysis}>Run feasibility</button>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          <input aria-label="Configuration name" value={configName} onChange={(event) => setConfigName(event.target.value)} placeholder="Configuration name" />
          <button className="action-button" type="button" onClick={saveConfig}>Save configuration</button>
        </div>
        {error && <div role="alert" className="notice-banner tone-border-bad" style={{ marginTop: 12 }}>{error}</div>}
      </Panel>

      {analysis && (
        <Panel title="Feasibility result" subtitle={analysis.estimatedSizeBasis}>
          {!analysis.datasetAvailable ? (
            <p>No supplied dataset rows are available; no cohort count was fabricated.</p>
          ) : (
            <>
              <div className="stat-grid" style={{ marginBottom: 12 }}>
                <div className="info-card"><strong>Matching records</strong><p>{analysis.matchedCount}</p></div>
                <div className="info-card"><strong>Excluded records</strong><p>{analysis.excludedCount}</p></div>
                <div className="info-card"><strong>Total examined</strong><p>{analysis.datasetMetadata?.recordCount ?? rows.length}</p></div>
              </div>
              <p>{analysis.limitation}</p>
              {analysis.exclusionReasons.length > 0 && (
                <>
                  <h3>Exclusion breakdown</h3>
                  <ul>{analysis.exclusionReasons.map((item) => <li key={item.reason}>{item.count} — {item.reason}</li>)}</ul>
                </>
              )}
              <h3>Criterion field completeness</h3>
              <ul>{Object.entries(analysis.fieldCompleteness).map(([field, result]) => <li key={field}>{FIELD_CONFIG[field]?.label || field}: {result.count}/{rows.length} ({result.percent}%) present</li>)}</ul>
              <h3>Data quality and study limitations</h3>
              {analysis.dataQualityWarnings.length
                ? <ul>{analysis.dataQualityWarnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
                : <p>No duplicate keys or missing dates were detected in the supplied records.</p>}
              <ul>
                <li>Rows may not represent unique people; no identity reconciliation is performed.</li>
                <li>Local inclusion, missingness, and source patterns can bias results; no population inference is supported.</li>
                <li>Unit harmonization is not performed by this workbench; select records with consistent units.</li>
              </ul>
              {analysisRunId && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="action-button" type="button" onClick={createFeasibilityReport}>Create unified feasibility report</button>
                  {analysisSourceId && <button className="action-button" type="button" onClick={() => openEvidence(analysisSourceId)}>Review dataset evidence</button>}
                </div>
              )}
            </>
          )}
        </Panel>
      )}
      {workspace.cohortAnalyses.length > 0 && (
        <Panel title="Saved feasibility runs" subtitle="Runs are persisted with criteria, local dataset lineage, and a linked Evidence Ledger measurement claim.">
          <div className="info-grid">
            {workspace.cohortAnalyses.map((saved) => {
              const report = workspace.reports.find((item) => item.relatedEntityIds?.includes(saved.id));
              return (
                <article className="info-card" key={saved.id}>
                  <strong>{saved.result?.matchedCount ?? '—'} matching record(s)</strong>
                  <p>{displayDate(saved.createdAt)} · {saved.dataClass}</p>
                  <p>{saved.datasetMetadata?.datasetName || 'Dataset not recorded'}</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="action-button" type="button" onClick={() => loadAnalysis(saved)}>Load run</button>
                    <button className="action-button" type="button" onClick={() => openGraph(saved.id)}>Open graph entity</button>
                    <button className="action-button" type="button" onClick={() => openEvidence(stableId('source', saved.id))}>Review evidence</button>
                    {report && <button className="action-button" type="button" onClick={() => openReport(report.id)}>Open report</button>}
                  </div>
                </article>
              );
            })}
          </div>
        </Panel>
      )}
    </>
  );
}

function CapabilityHub() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [selected, setSelected] = useState([]);

  const rows = useMemo(() => PLATFORM_CAPABILITY_MATRIX.map((row, index) => ({
    ...row,
    category: index < 10
      ? 'Medical data & precision medicine'
      : index < 20
        ? 'AI assistants & workflow'
        : 'Imaging & medical AI',
  })).filter((row) => {
    const searchText = `${row.platform} ${row.capability} ${row.existing} ${row.gap} ${row.sharedSystem} ${row.connectedModules}`.toLowerCase();
    return (!query || searchText.includes(query.toLowerCase()))
      && (category === 'all' || row.category === category)
      && (status === 'all' || row.status === status);
  }), [category, query, status]);

  const toggleComparison = (platform) => setSelected((current) =>
    current.includes(platform)
      ? current.filter((item) => item !== platform)
      : current.length < 3 ? [...current, platform] : current,
  );

  return (
    <>
      <Panel title="30-platform capability intelligence" subtitle="Public capability benchmark, not affiliation or proprietary integration. Status describes CURA MIND implementation, not the benchmark company.">
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8, marginBottom: 14 }}>
          <input aria-label="Search capability matrix" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search platform, capability, system, or gap" />
          <select aria-label="Filter capability category" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="all">All categories</option>
            {[...new Set(PLATFORM_CAPABILITY_MATRIX.map((_, index) => index < 10 ? 'Medical data & precision medicine' : index < 20 ? 'AI assistants & workflow' : 'Imaging & medical AI'))].map((item) => <option key={item}>{item}</option>)}
          </select>
          <select aria-label="Filter capability status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        {selected.length > 0 && (
          <div className="info-card" style={{ marginBottom: 12 }}>
            <strong>Capability comparison ({selected.length}/3)</strong>
            <div className="info-grid">
              {selected.map((platform) => {
                const row = PLATFORM_CAPABILITY_MATRIX.find((item) => item.platform === platform);
                return <article className="info-card" key={platform}><strong>{platform}</strong><p>{row?.capability}</p><p>{STATUS_LABELS[row?.status]}</p><p>{row?.sharedSystem}</p><p>{row?.gap}</p></article>;
              })}
            </div>
          </div>
        )}
        <p className="fact-note">{rows.length} of 30 platforms shown. CURA MIND does not claim affiliation or connectivity to proprietary products.</p>
        <div className="info-grid">
          {rows.map((row) => (
            <article className="info-card" key={row.platform}>
              <div className="info-card-head">
                <strong>{row.platform}</strong>
                <span style={{ color: STATUS_TONES[row.status] }}>{STATUS_LABELS[row.status]}</span>
              </div>
              <p><strong>Category:</strong> {row.category}</p>
              <p><strong>Capability benchmark:</strong> {row.capability}</p>
              <p><strong>CURA MIND mapping:</strong> {row.existing}</p>
              <p><strong>Shared capability:</strong> {row.sharedSystem}</p>
              <p><strong>Connected modules:</strong> {row.connectedModules}</p>
              <p><strong>Dependencies:</strong> {row.dependencies}</p>
              <p className="fact-note"><strong>Gap:</strong> {row.gap}</p>
              <details><summary>Mapping basis and limitations</summary><p>{row.source}. Public capability mapping only; no proprietary software or API is represented as integrated.</p>{row.referenceUrl && <a href={row.referenceUrl} target="_blank" rel="noreferrer">Company or project public reference (not independently verified during this run)</a>}</details>
              <label style={{ display: 'block', marginTop: 8 }}>
                <input type="checkbox" checked={selected.includes(row.platform)} onChange={() => toggleComparison(row.platform)} disabled={!selected.includes(row.platform) && selected.length >= 3} /> Compare (up to 3)
              </label>
            </article>
          ))}
        </div>
      </Panel>
    </>
  );
}

function EvidenceReports({ workspace, save, focusSourceId, focusReportId, openGraph, openEvidence }) {
  const [query, setQuery] = useState('');
  const [selectedSourceId, setSelectedSourceId] = useState(() =>
    workspace.evidenceSources.find((source) => source.sourceId === focusSourceId)?.id || '',
  );
  const [selectedClaimId, setSelectedClaimId] = useState('');
  const [selectedReportId, setSelectedReportId] = useState(() =>
    focusReportId && workspace.reports.some((report) => report.id === focusReportId) ? focusReportId : '',
  );
  const [claimText, setClaimText] = useState('');
  const [claimType, setClaimType] = useState('hypothesis');
  const [claimSourceIds, setClaimSourceIds] = useState([]);
  const [contradictorySourceIds, setContradictorySourceIds] = useState([]);

  const filteredSources = workspace.evidenceSources.filter((source) =>
    `${source.title || ''} ${source.origin || ''} ${source.sourceType || ''} ${source.sourceId || ''}`.toLowerCase().includes(query.toLowerCase()),
  );
  const filteredClaims = workspace.evidenceClaims.filter((claim) =>
    `${claim.claimText || ''} ${claim.modelOrSourceOrigin || ''} ${claim.evidenceType || ''} ${claim.context || ''}`.toLowerCase().includes(query.toLowerCase()),
  );
  const selectedSource = workspace.evidenceSources.find((source) => source.id === selectedSourceId);
  const selectedClaim = workspace.evidenceClaims.find((claim) => claim.id === selectedClaimId);
  const selectedReport = workspace.reports.find((report) => report.id === selectedReportId);
  const missingCitationClaims = workspace.evidenceClaims.filter((claim) =>
    [...(claim.supportingEvidenceIds || []), ...(claim.contradictoryEvidenceIds || [])].some((id) =>
      !workspace.evidenceSources.some((source) => source.sourceId === id),
    ),
  );
  const contradictionLinks = workspace.evidenceClaims.flatMap((claim, index) =>
    workspace.evidenceClaims.slice(index + 1).filter((other) =>
      (claim.supportingEvidenceIds || []).some((id) => (other.contradictoryEvidenceIds || []).includes(id))
      || (other.supportingEvidenceIds || []).some((id) => (claim.contradictoryEvidenceIds || []).includes(id)),
    ).map((other) => ({ claim, other })),
  );

  const addClaim = (event) => {
    event.preventDefault();
    const claimId = stableId('claim', `${claimType}-${claimText}-${Date.now()}`);
    const result = createEvidenceClaim({
      claimId,
      claimText,
      modelOrSourceOrigin: 'Researcher-entered claim',
      evidenceType: claimType,
      supportingEvidenceIds: claimSourceIds,
      contradictoryEvidenceIds: contradictorySourceIds,
      verificationStatus: claimSourceIds.length ? 'pending_review' : 'unsupported',
      context: `Researcher classified as ${claimType}.`,
      limitations: ['Researcher-entered; not independently verified.'],
    });
    if (!result.valid) return;
    const claim = {
      ...evaluateEvidenceClaim(result.claim, workspace.evidenceSources),
      id: claimId,
      evidenceType: claimType,
      reviewerStatus: 'not_reviewed',
    };
    save('evidenceClaims', claim);
    setClaimText('');
    setClaimSourceIds([]);
    setContradictorySourceIds([]);
  };

  const createReportFromEvidence = () => {
    if (!workspace.evidenceClaims.length && !workspace.evidenceSources.length) return;
    const reportId = stableId('evidence-review', Date.now());
    const envelope = createReportEnvelope({
      reportId,
      systemId: 'evidence-verification-workbench',
      reportType: 'evidence-ledger-review',
      timestamp: new Date().toISOString(),
      dataSourceReferences: workspace.evidenceSources.map((source) => source.sourceId),
      claims: workspace.evidenceClaims,
      evidenceReferences: workspace.evidenceSources.map((source) => source.sourceId),
      inputSnapshot: {
        sourceIds: workspace.evidenceSources.map((source) => source.sourceId),
        claimIds: workspace.evidenceClaims.map((claim) => claim.claimId),
      },
      findings: [
        { type: 'measured-inventory', label: 'Source count', value: workspace.evidenceSources.length },
        { type: 'measured-inventory', label: 'Claim count', value: workspace.evidenceClaims.length },
      ],
      warnings: missingCitationClaims.length ? [`${missingCitationClaims.length} claim(s) reference missing source records.`] : [],
      limitations: ['This is an inventory of stored evidence records, not an appraisal of clinical validity.'],
      validationStatus: 'not-applicable-inventory',
      authorizationContext: 'research-workspace; no clinical model execution',
      provenance: { builtFrom: 'persisted research workspace records' },
      humanReview: { status: 'pending', reviewerId: null, decision: null },
      status: REPORT_STATUS.NEEDS_REVIEW,
    });
    if (envelope.valid) {
      save('reports', {
        ...envelope.report,
        id: reportId,
        relatedEvidenceIds: envelope.report.evidenceReferences,
      });
      setSelectedReportId(reportId);
    }
  };

  const exportReport = (format = 'json') => {
    if (!selectedReport) return;
    const asJson = format === 'json';
    const content = asJson
      ? reportToJson(selectedReport)
      : reportToMarkdown(selectedReport);
    const extension = asJson ? 'json' : 'md';
    downloadTextFile(
      reportFileName(selectedReport, extension),
      content,
      asJson ? 'application/json' : 'text/markdown',
    );
  };

  const printSelectedReport = () => {
    if (!selectedReport) return;
    printReport(selectedReport);
  };

  return (
    <>
      <Panel title="Evidence Ledger" subtitle="Stored source records and claims. Evidence grade starts unassessed and requires review.">
        <input aria-label="Search evidence" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search source title, origin, type, or ID" />
        {missingCitationClaims.length > 0 && (
          <div role="alert" className="notice-banner tone-border-warn" style={{ margin: '10px 0' }}>
            {missingCitationClaims.length} claim(s) reference evidence identifiers not present in the ledger.
          </div>
        )}
        {contradictionLinks.length > 0 && (
          <div role="status" className="notice-banner tone-border-warn" style={{ margin: '10px 0' }}>
            {contradictionLinks.length} claim pair(s) have linked source IDs marked both supporting and contradictory; reviewer assessment is needed.
          </div>
        )}
        <div className="info-grid two-col" style={{ marginTop: 12 }}>
          <div className="info-card">
            <h3>Sources ({filteredSources.length})</h3>
            {!filteredSources.length && <p>No evidence sources match. Search literature or run a cohort feasibility analysis to add sourced records.</p>}
            {filteredSources.map((source) => (
              <button type="button" className="info-card" key={source.id} onClick={() => { setSelectedSourceId(source.id); setSelectedClaimId(''); }} style={{ display: 'block', width: '100%', textAlign: 'left', marginBottom: 8 }}>
                <strong>{source.title || source.sourceId}</strong>
                <span style={{ display: 'block' }}>{source.sourceType} · {source.origin}</span>
              </button>
            ))}
          </div>
          <div className="info-card">
            <h3>Claims ({filteredClaims.length})</h3>
            {!filteredClaims.length && <p>No claims match this search.</p>}
            {filteredClaims.map((claim) => (
              <button type="button" className="info-card" key={claim.id} onClick={() => { setSelectedClaimId(claim.id); setSelectedSourceId(''); }} style={{ display: 'block', width: '100%', textAlign: 'left', marginBottom: 8 }}>
                <strong>{claim.claimText}</strong>
                <span style={{ display: 'block' }}>{claim.evidenceType || 'unclassified'} · {claim.verificationStatus} · {claim.evidenceGrade}</span>
              </button>
            ))}
          </div>
        </div>
        {selectedSource && (
          <article className="info-card" style={{ marginTop: 12 }}>
            <h3>{selectedSource.title || selectedSource.sourceId}</h3>
            <p><strong>Type:</strong> {selectedSource.sourceType}</p>
            <p><strong>Origin:</strong> {selectedSource.origin}</p>
            <p><strong>Reference:</strong> {selectedSource.reference || 'Not recorded'}</p>
            <p><strong>Source quality:</strong> {selectedSource.qualityStatus || 'unassessed'} · {selectedSource.qualityDescription || 'No appraisal recorded.'}</p>
            {selectedSource.lastVerified && <p><strong>Catalogue last verified:</strong> {selectedSource.lastVerified}</p>}
            <p><strong>Published:</strong> {selectedSource.publicationDate || 'Not recorded'} · <strong>Accessed:</strong> {displayDate(selectedSource.accessedAt)}</p>
            {selectedSource.sourceUrl && <a href={selectedSource.sourceUrl} target="_blank" rel="noreferrer">Open source</a>}
            <h4>Limitations</h4>
            <ul>{(selectedSource.limitations || []).map((item) => <li key={item}>{item}</li>)}</ul>
            <p>Related claims: {workspace.evidenceClaims.filter((claim) => (claim.supportingEvidenceIds || []).includes(selectedSource.sourceId) || (claim.contradictoryEvidenceIds || []).includes(selectedSource.sourceId)).map((claim) => claim.claimId).join(', ') || 'None'}</p>
            <p>Related reports: {workspace.reports.filter((report) => (report.relatedEvidenceIds || report.evidenceReferences || []).includes(selectedSource.sourceId)).map((report) => report.id).join(', ') || 'None'}</p>
          </article>
        )}
        {selectedClaim && (
          <article className="info-card" style={{ marginTop: 12 }}>
            <h3>Claim detail</h3>
            <p>{selectedClaim.claimText}</p>
            <p><strong>Origin:</strong> {selectedClaim.modelOrSourceOrigin}</p>
            <p><strong>Evidence type:</strong> {selectedClaim.evidenceType || 'unclassified'} · <strong>Context:</strong> {selectedClaim.context || 'Not stated'}</p>
            <p><strong>Evidence grade:</strong> {selectedClaim.evidenceGrade || 'unassessed'} · <strong>Review:</strong> {selectedClaim.reviewerStatus || 'not reviewed'} · <strong>Verification:</strong> {selectedClaim.verificationStatus}</p>
            <p className="fact-note">“Supporting” here means a source ID was linked to the claim; it is not an evidence-quality grade or independent validation.</p>
            <p><strong>Supporting source IDs:</strong> {(selectedClaim.supportingEvidenceIds || []).join(', ') || 'None'}</p>
            <p><strong>Contradictory source IDs:</strong> {(selectedClaim.contradictoryEvidenceIds || []).join(', ') || 'None recorded'}</p>
            {(selectedClaim.limitations || []).map((limitation) => <p className="fact-note" key={limitation}>{limitation}</p>)}
          </article>
        )}
        <form onSubmit={addClaim} className="info-card" style={{ display: 'grid', gap: 8, marginTop: 12 }}>
          <h3>Add a claim for review</h3>
          <select aria-label="Claim evidence type" value={claimType} onChange={(event) => setClaimType(event.target.value)}>
            <option value="extracted-finding">Extracted finding</option>
            <option value="measured-data">Measured data</option>
            <option value="hypothesis">Hypothesis</option>
            <option value="inference">Inference</option>
          </select>
          <textarea aria-label="Claim text" value={claimText} onChange={(event) => setClaimText(event.target.value)} required rows={3} placeholder="Enter a claim without overstating what the source establishes." />
          <label>
            Attach supporting sources
            <select
              aria-label="Supporting evidence sources"
              multiple
              value={claimSourceIds}
              onChange={(event) => setClaimSourceIds([...event.target.selectedOptions].map((option) => option.value))}
            >
              {workspace.evidenceSources.map((source) => <option key={source.id} value={source.sourceId}>{source.title || source.sourceId}</option>)}
            </select>
          </label>
          <label>
            Attach contradictory sources
            <select
              aria-label="Contradictory evidence sources"
              multiple
              value={contradictorySourceIds}
              onChange={(event) => setContradictorySourceIds([...event.target.selectedOptions].map((option) => option.value))}
            >
              {workspace.evidenceSources.map((source) => <option key={source.id} value={source.sourceId}>{source.title || source.sourceId}</option>)}
            </select>
          </label>
          <button type="submit" className="action-button">Add claim</button>
        </form>
        <button type="button" className="action-button" onClick={createReportFromEvidence} disabled={!workspace.evidenceSources.length && !workspace.evidenceClaims.length} style={{ marginTop: 12 }}>
          Create ledger review report
        </button>
      </Panel>

      <Panel
        title="Unified reports"
        subtitle="Reports use the shared envelope and preserve methods, inputs, findings, evidence, limitations, and provenance. Export is an exact copy of the stored report; PDF is produced by the browser's own print dialog, not a PDF engine."
        actions={selectedReport && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="action-button" type="button" onClick={() => exportReport('json')}>Export JSON</button>
            <button className="action-button" type="button" onClick={() => exportReport('markdown')}>Export Markdown</button>
            <button className="action-button" type="button" onClick={printSelectedReport}>Print / Save as PDF</button>
          </div>
        )}
      >
        {!workspace.reports.length ? <p>No reports have been generated in this workspace.</p> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 1fr) 3fr', gap: 12 }}>
            <div>
              {workspace.reports.map((report) => (
                <button type="button" className="info-card" key={report.id} onClick={() => setSelectedReportId(report.id)} style={{ display: 'block', width: '100%', textAlign: 'left', marginBottom: 8 }}>
                  <strong>{report.reportType}</strong><span style={{ display: 'block' }}>{displayDate(report.timestamp)}</span>
                </button>
              ))}
            </div>
            {selectedReport ? (
              <article className="info-card">
                <h3>{selectedReport.reportType}</h3>
                <p><strong>System:</strong> {selectedReport.systemId} · <strong>Status:</strong> {selectedReport.outputStatus}</p>
                <p><strong>Generated:</strong> {displayDate(selectedReport.timestamp)} · <strong>Validation:</strong> {selectedReport.validationStatus}</p>
                <h4>Methods and provenance</h4>
                <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(selectedReport.provenance || {}, null, 2)}</pre>
                <p><strong>Method:</strong> {selectedReport.reportType === 'cohort-feasibility' ? 'Criterion-based count over supplied workspace laboratory records; no unique-participant inference.' : 'Screened non-identifying literature retrieval; bibliographic records only.'}</p>
                <p><strong>Authorization context:</strong> {selectedReport.authorizationContext}</p>
                <h4>Inputs and evidence</h4>
                <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(selectedReport.inputSnapshot || {}, null, 2)}</pre>
                <p>Data sources: {(selectedReport.dataSourceReferences || []).join(', ') || 'None listed'}</p>
                <p>Evidence: {(selectedReport.evidenceReferences || []).join(', ') || 'None listed'}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(selectedReport.evidenceReferences || []).map((sourceId) => (
                    <button key={sourceId} type="button" className="action-button" onClick={() => openEvidence(sourceId)}>Review {sourceId}</button>
                  ))}
                  {(selectedReport.relatedEntityIds || []).map((entityId) => (
                    <button key={entityId} type="button" className="action-button" onClick={() => openGraph(entityId)}>Open graph entity {entityId}</button>
                  ))}
                </div>
                <h4>Findings and claims</h4>
                <pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify({ findings: selectedReport.findings, claims: selectedReport.claims }, null, 2)}</pre>
                <h4>Limitations and warnings</h4>
                <ul>{[...(selectedReport.limitations || []), ...(selectedReport.warnings || [])].map((item) => <li key={item}>{item}</li>)}</ul>
                <h4>Human review</h4>
                <p>{selectedReport.humanReview?.status || 'Not requested'}</p>
              </article>
            ) : <p>Select a report to inspect it.</p>}
          </div>
        )}
      </Panel>
    </>
  );
}

export default function ResearchIntelligenceWorkspace() {
  const appData = useAppData() || {};
  const [tab, setTab] = useState('research');
  const [focusSourceId, setFocusSourceId] = useState('');
  const [focusNodeId, setFocusNodeId] = useState('');
  const [focusReportId, setFocusReportId] = useState('');
  const workspace = appData.researchWorkspace || {
    graphNodes: [],
    graphEdges: [],
    evidenceSources: [],
    evidenceClaims: [],
    cohortConfigurations: [],
    cohortAnalyses: [],
    reports: [],
  };
  const save = appData.saveResearchWorkspaceRecord || (() => {});
  const openEvidence = (sourceId) => {
    setFocusSourceId(sourceId);
    setTab('evidence');
  };
  const openGraph = (nodeId) => {
    setFocusNodeId(nodeId);
    setTab('graph');
  };
  const openReport = (reportId) => {
    setFocusReportId(reportId);
    setTab('evidence');
  };

  return (
    <div style={{ maxWidth: 1440, margin: '0 auto', padding: 16 }}>
      <header style={{ marginBottom: 16 }}>
        <p className="auth-eyebrow">CURA MIND · RESEARCH INTELLIGENCE</p>
        <h1 className="page-title">Research Intelligence Workspaces</h1>
        <p className="page-subtitle">A shared workflow from research question to evidence, source-linked graph, measured local feasibility, and reviewable report.</p>
      </header>
      {!appData.dataHydrated && (
        <div className="notice-banner tone-border-info" role="status">Loading the account-owned research workspace…</div>
      )}
      {appData.dataSync?.status === 'offline' && (
        <div className="notice-banner tone-border-warn" role="status">Research workspace persistence is currently offline. Changes remain in the browser snapshot until sync resumes.</div>
      )}
      <nav aria-label="Research workspaces" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {TABS.map(([id, label]) => (
          <button key={id} type="button" className="action-button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      {tab === 'research' && <ResearchQuestion workspace={workspace} save={save} />}
      {tab === 'graph' && <KnowledgeGraphWorkspace workspace={workspace} save={save} openEvidence={openEvidence} focusNodeId={focusNodeId} />}
      {tab === 'cohort' && <CohortWorkbench appData={appData} workspace={workspace} save={save} openEvidence={openEvidence} openGraph={openGraph} openReport={openReport} />}
      {tab === 'platforms' && <CapabilityHub />}
      {tab === 'evidence' && <EvidenceReports workspace={workspace} save={save} focusSourceId={focusSourceId} focusReportId={focusReportId} openGraph={openGraph} openEvidence={openEvidence} />}
    </div>
  );
}
