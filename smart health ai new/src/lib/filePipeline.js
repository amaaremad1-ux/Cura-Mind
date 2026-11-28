/**
 * Medical file upload → analysis pipeline (#3).
 *
 *   UPLOAD → VALIDATE → STORE → PROCESS → EXTRACT → HUMAN REVIEW → IMPORT
 *
 * Extraction is local and deterministic: delimited text and JSON are parsed
 * as structured data, while PDFs are read with PDF.js text-layer extraction.
 * Scanned-page/image OCR is not implemented. Extracted clinical candidates
 * remain pending human review; no model-generated values are produced.
 */
import { normalizeLabObservation } from './labIntelligence.js';
import { parseDicomJsonMetadata } from './dicomMetadata.js';
import { extractMedicalDocument } from './medicalDocumentParser.js';
import { extractPdfTextPages } from './pdfTextExtractor.js';

export const ACCEPTED_EXTENSIONS = [
  'pdf',
  'png',
  'jpg',
  'jpeg',
  'csv',
  'txt',
  'json',
  'vcf',
  'edf',
  'hea',
  'dat',
];

export const ACCEPTED_MIME = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'text/csv',
  'text/plain',
  'application/json',
];

export const MAX_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const NO_EXTRACTION_MESSAGE =
  'No parser is configured for this format. The file was stored; no structured values were extracted.';

export const FILE_CATEGORIES = [
  'Blood Test',
  'Medical Report',
  'Imaging Report',
  'Prescription',
  'DNA / Genetic Report',
  'Other',
];

export const FILE_STATUSES = [
  'idle',
  'uploading',
  'processing',
  'analyzing',
  'processed',
  'error',
];

export function extensionOf(filename) {
  const m = String(filename).toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

export function isTextType(ext) {
  return ext === 'csv' || ext === 'txt' || ext === 'json' || ext === 'vcf' || ext === 'hea';
}

/** Type + size validation. Returns { ok, reason }. */
export function validateFile(file) {
  const ext = extensionOf(file.name);
  if (!ACCEPTED_EXTENSIONS.includes(ext)) {
    return {
      ok: false,
      reason: `Unsupported file type ".${ext || '?'}". Accepted: ${ACCEPTED_EXTENSIONS.join(', ')}.`,
    };
  }
  if (file.size > MAX_SIZE_BYTES) {
    return { ok: false, reason: 'File exceeds the 10 MB prototype limit.' };
  }
  if (file.size === 0) {
    return { ok: false, reason: 'File is empty.' };
  }
  return { ok: true, reason: null };
}

export function readAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsText(file);
  });
}

const UNIT_PATTERN =
  /^(mg\/dL|g\/dL|g\/L|mmol\/L|mol\/L|mEq\/L|mmol\/mol|U\/L|IU\/L|ng\/mL|µg\/L|ug\/L|pg\/mL|fL|pL|pg|%|K\/µL|10\^3\/µL|10\^9\/L|cells\/µL|mm\/hg|kg\/m²|ng\/dL)$/i;

function looksLikeRange(token) {
  const t = token.trim();
  return /^([<>]?\s*[0-9.]+(\s*[-–—]\s*[0-9.]+)?)$/.test(t) && /[0-9]/.test(t);
}

/**
 * Parse delimited / labelled laboratory text into structured values.
 * Understands lines such as:
 *   Hemoglobin,13.5,g/dL,12-16
 *   Hemoglobin: 13.5 g/dL (ref 12-16)
 *   Glucose 112 mg/dL
 * Only rows with a parseable numeric value are returned; everything else is
 * skipped rather than guessed.
 */
