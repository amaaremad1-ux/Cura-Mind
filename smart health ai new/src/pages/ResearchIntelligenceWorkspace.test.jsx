import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../context/AppDataContext.jsx';
import ResearchIntelligenceWorkspace from './ResearchIntelligenceWorkspace.jsx';

function createStore(initial = null) {
  let snapshot = initial;
  return {
    mode: 'local',
    loadSnapshot: () => snapshot,
    saveSnapshot: (next) => {
      snapshot = JSON.parse(JSON.stringify(next));
      return true;
    },
    getSnapshot: () => snapshot,
  };
}

function renderWorkspace(store = createStore()) {
  return {
    store,
    ...render(
      <AppDataProvider store={store} authStatus="disabled">
        <ResearchIntelligenceWorkspace />
      </AppDataProvider>,
    ),
  };
}

describe('Research Intelligence workspaces', () => {
  it('creates persisted source-linked graph nodes and a reviewable report from a live result', async () => {
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        resultList: {
          result: [{
            id: '12345',
            pmid: '12345',
            title: 'A bibliographic record for a research topic',
            authorString: 'Researcher A',
            journalTitle: 'Research Journal',
            pubYear: '2024',
            doi: '10.1000/example',
            isOpenAccess: 'Y',
          }],
        },
      }),
    });
    vi.stubGlobal('fetch', fetch);
    const { store } = renderWorkspace();

    fireEvent.change(screen.getByRole('textbox', { name: 'Research question' }), {
      target: { value: 'type 2 diabetes outcomes' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search literature' }));

    expect(await screen.findByText('A bibliographic record for a research topic')).toBeInTheDocument();
    // Europe PMC and PubMed are both queried; the test mock only returns a
    // Europe PMC shape, so PubMed is reported unavailable without blocking the
    // live Europe PMC record.
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls.some(([url]) => String(url).includes('europepmc'))).toBe(true);
    expect(fetch.mock.calls.some(([url]) => String(url).includes('eutils'))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Link source in graph' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create report' }));

    await waitFor(() => {
      expect(store.getSnapshot().researchWorkspace.graphNodes).toHaveLength(2);
      expect(store.getSnapshot().researchWorkspace.graphEdges).toHaveLength(1);
      expect(store.getSnapshot().researchWorkspace.evidenceSources).toHaveLength(1);
      expect(store.getSnapshot().researchWorkspace.reports).toHaveLength(1);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Knowledge graph' }));
    expect(screen.getByRole('img', { name: 'Interactive research knowledge graph' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'citation: A bibliographic record for a research topic' }));
    expect(screen.getByText('Type: citation')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Review evidence' }));
    expect(screen.getByRole('heading', { name: 'Evidence Ledger' })).toBeInTheDocument();
    expect(screen.getAllByText('A bibliographic record for a research topic').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /literature-search-summary/i }));
    expect(screen.getByText(/Screened non-identifying literature retrieval/)).toBeInTheDocument();
  });

  it('builds a grouped cohort, persists the run, links evidence, and creates a report', async () => {
    const { store } = renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'Cohort workbench' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add criterion to group' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Group 1 criterion 1 field' }), {
      target: { value: 'value' },
    });
    const operator = screen.getByRole('combobox', { name: 'Group 1 criterion 1 operator' });
    expect(within(operator).getAllByRole('option').map((option) => option.value)).toEqual([
      'exists',
      'equals',
      'min',
      'max',
      'between',
    ]);
    fireEvent.change(operator, { target: { value: 'min' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Group 1 criterion 1 value' }), {
      target: { value: '100' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add AND/OR group' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Criteria group 2 logic' }), {
      target: { value: 'or' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Run feasibility' }));

    expect(await screen.findByText('Matching records')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create unified feasibility report' }));
    await waitFor(() => {
      expect(store.getSnapshot().researchWorkspace.cohortAnalyses).toHaveLength(1);
      expect(store.getSnapshot().researchWorkspace.evidenceClaims).toHaveLength(1);
      expect(store.getSnapshot().researchWorkspace.graphEdges).toHaveLength(1);
      expect(store.getSnapshot().researchWorkspace.reports).toHaveLength(1);
    });
  });

  it('filters the 30-platform map and provides an explicit empty graph state', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'Knowledge graph' }));
    expect(screen.getByText(/No graph entities yet/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Capability intelligence' }));
    expect(screen.getByText('30 of 30 platforms shown. CURA MIND does not claim affiliation or connectivity to proprietary products.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search capability matrix' }), {
      target: { value: 'MONAI' },
    });
    expect(screen.getByText('NVIDIA MONAI')).toBeInTheDocument();
    expect(screen.queryByText('Tempus AI / Tempus Lens')).not.toBeInTheDocument();
  });

  it('uses curated source links when the external literature service is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network unavailable')));
    const { store } = renderWorkspace();
    fireEvent.change(screen.getByRole('textbox', { name: 'Research question' }), {
      target: { value: 'diabetes research' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search literature' }));

    expect(await screen.findByText(/Literature search is unavailable/)).toBeInTheDocument();
    await waitFor(() => {
      expect(store.getSnapshot().researchWorkspace.evidenceSources.length).toBeGreaterThan(0);
    });
    expect(store.getSnapshot().researchWorkspace.evidenceSources[0].sourceType).toBe('curated-public-source');
  });
});
