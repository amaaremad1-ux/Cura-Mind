export const KNOWLEDGE_RELATION_TYPES = Object.freeze({
  ASSOCIATED_WITH: 'associated_with',
  TREATS: 'treats',
  MODIFIES: 'modifies',
  MEASURED_BY: 'measured_by',
  EVIDENCES: 'evidenced_by',
  MEMBER_OF: 'member_of',
});

function normalized(value) {
  return String(value ?? '').trim();
}

export function createKnowledgeNode(input = {}) {
  const id = normalized(input.id);
  const type = normalized(input.type);
  const label = normalized(input.label);
  if (!id || !type || !label) {
    return { valid: false, errors: ['Node id, type, and label are required'], node: null };
  }
  return {
    valid: true,
    errors: [],
    node: {
      id,
      type,
      label,
      sourceReferences: Array.isArray(input.sourceReferences)
        ? [...new Set(input.sourceReferences.filter(Boolean))]
        : [],
      metadata: input.metadata && typeof input.metadata === 'object' ? input.metadata : {},
    },
  };
}

export function createKnowledgeEdge(input = {}) {
  const fromId = normalized(input.fromId);
  const toId = normalized(input.toId);
  const relation = normalized(input.relation);
  if (!fromId || !toId || !relation) {
    return { valid: false, errors: ['Edge fromId, toId, and relation are required'], edge: null };
  }
  if (!normalized(input.sourceReference)) {
    return { valid: false, errors: ['A source reference is required for every relationship'], edge: null };
  }
  return {
    valid: true,
    errors: [],
    edge: {
      fromId,
      toId,
      relation,
      sourceReference: normalized(input.sourceReference),
      evidenceStatus: normalized(input.evidenceStatus) || 'source_linked',
      limitations: Array.isArray(input.limitations) ? [...input.limitations] : [],
    },
  };
}

export function searchKnowledgeGraph(nodes = [], edges = [], query = '') {
  const needle = normalized(query).toLowerCase();
  if (!needle) return { nodes: [], edges: [] };
  const matching = (Array.isArray(nodes) ? nodes : []).filter((node) =>
    `${node.label ?? ''} ${node.type ?? ''}`.toLowerCase().includes(needle),
  );
  const ids = new Set(matching.map((node) => node.id));
  const relatedEdges = (Array.isArray(edges) ? edges : []).filter(
    (edge) => ids.has(edge.fromId) || ids.has(edge.toId),
  );
  const expandedIds = new Set(ids);
  for (const edge of relatedEdges) {
    expandedIds.add(edge.fromId);
    expandedIds.add(edge.toId);
  }
  return {
    nodes: (Array.isArray(nodes) ? nodes : []).filter((node) => expandedIds.has(node.id)),
    edges: relatedEdges,
  };
}