export function parseLabText(text, options = {}) {
  const extracted = [];
  const lines = String(text).split(/\r?\n/);
  let section = null;

  for (const [index, rawLine] of lines.entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const heading = line.match(/^(complete blood count|cbc|metabolic panel|lipid panel|thyroid panel|laboratory results?|test results?)\s*:?\s*$/i);
    if (heading) {
      section = heading[1];
      continue;
    }

    const row = (name, value, unit, referenceRange, method) => {
      const dateMatch = rawLine.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
      const normalized = normalizeLabObservation({ name, value, unit });
      return {
        ...normalized,
        value,
        referenceRange: referenceRange || null,
        referenceSource: referenceRange ? 'source-provided' : null,
        date: dateMatch?.[1] || null,
        validationStatus: 'pending-human-review',
        extractionMethod: method,
        extractionConfidence: {
          level: method === 'delimited-row-parser' ? 'explicit-delimited-fields' : 'labeled-numeric-pattern',
          calibrated: false,
        },
        provenance: {
          ...normalized.provenance,
          page: options.pageNumber || null,
          line: index + 1,
          section,
          sourceText: rawLine,
        },
      };
    };

    // Delimited form first.
    const cells = line.split(/[,;\t]/).map((c) => c.trim()).filter((c) => c !== '');
    if (cells.length >= 2) {
      const [name, valueTok, unitTok, rangeTok] = cells;
      const value = parseFloat(valueTok);
      if (Number.isFinite(value) && name && !/^value$/i.test(name)) {
        extracted.push(row(
          cleanName(name),
          value,
          unitTok && UNIT_PATTERN.test(unitTok) ? unitTok : unitTok || null,
          rangeTok && looksLikeRange(rangeTok) ? rangeTok : null,
          'delimited-row-parser',
        ));
        continue;
      }
    }

    // Labelled form: "Name: 13.5 g/dL (ref 12-16)" or "Name 13.5 g/dL".
    const m = line.match(
      /^([A-Za-z][A-Za-z0-9 ()/-]{1,40}?)\s*[:=]?\s*(-?[0-9]+(?:\.[0-9]+)?)\s*([A-Za-z%/µ^0-9][A-Za-z%/µ^0-9·]*)?(?:\s*\(?(?:ref\.?|range)?\s*((?:[<>]?\s*[0-9.]+(?:\s*[-–—]\s*[0-9.]+)?)))?\)?$/i,
    );
    if (m) {
      const [, name, valueTok, unitTok, rangeTok] = m;
      extracted.push(row(
        cleanName(name),
        parseFloat(valueTok),
        unitTok || null,
        rangeTok && looksLikeRange(rangeTok) ? rangeTok.trim() : null,
        'labeled-value-regex',
      ));
    }
  }

  return extracted;
}

function cleanName(name) {
  return String(name).replace(/\s+/g, ' ').trim();
}

/**
 * Parse laboratory JSON. Accepts an array of objects or `{ tests: [...] }`.
 * Objects without a numeric `value` are skipped rather than guessed.
 */
export function parseLabJson(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { rows: [], parseError: 'JSON is not valid — parsing failed.' };
  }
  const list = Array.isArray(data) ? data : Array.isArray(data?.tests) ? data.tests : Array.isArray(data?.results) ? data.results : null;
  const listPath = Array.isArray(data) ? '' : Array.isArray(data?.tests) ? 'tests' : 'results';
  if (!list) {
    return { rows: [], parseError: null };
  }
  const rows = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const value = parseFloat(item.value ?? item.result);
    const name = item.name || item.analyte || item.test;
    if (!name || !Number.isFinite(value)) continue;
    const normalized = normalizeLabObservation({
      name: cleanName(name),
      unit: item.unit || null,
    });
    rows.push({
      ...normalized,
      value,
      referenceRange: item.referenceRange || item.range || null,
      referenceSource: item.referenceSource || (item.referenceRange || item.range ? 'source-provided' : null),
      panel: item.panel || null,
      date: item.observedAt || item.date || null,
      validationStatus: 'pending-human-review',
      extractionMethod: 'structured-json',
      extractionConfidence: { level: 'explicit-json-fields', calibrated: false },
      provenance: {
        ...normalized.provenance,
        jsonPath: `/${listPath ? `${listPath}/` : ''}${rows.length}`,
        sourceText: null,
      },
    });
  }
  return { rows, parseError: null };
}

