/**
 * OMNI AI evidence layer.
 *
 * Two retrieval modes, both explicit about their limits:
 *
 *   1. A curated catalogue of authoritative publishers (WHO, CDC, NIH, NCBI,
 *      PubMed, FDA, EMA, MedlinePlus). These are source LINKS plus a scope
 *      note, not copied claims. The catalogue is the offline fallback.
 *   2. A live Europe PMC search (which indexes PubMed/MEDLINE). It is only
 *      attempted for non-identifying medical topics, and every failure falls
 *      back to the catalogue rather than inventing a citation.
 *
 * No patient data is ever placed in a literature query. No result is
 * presented as a diagnosis or as proof that a treatment works.
 */

const LAST_VERIFIED = '2026-11-18';

export const SOURCE_QUALITY = {
  guideline: {
    label: 'Official public-health / regulator source',
    weight: 3,
    note: 'Authoritative for the scope it publishes, but written for populations, not for one person.',
  },
  index: {
    label: 'Biomedical literature index',
    weight: 2,
    note: 'Indexing does not equal endorsement; study design and risk of bias must be appraised.',
  },
  reference: {
    label: 'Consumer health reference',
    weight: 1,
    note: 'Useful orientation, not a primary source and not a substitute for a guideline.',
  },
};

/**
 * Curated source catalogue. `topics` is used for lightweight relevance
 * matching; it is not a claim that the source answers every question on the
 * topic.
 */
