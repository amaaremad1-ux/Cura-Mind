/**
 * Literature intelligence.
 *
 * Two real public biomedical indexes are queried:
 *
 *   - Europe PMC REST (which indexes PubMed/MEDLINE)
 *   - NCBI PubMed E-utilities (esearch + esummary)
 *
 * Results are bibliographic metadata only. Nothing in this module reads a full
 * text, grades a study, or converts a citation into a clinical claim. Provider
 * failures are isolated: a working provider is still shown, and a failed
 * provider is reported with its error instead of being replaced by an invented
 * citation.
 */

import { searchEuropePmc } from './omni/omniEvidence.js';

const NCBI_EUTILS = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const DEFAULT_TIMEOUT_MS = 9000;

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function safeLimit(limit, max = 10) {
  const parsed = Number(limit);
  return Number.isFinite(parsed) ? Math.max(1, Math.min(max, Math.trunc(parsed))) : 6;
}

function normalizeDoi(doi) {
  const value = text(doi);
  return value
    ? value.toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '')
    : null;
}

function normalizeTitle(title) {
  return (text(title) || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeYear(value) {
  const match = String(value ?? '').match(/\b(18|19|20)\d{2}\b/);
  return match ? match[0] : null;
}

function parseAuthors(authors) {
  if (!Array.isArray(authors)) return 'Authors not listed';
  const names = authors
    .map((author) => (typeof author === 'string' ? author : author?.name))
    .filter((name) => typeof name === 'string' && name.trim());
  return names.length ? names.join(', ') : 'Authors not listed';
}

function addUnique(list, value) {
  if (!value) return list;
  return list.includes(value) ? list : [...list, value];
}

function mergeCitation(primary, secondary) {
  const merged = { ...primary };
  for (const [key, value] of Object.entries(secondary)) {
    if (key === 'sources' || key === 'providers') continue;
    if ((merged[key] === null || merged[key] === undefined || merged[key] === '') && value != null) {
      merged[key] = value;
    }
  }
  const sources = [...new Set([
    ...(primary.sources || [primary.source].filter(Boolean)),
    ...(secondary.sources || [secondary.source].filter(Boolean)),
  ])];
  const providers = [...new Set([
    ...(primary.providers || []),
    ...(secondary.providers || []),
  ])];
  merged.sources = sources;
  merged.providers = providers;
  merged.mergedFrom = sources.length;
  return merged;
}

/**
 * Deduplicate citations by PMID, then DOI, then normalised title + year.
 * The first occurrence is kept; missing fields are filled from later records.
 * Every removed duplicate is returned so the caller can report the count.
 */
export function dedupeCitations(citations = []) {
  const list = (Array.isArray(citations) ? citations : []).filter(
    (citation) => citation && typeof citation === 'object',
  );
  const byPmid = new Map();
  const byDoi = new Map();
  const byTitle = new Map();
  const unique = [];
  const removed = [];

  for (const citation of list) {
    const pmid = text(citation.pmid);
    const doi = normalizeDoi(citation.doi);
    const titleKey = normalizeTitle(citation.title);
    const year = normalizeYear(citation.year ?? citation.publicationDate);
    const titleYearKey = titleKey ? `${titleKey}|${year ?? ''}` : null;

    let index;
    if (pmid && byPmid.has(pmid)) index = byPmid.get(pmid);
    if (index === undefined && doi && byDoi.has(doi)) index = byDoi.get(doi);
    if (index === undefined && titleYearKey && byTitle.has(titleYearKey)) {
      index = byTitle.get(titleYearKey);
    }

    if (index !== undefined) {
      unique[index] = mergeCitation(unique[index], citation);
      removed.push(citation);
      const merged = unique[index];
      if (merged.pmid) byPmid.set(merged.pmid, index);
      if (normalizeDoi(merged.doi)) byDoi.set(normalizeDoi(merged.doi), index);
      const mergedTitle = normalizeTitle(merged.title);
      const mergedYear = normalizeYear(merged.year ?? merged.publicationDate);
      if (mergedTitle) byTitle.set(`${mergedTitle}|${mergedYear ?? ''}`, index);
      continue;
    }

    unique.push({ ...citation });
    const newIndex = unique.length - 1;
    if (pmid) byPmid.set(pmid, newIndex);
    if (doi) byDoi.set(doi, newIndex);
    if (titleYearKey) byTitle.set(titleYearKey, newIndex);
  }

  return {
    citations: unique,
    removed,
    duplicatesRemoved: removed.length,
    method: 'PMID, then DOI, then normalised title + publication year',
  };
}

function abortResult(provider, query, error) {
  return {
    status: 'cancelled',
    provider,
    query,
    citations: [],
    error,
    note: 'No citation was invented.',
  };
}

/**
 * Search PubMed through NCBI E-utilities (esearch then esummary).
 *
 * `fetchImpl` is injectable for tests. A caller `signal` and an internal
 * timeout both abort the request. Failure is explicit and returns no records.
 */
export async function searchPubMed(query, {
  limit = 6,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal: callerSignal,
  fetchImpl = globalThis.fetch,
} = {}) {
  const provider = 'PubMed (NCBI E-utilities)';
  if (typeof fetchImpl !== 'function') {
    return {
      status: 'unavailable',
      provider,
      query,
      citations: [],
      error: 'No HTTP client is available in this environment.',
      note: 'No citation was invented.',
    };
  }
  if (callerSignal?.aborted) {
    return abortResult(provider, query, 'Literature search was cancelled before it started.');
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const abortFromCaller = () => controller?.abort();
  callerSignal?.addEventListener('abort', abortFromCaller, { once: true });

  try {
    const retmax = safeLimit(limit);
    const searchUrl =
      `${NCBI_EUTILS}/esearch.fcgi?db=pubmed&retmode=json&retmax=${retmax}` +
      `&sort=relevance&tool=CURA-MIND&term=${encodeURIComponent(query)}`;
    const searchResponse = await fetchImpl(searchUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });
    if (!searchResponse.ok) throw new Error(`PubMed search returned HTTP ${searchResponse.status}`);
    const searchData = await searchResponse.json();
    const searchResult = searchData?.esearchresult;
    if (!searchResult || !Array.isArray(searchResult.idlist)) {
      throw new Error('PubMed search returned an unsupported response shape.');
    }
    const ids = searchResult.idlist.filter((id) => typeof id === 'string' && id.trim()).slice(0, retmax);
    if (!ids.length) {
      return {
        status: 'no-results',
        provider,
        query,
        retrievedAt: new Date().toISOString(),
        citations: [],
        note: 'PubMed returned no records for this query.',
      };
    }

    const summaryUrl =
      `${NCBI_EUTILS}/esummary.fcgi?db=pubmed&retmode=json&tool=CURA-MIND` +
      `&id=${encodeURIComponent(ids.join(','))}`;
    const summaryResponse = await fetchImpl(summaryUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });
    if (!summaryResponse.ok) throw new Error(`PubMed summary returned HTTP ${summaryResponse.status}`);
    const summaryData = await summaryResponse.json();
    const summaries = summaryData?.result;
    if (!summaries || typeof summaries !== 'object') {
      throw new Error('PubMed summary returned an unsupported response shape.');
    }

    const citations = ids.flatMap((id) => {
      const item = summaries[id];
      if (!item || typeof item !== 'object') return [];
      const articleIds = Array.isArray(item.articleids) ? item.articleids : [];
      const doi =
        articleIds.find((entry) => String(entry?.idtype).toLowerCase() === 'doi')?.value ||
        (String(item.elocationid || '').toLowerCase().startsWith('doi:')
          ? item.elocationid.replace(/^doi:\s*/i, '')
          : null);
      return [{
        id: id,
        pmid: id,
        doi: normalizeDoi(doi),
        title: text(item.title) || 'Title not available',
        authors: parseAuthors(item.authors),
        journal: text(item.fulljournalname) || text(item.source) || 'Journal not listed',
        year: normalizeYear(item.pubdate ?? item.sortpubdate),
        publicationDate: text(item.pubdate),
        url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
        source: provider,
        providers: [provider],
        sourceQuality: 'Biomedical literature record - appraise design and bias',
        limitation: 'Bibliographic record only; study design and applicability require appraisal.',
      }];
    });

    return {
      status: citations.length ? 'live' : 'no-results',
      provider,
      query,
      retrievedAt: new Date().toISOString(),
      citations,
      note: citations.length
        ? 'Live PubMed records. A citation is not proof of efficacy or applicability to any individual.'
        : 'PubMed returned identifiers but no usable summaries.',
    };
  } catch (error) {
    if (callerSignal?.aborted) {
      return abortResult(provider, query, 'Literature search was cancelled.');
    }
    return {
      status: 'unavailable',
      provider,
      query,
      citations: [],
      error:
        error?.name === 'AbortError'
          ? 'PubMed search timed out.'
          : 'PubMed is unavailable from this environment.',
      note: 'No citation was invented.',
    };
  } finally {
    if (timer) clearTimeout(timer);
    callerSignal?.removeEventListener('abort', abortFromCaller);
  }
}

/**
 * Query both indexes, isolate failures, and deduplicate.
 *
 * `providers` can be supplied for tests or to add another compatible adapter.
 * Each provider must return { status, citations, provider?, error? }.
 */
export async function searchLiterature(query, {
  limit = 8,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal,
  providers,
} = {}) {
  const adapters = Array.isArray(providers) && providers.length
    ? providers
    : [
        { name: 'Europe PMC', search: (value, options) => searchEuropePmc(value, options) },
        { name: 'PubMed', search: (value, options) => searchPubMed(value, options) },
      ];

  const settled = await Promise.allSettled(
    adapters.map((adapter) => adapter.search(query, { limit, timeoutMs, signal })),
  );

  if (signal?.aborted) {
    return {
      status: 'cancelled',
      query,
      citations: [],
      providers: [],
      duplicatesRemoved: 0,
      note: 'Literature search was cancelled. No citation was invented.',
    };
  }

  const providerStatus = settled.map((result, index) => {
    const name = adapters[index].name || `Provider ${index + 1}`;
    if (result.status === 'rejected') {
      return {
        provider: name,
        status: 'unavailable',
        count: 0,
        error: 'The provider failed before returning a structured response.',
      };
    }
    const value = result.value && typeof result.value === 'object' ? result.value : {};
    return {
      provider: value.provider || name,
      status: value.status || 'unavailable',
      count: Array.isArray(value.citations) ? value.citations.length : 0,
      error: value.error || null,
    };
  });

  const collected = settled.flatMap((result, index) => {
    if (result.status !== 'fulfilled') return [];
    const citations = Array.isArray(result.value?.citations) ? result.value.citations : [];
    const providerName = result.value?.provider || adapters[index].name;
    return citations.map((citation) => ({
      ...citation,
      providers: [...new Set([...(citation.providers || []), providerName])],
    }));
  });
  const deduped = dedupeCitations(collected);

  const anyLive = providerStatus.some((item) => item.status === 'live');
  const anyNoResults = providerStatus.some((item) => item.status === 'no-results');
  const allUnavailable = providerStatus.every((item) => item.status === 'unavailable');
  const status = deduped.citations.length
    ? 'live'
    : allUnavailable
      ? 'unavailable'
      : anyNoResults || anyLive
        ? 'no-results'
        : 'unavailable';

  return {
    status,
    query,
    retrievedAt: new Date().toISOString(),
    citations: deduped.citations,
    providers: providerStatus,
    duplicatesRemoved: deduped.duplicatesRemoved,
    dedupeMethod: deduped.method,
    note:
      status === 'live'
        ? 'Live bibliographic records from the available public indexes. Deduplicated by identifier; a citation is not evidence of efficacy.'
        : status === 'no-results'
          ? 'The available indexes returned no records for this query.'
          : 'No literature index was reachable; no citation was invented and no curated result is presented as live.',
  };
}