function parseStructuredJsonFields(text) {
  const data = JSON.parse(text);
  const source = Array.isArray(data) ? {} : data;
  const collect = (keys, kind) => {
    const list = keys.map((key) => source?.[key]).find(Array.isArray) || [];
    return list.flatMap((item, index) => {
      const value = typeof item === 'string' ? item.trim() : item?.name || item?.diagnosis || item?.medication || item?.text;
      if (!value) return [];
      const entry = typeof item === 'object' && item !== null ? item : {};
      return [{
        id: `${kind}-json-${index}`,
        name: String(value).trim(),
        ...(kind === 'medication' ? { dose: entry.dose || null } : {}),
        date: entry.observedAt || entry.date || null,
        validationStatus: 'pending-human-review',
        extractionMethod: 'structured-json',
        extractionConfidence: { level: 'explicit-json-fields', calibrated: false },
        provenance: {
          jsonPath: `/${keys.find((key) => Array.isArray(source?.[key]))}/${index}`,
          sourceText: typeof item === 'string' ? item : null,
        },
      }];
    });
  };
  return {
    diagnoses: collect(['diagnoses', 'conditions'], 'diagnosis'),
    medications: collect(['medications', 'prescriptions'], 'medication'),
    observations: collect(['observations', 'findings', 'notes'], 'observation'),
  };
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Run the full pipeline for one File. Reports status transitions through
 * onStatus and resolves with the extraction result. Never throws for
 * expected outcomes; resolves { error } for failures so the caller can set
 * the 'error' status.
 */
export async function runPipeline(file, { onStatus = () => {}, category = '', wait = delay } = {}) {
  const ext = extensionOf(file.name);
  const pause = typeof wait === 'function' ? wait : delay;

  onStatus('uploading');
  await pause(450);

  const check = validateFile(file);
  if (!check.ok) {
    onStatus('error');
    return { error: check.reason, extracted: [], extractionAvailable: false };
  }

  onStatus('processing');
  await pause(350);

  onStatus('analyzing');
  await pause(350);

  try {
    if (ext === 'json') {
      const text = await readAsText(file);
      const extracted = parseLabJson(text);
      if (extracted.parseError) {
        onStatus('error');
        return {
          error: extracted.parseError,
          extracted: [],
          extractionAvailable: false,
          textPreview: text.slice(0, 4000),
          extractionNote: extracted.parseError,
        };
      }
      const dicomMetadata = parseDicomJsonMetadata(text);
      const structuredFields = parseStructuredJsonFields(text);
      if (dicomMetadata.recognized) {
        structuredFields.imaging = dicomMetadata.studies;
        const studyCount = dicomMetadata.studies.length;
        onStatus('processed');
        return {
          error: null,
          extracted: extracted.rows,
          extractionAvailable: studyCount > 0,
          textPreview: null,
          documentType: 'imaging-metadata',
          extractionMethod: 'local DICOM JSON tag whitelist; no pixel or image processing',
          validationStatus: studyCount ? 'pending-human-review' : 'not-extracted',
          structuredFields,
          dateCandidates: [],
          extractionNote: studyCount
            ? `Read metadata for ${studyCount} imaging study/studies. Patient identifiers, UIDs, and pixel data were excluded. Review metadata before import; descriptions may themselves contain identifying text.`
            : `DICOM JSON was detected, but no supported study with a valid modality was found. ${dicomMetadata.rejectedDatasetCount} dataset(s) were not imported.`,
        };
      }
      onStatus('processed');
      const structuredCount = Object.values(structuredFields).reduce((count, items) => count + items.length, 0);
      return {
        error: null,
        extracted: extracted.rows,
        extractionAvailable: true,
        textPreview: text.slice(0, 4000),
        documentType: 'structured-data',
        extractionMethod: 'local structured JSON parser; no generative AI',
        validationStatus: 'pending-human-review',
        structuredFields,
        dateCandidates: [],
        extractionNote: extracted.rows.length || structuredCount
          ? `Structured values parsed from JSON (${extracted.rows.length + structuredCount}); human review is required.`
          : 'JSON parsed; no supported structured clinical fields were found.',
      };
    }

    if (ext === 'csv' || ext === 'txt') {
      const text = await readAsText(file);
      const parsed = extractMedicalDocument([{ pageNumber: 1, text }], {
        parseLabText,
        filename: file.name,
        category,
      });
      onStatus('processed');
      const structuredCount = Object.values(parsed.structuredFields)
        .reduce((count, items) => count + items.length, 0);
      return {
        error: null,
        ...parsed,
        extractionAvailable: true,
        textPreview: text.slice(0, 4000),
        extractionMethod: ext === 'txt'
          ? 'local line-based parser and explicit-label matching; no generative AI'
          : parsed.extractionMethod,
        extractionNote: parsed.extracted.length || structuredCount
          ? `Structured fields parsed from the ${ext.toUpperCase()} text (${parsed.extracted.length + structuredCount}); human review is required.`
          : 'Text parsed successfully; no supported structured clinical fields were found.',
      };
    }

    if (ext === 'pdf') {
      const pages = await extractPdfTextPages(file);
      const parsed = extractMedicalDocument(pages, {
        parseLabText,
        filename: file.name,
        category,
      });
      onStatus('processed');
      return {
        error: null,
        ...parsed,
        extractionMethod: 'PDF.js local text-layer extraction plus deterministic rule-based field matching; no generative AI',
        extractionAvailable: true,
        textPreview: pages.map((page) => page.text).join('\n').slice(0, 4000),
      };
    }

    // Image OCR and VCF / EDF / WFDB parsing belong to other workflows.
    onStatus('processed');
    return {
      error: null,
      extracted: [],
      extractionAvailable: false,
      textPreview: null,
      documentType: 'unclassified-document',
      extractionMethod: 'metadata-only; parser not configured',
      validationStatus: 'not-extracted',
      structuredFields: { diagnoses: [], medications: [], observations: [] },
      dateCandidates: [],
      extractionNote: NO_EXTRACTION_MESSAGE,
    };
  } catch (err) {
    onStatus('error');
    return {
      error: err?.message || 'Analysis failed.',
      extracted: [],
      extractionAvailable: false,
    };
  }
}