export const AUTHORITATIVE_SOURCES = [
  {
    id: 'who-diabetes',
    publisher: 'World Health Organization (WHO)',
    title: 'Diabetes - fact sheet',
    url: 'https://www.who.int/news-room/fact-sheets/detail/diabetes',
    topics: ['diabetes', 'glucose', 'hba1c', 'epidemiology', 'readmission', 'metabolic'],
    quality: 'guideline',
    date: 'Living fact sheet; check the source for its latest update.',
    limitation: 'Global public-health summary. It does not provide individual risk or treatment decisions.',
  },
  {
    id: 'cdc-diabetes',
    publisher: 'US Centers for Disease Control and Prevention (CDC)',
    title: 'Diabetes basics',
    url: 'https://www.cdc.gov/diabetes/about/index.html',
    topics: ['diabetes', 'glucose', 'hba1c', 'nutrition', 'prevention', 'readmission'],
    quality: 'guideline',
    date: 'Living web resource; check the source for its latest review date.',
    limitation: 'US public-health guidance. Screening thresholds and coverage differ by country.',
  },
  {
    id: 'niddk-diabetes',
    publisher: 'US National Institute of Diabetes and Digestive and Kidney Diseases (NIDDK/NIH)',
    title: 'Diabetes overview',
    url: 'https://www.niddk.nih.gov/health-information/diabetes',
    topics: ['diabetes', 'glucose', 'hba1c', 'kidney', 'liver', 'metabolic'],
    quality: 'guideline',
    date: 'Living web resource; check the source for its latest review date.',
    limitation: 'Patient-education material from one national institute; not a systematic review.',
  },
  {
    id: 'medlineplus-diabetes',
    publisher: 'US National Library of Medicine - MedlinePlus',
    title: 'Diabetes',
    url: 'https://medlineplus.gov/diabetes.html',
    topics: ['diabetes', 'glucose', 'hba1c', 'nutrition', 'drugs', 'labs'],
    quality: 'reference',
    date: 'Living consumer-health resource; check the source for its latest review date.',
    limitation: 'Plain-language orientation. Prefer the primary guideline or systematic review for decisions.',
  },
  {
    id: 'pubmed',
    publisher: 'US National Library of Medicine - PubMed',
    title: 'PubMed biomedical literature database',
    url: 'https://pubmed.ncbi.nlm.nih.gov/',
    topics: ['research', 'literature', 'evidence', 'study', 'trial', 'biomarker', 'genetics', 'infection'],
    quality: 'index',
    date: 'Continuously updated index; individual records carry their own publication dates.',
    limitation: 'A search result is not a validated answer. Appraise design, sample size, bias and applicability.',
  },
  {
    id: 'ncbi',
    publisher: 'National Center for Biotechnology Information (NCBI)',
    title: 'NCBI databases and literature resources',
    url: 'https://www.ncbi.nlm.nih.gov/',
    topics: ['genetics', 'genomics', 'variants', 'microbiology', 'biomarker', 'literature'],
    quality: 'index',
    date: 'Continuously updated databases; each record carries its own version/date.',
    limitation: 'Database annotations vary in curation level; variant interpretation requires clinical genetics review.',
  },
  {
    id: 'fda',
    publisher: 'US Food and Drug Administration (FDA)',
    title: 'FDA: drugs, devices and diagnostic guidance',
    url: 'https://www.fda.gov/',
    topics: ['drugs', 'devices', 'diagnostics', 'regulation', 'safety', 'labels', 'interactions'],
    quality: 'guideline',
    date: 'Living regulator resource; product-specific dates appear on each label or clearance record.',
    limitation: 'Regulatory status is jurisdiction-specific and does not establish clinical superiority.',
  },
  {
    id: 'ema',
    publisher: 'European Medicines Agency (EMA)',
    title: 'EMA: medicines and regulatory information',
    url: 'https://www.ema.europa.eu/en',
    topics: ['drugs', 'safety', 'labels', 'interactions', 'regulation', 'trials'],
    quality: 'guideline',
    date: 'Living regulator resource; product-specific dates appear on each assessment report.',
    limitation: 'EU regulatory information; availability and labelling differ from other regions.',
  },
  {
    id: 'who-guidelines',
    publisher: 'World Health Organization (WHO)',
    title: 'WHO guidelines and publications',
    url: 'https://www.who.int/publications/i',
    topics: ['guideline', 'infection', 'tuberculosis', 'vaccines', 'antimicrobial', 'public health'],
    quality: 'guideline',
    date: 'Each guideline carries its own publication/update date on the source page.',
    limitation: 'Guidelines target health systems and populations; local resistance and resources modify applicability.',
  },
  {
    id: 'cdc-infection',
    publisher: 'US Centers for Disease Control and Prevention (CDC)',
    title: 'CDC: infection prevention and control',
    url: 'https://www.cdc.gov/infection-control/',
    topics: ['infection', 'exposure', 'rabies', 'tetanus', 'antimicrobial', 'public health'],
    quality: 'guideline',
    date: 'Living web resource; check the source for its latest review date.',
    limitation: 'US-specific recommendations. Exposure management is time-critical and requires local clinical advice.',
  },
  {
    id: 'nice',
    publisher: 'UK National Institute for Health and Care Excellence (NICE)',
    title: 'NICE guidance',
    url: 'https://www.nice.org.uk/guidance',
    topics: ['guideline', 'liver', 'fibrosis', 'diabetes', 'cardiovascular', 'risk', 'diagnostics'],
    quality: 'guideline',
    date: 'Each guideline carries its own publication/update date on the source page.',
    limitation: 'UK health-system guidance; cost-effectiveness and pathway assumptions may not transfer.',
  },
  {
    id: 'uspstf',
    publisher: 'US Preventive Services Task Force (USPSTF)',
    title: 'USPSTF recommendations',
    url: 'https://www.uspreventiveservicestaskforce.org/uspstf/',
    topics: ['screening', 'prevention', 'cardiovascular', 'diabetes', 'cancer', 'guideline'],
    quality: 'guideline',
    date: 'Each recommendation carries its own grade and date on the source page.',
    limitation: 'Screening recommendations for asymptomatic populations; not individual diagnostic advice.',
  },
];

