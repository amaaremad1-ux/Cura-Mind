import { describe, expect, it, vi } from 'vitest';
import {
  dedupeCitations,
  searchLiterature,
  searchPubMed,
} from './literatureIntelligence.js';

function pubMedFetch({ ids = ['111', '222'], summaries = {} } = {}) {
  return vi.fn(async (url) => {
    if (String(url).includes('esearch.fcgi')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ esearchresult: { idlist: ids } }),
      };
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({
        result: {
          uids: ids,
          ...summaries,
        },
      }),
    };
  });
}

describe('PubMed adapter', () => {
  it('maps NCBI summaries into the shared citation shape without inventing fields', async () => {
    const fetchImpl = pubMedFetch({
      ids: ['111'],
      summaries: {
        111: {
          uid: '111',
          title: 'A real bibliographic title',
          pubdate: '2024 Mar 12',
          source: 'J Test Med',
          fulljournalname: 'Journal of Test Medicine',
          authors: [{ name: 'Ada Lovelace' }, { name: 'Grace Hopper' }],
          articleids: [
            { idtype: 'pubmed', value: '111' },
            { idtype: 'doi', value: '10.1000/ABC' },
          ],
        },
      },
    });

    const result = await searchPubMed('type 2 diabetes outcomes', { fetchImpl });

    expect(result.status).toBe('live');
    expect(result.citations).toEqual([
      expect.objectContaining({
        pmid: '111',
        doi: '10.1000/abc',
        title: 'A real bibliographic title',
        authors: 'Ada Lovelace, Grace Hopper',
        journal: 'Journal of Test Medicine',
        year: '2024',
        url: 'https://pubmed.ncbi.nlm.nih.gov/111/',
        source: 'PubMed (NCBI E-utilities)',
      }),
    ]);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('returns an explicit no-results state for an empty id list', async () => {
    const result = await searchPubMed('unlikely query', {
      fetchImpl: pubMedFetch({ ids: [] }),
    });

    expect(result.status).toBe('no-results');
    expect(result.citations).toEqual([]);
  });

  it('reports an unavailable provider instead of fabricating a citation', async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    const result = await searchPubMed('public biomedical topic', { fetchImpl });

    expect(result.status).toBe('unavailable');
    expect(result.citations).toEqual([]);
    expect(result.error).toMatch(/PubMed/);
  });

  it('honours cancellation before issuing a request', async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchImpl = vi.fn();
    const result = await searchPubMed('query', { fetchImpl, signal: controller.signal });

    expect(result.status).toBe('cancelled');
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('citation deduplication', () => {
  it('deduplicates by PMID, then DOI, then title and year', () => {
    const { citations, duplicatesRemoved } = dedupeCitations([
      { id: 'a', pmid: '1', doi: '10.1/x', title: 'Same paper', year: '2024', source: 'Europe PMC' },
      { id: 'b', pmid: '1', doi: null, title: 'Same paper', year: '2024', journal: 'Journal A', source: 'PubMed' },
      { id: 'c', pmid: null, doi: '10.1/X', title: 'Different title casing', year: '2024', source: 'Other' },
      { id: 'd', pmid: null, doi: null, title: 'Same paper!', year: '2024', abstract: 'Present only here', source: 'Third' },
      { id: 'e', pmid: null, doi: null, title: 'Same paper', year: '2025', source: 'Another year' },
    ]);

    expect(citations).toHaveLength(2);
    expect(duplicatesRemoved).toBe(3);
    expect(citations[0].journal).toBe('Journal A');
    expect(citations[0].abstract).toBe('Present only here');
    expect(citations[0].sources).toEqual(
      expect.arrayContaining(['Europe PMC', 'PubMed', 'Other', 'Third']),
    );
    expect(citations[1].year).toBe('2025');
  });
});

describe('dual-index literature search', () => {
  it('merges live providers and reports duplicate removal', async () => {
    const result = await searchLiterature('hba1c cardiovascular outcomes', {
      providers: [
        {
          name: 'Europe PMC',
          search: async () => ({
            status: 'live',
            provider: 'Europe PMC',
            citations: [{ id: 'a', pmid: '9', title: 'Shared record', year: '2024', source: 'Europe PMC' }],
          }),
        },
        {
          name: 'PubMed',
          search: async () => ({
            status: 'live',
            provider: 'PubMed',
            citations: [{ id: '9', pmid: '9', title: 'Shared record', year: '2024', journal: 'Journal B', source: 'PubMed' }],
          }),
        },
      ],
    });

    expect(result.status).toBe('live');
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0].journal).toBe('Journal B');
    expect(result.duplicatesRemoved).toBe(1);
    expect(result.providers).toEqual([
      expect.objectContaining({ provider: 'Europe PMC', status: 'live', count: 1 }),
      expect.objectContaining({ provider: 'PubMed', status: 'live', count: 1 }),
    ]);
  });

  it('keeps a working provider when the other fails', async () => {
    const result = await searchLiterature('public topic', {
      providers: [
        {
          name: 'Europe PMC',
          search: async () => ({
            status: 'live',
            citations: [{ id: 'a', title: 'Available record', source: 'Europe PMC' }],
          }),
        },
        {
          name: 'PubMed',
          search: async () => {
            throw new Error('network down');
          },
        },
      ],
    });

    expect(result.status).toBe('live');
    expect(result.citations).toHaveLength(1);
    expect(result.providers[1]).toMatchObject({
      provider: 'PubMed',
      status: 'unavailable',
      count: 0,
    });
  });

  it('returns unavailable only when every provider fails', async () => {
    const fail = async () => ({ status: 'unavailable', citations: [], error: 'offline' });
    const result = await searchLiterature('query', {
      providers: [
        { name: 'Europe PMC', search: fail },
        { name: 'PubMed', search: fail },
      ],
    });

    expect(result.status).toBe('unavailable');
    expect(result.citations).toEqual([]);
  });

  it('returns a distinct cancelled state', async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await searchLiterature('query', {
      signal: controller.signal,
      providers: [{ name: 'A', search: async () => ({ status: 'live', citations: [] }) }],
    });

    expect(result.status).toBe('cancelled');
    expect(result.citations).toEqual([]);
  });
});
