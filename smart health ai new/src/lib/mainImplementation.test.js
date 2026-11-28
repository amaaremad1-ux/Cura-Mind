import { describe, expect, it } from 'vitest';
import {
  CAPABILITY_STATUS,
  PLATFORM_CAPABILITY_MATRIX,
  summarizeCapabilityMatrix,
} from './platformCapabilityMatrix.js';
import {
  createKnowledgeEdge,
  createKnowledgeNode,
  searchKnowledgeGraph,
} from './researchKnowledgeGraph.js';
import {
  COHORT_CRITERION_OPERATORS,
  createCohortCriterion,
  assessCohortFeasibility,
} from './cohortFeasibility.js';

describe('30-platform capability inventory', () => {
  it('contains the complete 30 rows with honest status labels', () => {
    expect(PLATFORM_CAPABILITY_MATRIX).toHaveLength(30);
    expect(
      PLATFORM_CAPABILITY_MATRIX.every((row) =>
        Object.values(CAPABILITY_STATUS).includes(row.status),
      ),
    ).toBe(true);
  });

  it('summarizes statuses without inventing implementation counts', () => {
    const summary = summarizeCapabilityMatrix();
    expect(summary.total).toBe(30);
    expect(
      Object.values(summary.counts).reduce((total, count) => total + count, 0),
    ).toBe(30);
  });
});

describe('research knowledge graph', () => {
  it('requires nodes and source-linked edges', () => {
    expect(createKnowledgeNode({ id: 'd1', type: 'disease' }).valid).toBe(false);
    expect(createKnowledgeEdge({ fromId: 'd1', toId: 'g1', relation: 'associated_with' }).valid).toBe(false);
  });

  it('searches a node and returns its source-linked neighbors', () => {
    const disease = createKnowledgeNode({
      id: 'd1',
      type: 'disease',
      label: 'Diabetes',
      sourceReferences: ['source-1'],
    }).node;
    const biomarker = createKnowledgeNode({
      id: 'b1',
      type: 'biomarker',
      label: 'HbA1c',
    }).node;
    const edge = createKnowledgeEdge({
      fromId: 'd1',
      toId: 'b1',
      relation: 'measured_by',
      sourceReference: 'source-1',
    }).edge;

    const result = searchKnowledgeGraph([disease, biomarker], [edge], 'diabetes');
    expect(result.nodes.map((node) => node.id)).toEqual(['d1', 'b1']);
    expect(result.edges).toHaveLength(1);
  });
});

describe('cohort feasibility', () => {
  it('measures a supplied in-memory dataset only', () => {
    const age = createCohortCriterion({
      field: 'age',
      operator: COHORT_CRITERION_OPERATORS.BETWEEN,
      value: [40, 60],
    }).criterion;
    const result = assessCohortFeasibility(
      [
        { age: 45, sex: 'female' },
        { age: 70, sex: 'male' },
        { age: 52, sex: 'female' },
      ],
      [age],
    );

    expect(result.datasetAvailable).toBe(true);
    expect(result.estimatedSize).toBe(2);
    expect(result.estimatedSizeBasis).toMatch(/supplied in-memory/i);
  });

  it('does not claim a count for an unavailable dataset', () => {
    const result = assessCohortFeasibility([], []);
    expect(result.datasetAvailable).toBe(false);
    expect(result.estimatedSize).toBeNull();
  });

  it('applies OR within groups and AND across groups with exclusion explanations', () => {
    const result = assessCohortFeasibility(
      [
        { age: 24, sex: 'female' },
        { age: 46, sex: 'male' },
        { age: 72, sex: 'female' },
      ],
      {
        groups: [
          {
            operator: 'or',
            criteria: [
              { field: 'age', operator: 'max', value: 30, label: 'Age ≤ 30' },
              { field: 'sex', operator: 'equals', value: 'male', label: 'Sex is male' },
            ],
          },
          {
            operator: 'and',
            criteria: [{ field: 'sex', operator: 'equals', value: 'female', label: 'Sex is female' }],
          },
        ],
      },
    );

    expect(result.matchedCount).toBe(1);
    expect(result.excludedCount).toBe(2);
    expect(result.exclusionReasons.length).toBeGreaterThan(0);
  });

  it('blocks counts for invalid criteria rather than silently treating them as a match', () => {
    const result = assessCohortFeasibility(
      [{ age: 30 }],
      [{ field: 'age', operator: 'contains', value: '3' }],
    );
    expect(result.invalidCriteria).toEqual(['Unsupported criterion operator']);
    expect(result.matchedCount).toBeNull();
    expect(result.estimatedSize).toBeNull();
    expect(result.dataQualityWarnings).toContain('Unsupported criterion operator');
  });
});