function tokens(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

/** Lightweight lexical relevance; deterministic and explainable. */
export function searchAuthoritativeSources(query, { limit = 4 } = {}) {
  const q = tokens(query);
  const scored = AUTHORITATIVE_SOURCES.map((source) => {
    const haystack = `${source.title} ${source.publisher} ${source.topics.join(' ')}`.toLowerCase();
    const hits = q.filter((t) => haystack.includes(t));
    return { source, score: hits.length, matched: hits };
  })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);

  const chosen = (scored.length ? scored : AUTHORITATIVE_SOURCES.slice(0, 3).map((source) => ({ source, score: 0, matched: [] })))
    .slice(0, limit)
    .map(({ source, matched }) => ({
      ...source,
      qualityLabel: SOURCE_QUALITY[source.quality]?.label ?? source.quality,
      qualityNote: SOURCE_QUALITY[source.quality]?.note ?? '',
      matchedTerms: matched,
      lastVerified: LAST_VERIFIED,
    }));

  return {
    status: 'curated-source-links',
    note:
      'These are official source links selected by topic. They are not quoted answers and were not fetched during this turn.',
    sources: chosen,
  };
}

/**
 * Live literature search through Europe PMC, which indexes PubMed/MEDLINE.
 * Returns a structured citation list or an explicit failure. The caller must
 * pass a query that has already been screened by safeLiteratureQuery().
 */
export async function searchEuropePmc(query, {
  limit = 6,
  timeoutMs = 9000,
  signal: callerSignal,
} = {}) {
  const safeLimit = Math.max(1, Math.min(10, Number(limit) || 6));
  if (callerSignal?.aborted) {
    return {
      status: 'cancelled',
      provider: 'Europe PMC',
      query,
      citations: [],
      error: 'Literature search was cancelled before it started.',
      note: 'No citation was invented.',
    };
  }
  const endpoint =
    'https://www.ebi.ac.uk/europepmc/webservices/rest/search?' +
    `query=${encodeURIComponent(query)}&format=json&pageSize=${safeLimit}&resultType=lite`;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const abortFromCaller = () => controller?.abort();
  callerSignal?.addEventListener('abort', abortFromCaller, { once: true });

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });
    if (!res.ok) throw new Error(`Europe PMC returned HTTP ${res.status}`);
    const data = await res.json();
    const results = Array.isArray(data?.resultList?.result) ? data.resultList.result : [];
    const citations = results.map((r) => ({
      id: r.id ?? r.pmid ?? r.doi ?? r.title,
      title: r.title ?? 'Title not available',
      authors: r.authorString ?? 'Authors not listed',
      journal: r.journalTitle ?? r.bookOrReportDetails?.publisher ?? 'Journal not listed',
      year: r.pubYear ?? null,
      doi: r.doi ?? null,
      pmid: r.pmid ?? null,
      citations: Number.isFinite(Number(r.citedByCount)) ? Number(r.citedByCount) : null,
      openAccess: r.isOpenAccess === 'Y',
      url: r.pmid
        ? `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/`
        : r.doi
          ? `https://doi.org/${r.doi}`
          : 'https://europepmc.org/',
      source: 'Europe PMC (PubMed/MEDLINE index)',
      sourceQuality: 'Biomedical literature record - appraise design and bias',
    }));
    return {
      status: citations.length ? 'live' : 'no-results',
      provider: 'Europe PMC',
      query,
      retrievedAt: new Date().toISOString(),
      citations,
      note: citations.length
        ? 'Live index results. A citation is not proof of efficacy or applicability to any individual.'
        : 'The index returned no records for this query. Try a broader medical topic.',
    };
  } catch (error) {
    if (callerSignal?.aborted) {
      return {
        status: 'cancelled',
        provider: 'Europe PMC',
        query,
        citations: [],
        error: 'Literature search was cancelled.',
        note: 'No citation was invented.',
      };
    }
    return {
      status: 'unavailable',
      provider: 'Europe PMC',
      query,
      citations: [],
      error: error?.name === 'AbortError' ? 'Literature search timed out.' : 'Literature search is unavailable from this browser session.',
      note: 'No citation was invented. Curated official source links are shown instead.',
    };
  } finally {
    if (timer) clearTimeout(timer);
    callerSignal?.removeEventListener('abort', abortFromCaller);
  }
}
