/**
 * Universal file intelligence.
 *
 * Real, deterministic parsers for the formats this repository can actually
 * read. Nothing here calls a generative model, and no format is advertised as
 * text-extractable when its parser is unavailable.
 *
 * Supported extraction:
 *   - PDF text layer (PDF.js), page-numbered
 *   - DOCX paragraphs and tables (Office Open XML via ZIP)
 *   - XLSX worksheets, headers, cell types and sheet names (OOXML via ZIP)
 *   - CSV / TSV with quoted fields, type inference and descriptive statistics
 *   - TXT / Markdown with line-numbered citations
 *   - JSON with structure inspection (objects, arrays, paths)
 *   - XML with element/text extraction
 *   - Image dimensions for PNG/JPEG; OCR is explicitly not performed
 *   - DICOM JSON metadata through the existing whitelist parser
 *
 * Scanned PDFs, images without a text layer, and binary DICOM/EDF signal
 * waveforms are metadata-only and are reported as such.
 */

import { readZip, findZipEntry, entryText } from './zipReader.js';
import { extractPdfTextPages } from './pdfTextExtractor.js';
import { parseDicomJsonMetadata } from './dicomMetadata.js';

export const FILE_PARSER_VERSION = '1.0.0';
const MAX_TEXT = 150000;
const MAX_TABLE_ROWS = 5000;

export const FILE_CATEGORIES = Object.freeze({
  DOCUMENT: 'document',
  TABULAR: 'tabular',
  SPREADSHEET: 'spreadsheet',
  STRUCTURED: 'structured',
  IMAGE: 'image',
  DICOM: 'dicom',
  SIGNAL: 'signal',
  UNKNOWN: 'unknown',
});

export const FORMAT_SUPPORT = Object.freeze([
  { extensions: ['pdf'], label: 'PDF', category: FILE_CATEGORIES.DOCUMENT, parser: 'PDF.js text layer', extraction: 'text-and-pages' },
  { extensions: ['docx'], label: 'Word document', category: FILE_CATEGORIES.DOCUMENT, parser: 'OOXML document.xml', extraction: 'paragraphs-and-tables' },
  { extensions: ['txt', 'md', 'markdown'], label: 'Text / Markdown', category: FILE_CATEGORIES.DOCUMENT, parser: 'UTF-8 text reader', extraction: 'text-and-lines' },
  { extensions: ['csv'], label: 'CSV', category: FILE_CATEGORIES.TABULAR, parser: 'RFC 4180-style delimiter parser', extraction: 'table-and-statistics' },
  { extensions: ['tsv'], label: 'TSV', category: FILE_CATEGORIES.TABULAR, parser: 'Tab-delimited parser', extraction: 'table-and-statistics' },
  { extensions: ['xlsx'], label: 'Excel workbook', category: FILE_CATEGORIES.SPREADSHEET, parser: 'OOXML worksheets and shared strings', extraction: 'sheets-and-tables' },
  { extensions: ['json'], label: 'JSON', category: FILE_CATEGORIES.STRUCTURED, parser: 'JSON parser plus DICOM whitelist', extraction: 'structure-and-text' },
  { extensions: ['xml'], label: 'XML', category: FILE_CATEGORIES.STRUCTURED, parser: 'XML DOM parser', extraction: 'structure-and-text' },
  { extensions: ['png'], label: 'PNG image', category: FILE_CATEGORIES.IMAGE, parser: 'PNG header reader', extraction: 'metadata-only-no-ocr' },
  { extensions: ['jpg', 'jpeg'], label: 'JPEG image', category: FILE_CATEGORIES.IMAGE, parser: 'JPEG marker reader', extraction: 'metadata-only-no-ocr' },
  { extensions: ['webp'], label: 'WebP image', category: FILE_CATEGORIES.IMAGE, parser: 'RIFF header reader', extraction: 'metadata-only-no-ocr' },
  { extensions: ['tif', 'tiff'], label: 'TIFF image', category: FILE_CATEGORIES.IMAGE, parser: 'TIFF header reader', extraction: 'metadata-only-no-ocr' },
  { extensions: ['edf', 'hea', 'dat'], label: 'Biomedical signal container', category: FILE_CATEGORIES.SIGNAL, parser: 'Not configured', extraction: 'metadata-only' },
]);

export const UNSUPPORTED_FORMAT_NOTE =
  'No parser is configured for this extension. The file can be selected, but no text, table or waveform content is extracted.';

export function extensionOf(name) {
  const match = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  return match ? match[1] : '';
}

export function formatFor(name) {
  const ext = extensionOf(name);
  return FORMAT_SUPPORT.find((entry) => entry.extensions.includes(ext)) || {
    extensions: [ext || '?'],
    label: ext ? `.${ext}` : 'Unknown',
    category: FILE_CATEGORIES.UNKNOWN,
    parser: 'Not configured',
    extraction: 'unavailable',
  };
}

/* ------------------------------------------------------------------ */
/* Delimited text                                                      */
/* ------------------------------------------------------------------ */

function detectDelimiter(text) {
  const line = String(text).split(/\r?\n/).find((value) => value.trim()) || '';
  const candidates = [',', '\t', ';', '|'];
  let best = ',';
  let bestCount = 0;
  for (const delimiter of candidates) {
    // Count only delimiters outside quotes on the first non-empty line.
    let count = 0;
    let quoted = false;
    for (const char of line) {
      if (char === '"') quoted = !quoted;
      else if (!quoted && char === delimiter) count += 1;
    }
    if (count > bestCount) {
      best = delimiter;
      bestCount = count;
    }
  }
  return bestCount ? best : ',';
}

/** RFC 4180-style parser with quoted fields, escaped quotes and newlines. */
export function parseDelimited(text, { delimiter } = {}) {
  const source = String(text ?? '');
  const sep = delimiter || detectDelimiter(source);
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"' && field === '') {
      quoted = true;
    } else if (char === sep) {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') {
      field += char;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return {
    delimiter: sep,
    rows: rows.filter((values) => values.some((value) => String(value).trim() !== '')),
  };
}

function parseNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const text = String(value ?? '').trim();
  if (!text) return null;
  // Reject thousands separators that would silently change the magnitude.
  const normalised = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)
    ? text.replace(/,/g, '')
    : text;
  if (!/^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(normalised)) return null;
  const parsed = Number(normalised);
  return Number.isFinite(parsed) ? parsed : null;
}

function isDateLike(value) {
  const text = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return false;
  return !Number.isNaN(Date.parse(text));
}

function inferType(values) {
  const present = values.filter((value) => value !== null && value !== undefined && String(value).trim() !== '');
  if (!present.length) return 'empty';
  const numeric = present.filter((value) => parseNumber(value) !== null).length;
  if (numeric / present.length >= 0.8) return 'number';
  const bool = present.filter((value) => /^(true|false|yes|no|0|1)$/i.test(String(value).trim())).length;
  if (bool / present.length === 1) return 'boolean';
  const dates = present.filter(isDateLike).length;
  if (dates / present.length >= 0.8) return 'date';
  return 'string';
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function round(value, digits = 4) {
  return Number.isFinite(value) ? Math.round(value * 10 ** digits) / 10 ** digits : null;
}

/** Pearson r over pairwise-complete values. Returns null below three pairs. */
export function pearson(xs, ys) {
  const pairs = [];
  for (let index = 0; index < Math.min(xs.length, ys.length); index += 1) {
    if (Number.isFinite(xs[index]) && Number.isFinite(ys[index])) pairs.push([xs[index], ys[index]]);
  }
  if (pairs.length < 3) return null;
  const n = pairs.length;
  const meanX = pairs.reduce((sum, [x]) => sum + x, 0) / n;
  const meanY = pairs.reduce((sum, [, y]) => sum + y, 0) / n;
  let numerator = 0;
  let denomX = 0;
  let denomY = 0;
  for (const [x, y] of pairs) {
    numerator += (x - meanX) * (y - meanY);
    denomX += (x - meanX) ** 2;
    denomY += (y - meanY) ** 2;
  }
  if (!denomX || !denomY) return null;
  return numerator / Math.sqrt(denomX * denomY);
}

function columnName(index) {
  let value = index + 1;
  let name = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function columnIndex(name) {
  let value = 0;
  for (const char of String(name).toUpperCase()) {
    const code = char.charCodeAt(0);
    if (code < 65 || code > 90) break;
    value = value * 26 + (code - 64);
  }
  return value - 1;
}

/**
 * Build a described table from a matrix of values.
 * The first row is treated as headers only when `headerRow` is true.
 */
export function describeTable(matrix, { name = 'Table', headerRow = true } = {}) {
  const rows = (Array.isArray(matrix) ? matrix : []).filter((row) => Array.isArray(row));
  if (!rows.length) {
    return {
      name,
      rowCount: 0,
      columnCount: 0,
      columns: [],
      rows: [],
      duplicates: 0,
      limitations: ['The table is empty; no statistics were computed.'],
    };
  }

  const width = Math.max(...rows.map((row) => row.length));
  const header = headerRow ? rows[0] : Array.from({ length: width }, (_, index) => columnName(index));
  const seenHeaders = new Map();
  const columns = Array.from({ length: width }, (_, index) => {
    const raw = headerRow ? header[index] : header[index];
    let label = String(raw ?? '').trim() || columnName(index);
    const count = seenHeaders.get(label) ?? 0;
    seenHeaders.set(label, count + 1);
    if (count) label = `${label} (${count + 1})`;
    return label;
  });
  const dataRows = (headerRow ? rows.slice(1) : rows).slice(0, MAX_TABLE_ROWS);

  const serialised = new Set();
  let duplicates = 0;
  for (const row of dataRows) {
    const key = JSON.stringify(Array.from({ length: width }, (_, index) => String(row[index] ?? '')));
    if (serialised.has(key)) duplicates += 1;
    else serialised.add(key);
  }

  const columnStats = columns.map((label, index) => {
    const values = dataRows.map((row) => (row[index] === undefined ? '' : row[index]));
    const missing = values.filter((value) => value === null || value === undefined || String(value).trim() === '').length;
    const type = inferType(values);
    const numeric = values.map(parseNumber).filter((value) => value !== null);
    const unique = new Set(values.filter((value) => String(value).trim() !== '').map((value) => String(value)));
    const stats = {
      name: label,
      index,
      type,
      missing,
      missingRate: dataRows.length ? round(missing / dataRows.length, 4) : null,
      unique: unique.size,
      min: numeric.length ? Math.min(...numeric) : null,
      max: numeric.length ? Math.max(...numeric) : null,
      mean: numeric.length ? round(numeric.reduce((sum, value) => sum + value, 0) / numeric.length) : null,
      median: numeric.length ? round(median(numeric)) : null,
    };
    return { ...stats, values: numeric };
  });

  const numericColumns = columnStats.filter((column) => column.type === 'number' && column.values.length >= 3);
  const correlations = [];
  for (let a = 0; a < numericColumns.length; a += 1) {
    for (let b = a + 1; b < numericColumns.length; b += 1) {
      const r = pearson(
        dataRows.map((row) => parseNumber(row[numericColumns[a].index])),
        dataRows.map((row) => parseNumber(row[numericColumns[b].index])),
      );
      if (r !== null) {
        correlations.push({
          a: numericColumns[a].name,
          b: numericColumns[b].name,
          r: round(r, 3),
          n: dataRows.length,
          method: 'Pearson r over pairwise-complete numeric values',
        });
      }
    }
  }

  return {
    name,
    rowCount: dataRows.length,
    columnCount: columns.length,
    columns: columnStats.map(({ values, ...column }) => column),
    rows: dataRows.map((row) => Object.fromEntries(columns.map((label, index) => [label, row[index] ?? '']))),
    duplicates,
    correlations,
    truncated: matrix.length - (headerRow ? 1 : 0) > MAX_TABLE_ROWS,
    method:
      'Headers are the first non-empty row. Types are inferred from the values (number when at least 80% parse). Missing cells are counted, never imputed. Duplicates are exact row matches. Correlations are Pearson r over pairwise-complete numeric values and are descriptive only.',
    limitations: [
      'Type inference is lexical; a numeric-looking identifier is still reported as a number.',
      'Correlations are not corrected for multiple comparisons and do not establish causation.',
      'No row was dropped; a truncated table reports the truncation explicitly.',
    ],
  };
}

/**
 * Produce a transparent dataset-quality report from a parsed tabular matrix.
 * It reports possible leakage risks and target columns; it does not train,
 * impute, split or claim predictive validity.
 */
export function datasetQualityReport(matrix, { name = 'Dataset' } = {}) {
  const table = describeTable(matrix, { name, headerRow: true });
  if (!table.rowCount) {
    return {
      name,
      status: 'insufficient-data',
      rowCount: 0,
      columns: [],
      duplicates: 0,
      targetCandidates: [],
      leakageWarnings: ['No data rows were available for a leakage assessment.'],
      limitations: table.limitations,
    };
  }

  const targetPattern = /\b(outcome|target|label|class|readmission|diagnosis|status|event)\b/i;
  const patientPattern = /\b(patient|subject|participant|person|member|mrn|encounter)[_-]?(id|number|nbr)?\b/i;
  const temporalPattern = /(?:^|[_\s-])(date|time|timestamp|admission|discharge|visit|event[_-]?date|created[_-]?at)(?:$|[_\s-])/i;

  const targetCandidates = table.columns
    .filter((column) => targetPattern.test(column.name))
    .map((column) => ({
      name: column.name,
      type: column.type,
      unique: column.unique,
      missingRate: column.missingRate,
    }));

  const leakageWarnings = [];
  for (const column of table.columns) {
    if (patientPattern.test(column.name)) {
      leakageWarnings.push(`"${column.name}" is patient/group-like. Use patient-level grouping to prevent leakage across splits.`);
    }
    if (temporalPattern.test(column.name)) {
      leakageWarnings.push(`"${column.name}" is temporal. Use chronological or event-aware splitting to prevent future-information leakage.`);
    }
  }
  if (!leakageWarnings.length) {
    leakageWarnings.push('No obvious patient/group or temporal identifier was detected; this does not prove that leakage is absent.');
  }

  const outliers = [];
  for (const column of table.columns) {
    if (column.type !== 'number') continue;
    const values = table.rows
      .map((row) => parseNumber(row[column.name]))
      .filter((value) => value !== null);
    if (values.length < 4) continue;
    const sorted = [...values].sort((a, b) => a - b);
    const q1 = median(sorted.slice(0, Math.floor(sorted.length / 2)));
    const upperHalf = sorted.slice(Math.ceil(sorted.length / 2));
    const q3 = median(upperHalf);
    if (q1 === null || q3 === null) continue;
    const iqr = q3 - q1;
    const low = q1 - 1.5 * iqr;
    const high = q3 + 1.5 * iqr;
    const count = values.filter((value) => value < low || value > high).length;
    if (count) outliers.push({ column: column.name, count, method: '1.5 x IQR', low: round(low), high: round(high) });
  }

  return {
    name,
    status: 'computed',
    rowCount: table.rowCount,
    columnCount: table.columnCount,
    duplicates: table.duplicates,
    columns: table.columns,
    correlations: table.correlations,
    targetCandidates,
    outliers,
    leakageWarnings,
    missingness: table.columns
      .filter((column) => column.missing > 0)
      .map((column) => ({
        column: column.name,
        missing: column.missing,
        missingRate: column.missingRate,
      })),
    limitations: [
      ...table.limitations,
      'This report is exploratory. It does not establish model validity, causality or a clinically appropriate target.',
    ],
  };
}

/* ------------------------------------------------------------------ */
/* DOCX                                                                */
/* ------------------------------------------------------------------ */

function decodeXmlEntities(value) {
  return String(value)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function xmlText(xml) {
  return decodeXmlEntities(
    String(xml)
      .replace(/<w:tab\b[^>]*\/>/g, '\t')
      .replace(/<w:br\b[^>]*\/>/g, '\n')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<\/w:tc>/g, '\t')
      .replace(/<\/w:tr>/g, '\n')
      .replace(/<[^>]+>/g, ''),
  );
}

/** Extract DOCX paragraphs and tables from word/document.xml. */
export function extractDocxFromXml(documentXml) {
  const xml = String(documentXml ?? '');
  const paragraphs = [...xml.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)]
    .map((match) => decodeXmlEntities(
      match[0]
        .replace(/<w:tab\b[^>]*\/>/g, '\t')
        .replace(/<w:br\b[^>]*\/>/g, '\n')
        .replace(/<[^>]+>/g, ''),
    ).trim())
    .filter(Boolean);

  const tables = [...xml.matchAll(/<w:tbl\b[\s\S]*?<\/w:tbl>/g)].map((tableMatch, tableIndex) => {
    const rows = [...tableMatch[0].matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/g)].map((rowMatch) => (
      [...rowMatch[0].matchAll(/<w:tc\b[\s\S]*?<\/w:tc>/g)].map((cellMatch) => xmlText(cellMatch[0]).trim())
    )).filter((row) => row.some((cell) => cell !== ''));
    return describeTable(rows, { name: `Table ${tableIndex + 1}` });
  });

  return {
    text: paragraphs.join('\n'),
    paragraphs,
    tables,
  };
}

/* ------------------------------------------------------------------ */
/* XLSX                                                                */
/* ------------------------------------------------------------------ */

function parseSharedStrings(xml) {
  const strings = [];
  for (const match of String(xml ?? '').matchAll(/<si\b[\s\S]*?<\/si>/g)) {
    const parts = [...match[0].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((part) => decodeXmlEntities(part[1]));
    strings.push(parts.join(''));
  }
  return strings;
}

function parseSheet(xml, sharedStrings) {
  const rows = [];
  for (const rowMatch of String(xml ?? '').matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = [];
    for (const cellMatch of rowMatch[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attributes = cellMatch[1];
      const body = cellMatch[2];
      const reference = attributes.match(/\br="([A-Z]+)\d+"/)?.[1];
      const index = reference ? columnIndex(reference) : cells.length;
      const type = attributes.match(/\bt="([^"]+)"/)?.[1] || 'n';
      const rawValue = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1]
        ?? body.match(/<is\b[\s\S]*?<t\b[^>]*>([\s\S]*?)<\/t>/)?.[1]
        ?? '';
      let value = decodeXmlEntities(rawValue);
      if (type === 's') value = sharedStrings[Number(value)] ?? value;
      else if (type === 'b') value = value === '1';
      else if (type === 'n' && value !== '') {
        const numeric = Number(value);
        value = Number.isFinite(numeric) ? numeric : value;
      }
      cells[index] = value;
    }
    rows.push(Array.from({ length: cells.length }, (_, index) => cells[index] ?? ''));
  }
  return rows.filter((row) => row.some((value) => String(value).trim() !== ''));
}

function sheetNames(workbookXml, relationshipsXml, sheetEntries) {
  const relationshipTargets = new Map();
  for (const match of String(relationshipsXml ?? '').matchAll(/<Relationship\b[^>]*>/g)) {
    const id = match[0].match(/\bId="([^"]+)"/)?.[1];
    const target = match[0].match(/\bTarget="([^"]+)"/)?.[1];
    if (id && target) relationshipTargets.set(id, target.replace(/^\/?xl\//, '').replace(/^\.\//, ''));
  }
  const names = [];
  for (const match of String(workbookXml ?? '').matchAll(/<sheet\b[^>]*>/g)) {
    const name = decodeXmlEntities(match[0].match(/\bname="([^"]*)"/)?.[1] || '');
    const rid = match[0].match(/\br:id="([^"]+)"/)?.[1] || match[0].match(/\bid="([^"]+)"/)?.[1];
    const target = relationshipTargets.get(rid);
    const entry = target ? findZipEntry(sheetEntries, target) : null;
    names.push({ name: name || `Sheet ${names.length + 1}`, entry });
  }
  if (!names.length) {
    sheetEntries
      .filter((entry) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(entry.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      .forEach((entry, index) => names.push({ name: `Sheet ${index + 1}`, entry }));
  }
  return names.filter((sheet) => sheet.entry);
}

/* ------------------------------------------------------------------ */
/* JSON and XML structure                                              */
/* ------------------------------------------------------------------ */

export function describeJson(value, { depth = 0, path = '$', maxDepth = 3 } = {}) {
  if (depth > maxDepth) return { path, kind: 'truncated' };
  if (Array.isArray(value)) {
    return {
      path,
      kind: 'array',
      length: value.length,
      items: value.slice(0, 5).map((item, index) => describeJson(item, { depth: depth + 1, path: `${path}[${index}]`, maxDepth })),
    };
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    return {
      path,
      kind: 'object',
      fieldCount: entries.length,
      fields: entries.slice(0, 40).map(([key, item]) => ({
        key,
        path: `${path}.${key}`,
        type: Array.isArray(item) ? 'array' : item === null ? 'null' : typeof item,
        ...(Array.isArray(item) ? { length: item.length } : {}),
        ...(item && typeof item === 'object' && !Array.isArray(item) ? { fieldCount: Object.keys(item).length } : {}),
      })),
    };
  }
  return { path, kind: value === null ? 'null' : typeof value, preview: String(value).slice(0, 120) };
}

export function describeXml(text, { fileName = 'XML' } = {}) {
  const xml = String(text ?? '');
  const tags = [...xml.matchAll(/<([A-Za-z_][\w:.-]*)\b[^>]*>/g)]
    .map((match) => match[1])
    .filter((tag) => !/^(xml|!|\?)/.test(tag));
  const root = xml.match(/<([A-Za-z_][\w:.-]*)\b/)?.[1] || null;
  const counts = {};
  for (const tag of tags) counts[tag] = (counts[tag] ?? 0) + 1;
  const textContent = decodeXmlEntities(xml.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  return {
    fileName,
    root,
    elementCount: tags.length,
    uniqueElements: Object.keys(counts).length,
    elementCounts: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([tag, count]) => ({ tag, count })),
    textPreview: textContent.slice(0, 4000),
  };
}

/* ------------------------------------------------------------------ */
/* Image metadata                                                      */
/* ------------------------------------------------------------------ */

export function imageDimensions(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length > 24
    && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { format: 'PNG', width: view.getUint32(16), height: view.getUint32(20), method: 'PNG IHDR' };
  }
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) { offset += 1; continue; }
      const marker = bytes[offset + 1];
      const length = view.getUint16(offset + 2, false);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return {
          format: 'JPEG',
          width: view.getUint16(offset + 7, false),
          height: view.getUint16(offset + 5, false),
          method: 'JPEG SOF marker',
        };
      }
      offset += 2 + length;
    }
  }
  if (bytes.length > 30
    && String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF'
    && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') {
    const chunk = String.fromCharCode(...bytes.subarray(12, 16));
    if (chunk === 'VP8X' && bytes.length >= 30) {
      return {
        format: 'WebP',
        width: 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16)),
        height: 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16)),
        method: 'WebP VP8X',
      };
    }
    return { format: 'WebP', width: null, height: null, method: 'RIFF header; dimensions not decoded for this chunk' };
  }
  if (bytes.length > 8 && String.fromCharCode(...bytes.subarray(0, 2)) === 'II' && bytes[2] === 42) {
    return { format: 'TIFF', width: null, height: null, method: 'Little-endian TIFF header; dimensions require IFD traversal (not performed)' };
  }
  return { format: 'Unknown image', width: null, height: null, method: 'Container not recognised' };
}

/* ------------------------------------------------------------------ */
/* File analysis                                                       */
/* ------------------------------------------------------------------ */

function baseAnalysis(file, format) {
  return {
    schemaVersion: '1.0.0',
    parserVersion: FILE_PARSER_VERSION,
    fileName: file.name,
    size: Number(file.size ?? 0),
    mime: file.type || 'application/octet-stream',
    extension: extensionOf(file.name),
    format: format.label,
    category: format.category,
    parser: format.parser,
    extraction: format.extraction,
    status: 'processed',
    extractedAt: new Date().toISOString(),
    digest: null,
    text: '',
    pages: [],
    tables: [],
    structure: null,
    image: null,
    warnings: [],
    limitations: [],
    error: null,
  };
}

async function readFileBytes(file) {
  if (typeof file.arrayBuffer === 'function') {
    return new Uint8Array(await file.arrayBuffer());
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = () => reject(new Error('Could not read the file bytes.'));
    reader.readAsArrayBuffer(file);
  });
}

async function readFileText(file) {
  if (typeof file.text === 'function') return String(await file.text());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read the file text.'));
    reader.readAsText(file);
  });
}

async function digestOf(bytes) {
  if (!globalThis.crypto?.subtle) return null;
  try {
    const hash = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(hash)].map((value) => value.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}

/**
 * Analyze one browser File. Always resolves with an analysis object; expected
 * failures are reported in `status: 'error'` rather than thrown.
 */
export async function analyzeFile(file, { maxChars = MAX_TEXT } = {}) {
  const format = formatFor(file?.name);
  const analysis = baseAnalysis(file ?? { name: 'unnamed', size: 0, type: '' }, format);
  const ext = extensionOf(file?.name);

  try {
    const bytes = await readFileBytes(file);
    analysis.digest = await digestOf(bytes);

    if (ext === 'pdf') {
      const pages = await extractPdfTextPages(file);
      analysis.pages = pages.map((page) => ({ page: page.pageNumber, text: page.text }));
      analysis.text = pages.map((page) => page.text).join('\n\n').slice(0, maxChars);
      if (!analysis.text.trim()) {
        analysis.status = 'metadata-only';
        analysis.warnings.push('The PDF has no extractable text layer (it may be scanned). OCR was not performed.');
      }
      return analysis;
    }

    if (ext === 'docx') {
      const zip = await readZip(bytes);
      const entry = findZipEntry(zip.entries, 'word/document.xml');
      if (!entry) {
        analysis.status = 'error';
        analysis.error = 'The DOCX archive has no word/document.xml.';
        return analysis;
      }
      const docx = extractDocxFromXml(entryText(entry));
      analysis.text = docx.text.slice(0, maxChars);
      analysis.pages = [{ page: 1, text: analysis.text, label: 'document body' }];
      analysis.tables = docx.tables;
      analysis.structure = { paragraphCount: docx.paragraphs.length, tableCount: docx.tables.length };
      if (zip.errors.length) analysis.warnings.push(...zip.errors);
      return analysis;
    }

    if (ext === 'xlsx') {
      const zip = await readZip(bytes);
      const shared = parseSharedStrings(entryText(findZipEntry(zip.entries, 'xl/sharedStrings.xml')) || '');
      const workbook = entryText(findZipEntry(zip.entries, 'xl/workbook.xml')) || '';
      const relationships = entryText(findZipEntry(zip.entries, 'xl/_rels/workbook.xml.rels')) || '';
      const sheets = sheetNames(workbook, relationships, zip.entries);
      if (!sheets.length) {
        analysis.status = 'error';
        analysis.error = 'No worksheet XML was found in the workbook.';
        return analysis;
      }
      analysis.tables = sheets.map((sheet) => {
        const table = describeTable(parseSheet(entryText(sheet.entry), shared), { name: sheet.name });
        return { ...table, sheet: sheet.name, entry: sheet.entry.name };
      });
      analysis.structure = {
        sheetCount: sheets.length,
        sheets: sheets.map((sheet) => sheet.name),
        sharedStringCount: shared.length,
      };
      analysis.text = analysis.tables
        .map((table) => `Sheet: ${table.name}\n${table.columns.map((column) => column.name).join('\t')}`)
        .join('\n\n')
        .slice(0, maxChars);
      if (zip.errors.length) analysis.warnings.push(...zip.errors);
      return analysis;
    }

    if (['csv', 'tsv', 'txt', 'md', 'markdown'].includes(ext)) {
      const text = await readFileText(file);
      analysis.text = text.slice(0, maxChars);
      if (ext === 'csv' || ext === 'tsv') {
        const parsed = parseDelimited(text, { delimiter: ext === 'tsv' ? '\t' : undefined });
        analysis.tables = [describeTable(parsed.rows, { name: file.name })];
        analysis.datasetQuality = datasetQualityReport(parsed.rows, { name: file.name });
        analysis.structure = { delimiter: parsed.delimiter, detectedRows: parsed.rows.length, truncated: text.length > maxChars };
      } else {
        analysis.pages = text.split(/\r?\n/).map((line, index) => ({ page: index + 1, text: line, label: `line ${index + 1}` }));
        analysis.structure = { lineCount: text.split(/\r?\n/).length };
      }
      return analysis;
    }

    if (ext === 'json') {
      const text = await readFileText(file);
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch (error) {
        analysis.status = 'error';
        analysis.error = `JSON is not valid: ${error.message}`;
        return analysis;
      }
      const dicom = parseDicomJsonMetadata(text);
      analysis.structure = describeJson(parsed);
      analysis.text = JSON.stringify(parsed, null, 2).slice(0, maxChars);
      if (dicom.recognized) {
        analysis.category = FILE_CATEGORIES.DICOM;
        analysis.structure.dicom = { studies: dicom.studies, rejectedDatasetCount: dicom.rejectedDatasetCount };
        analysis.warnings.push('DICOM metadata was read through the existing allowlist; identifiers, UIDs and pixel data were excluded.');
      }
      analysis.pages = [{ page: 1, text: analysis.text, label: 'JSON document' }];
      return analysis;
    }

    if (ext === 'xml') {
      const text = await readFileText(file);
      analysis.text = text.slice(0, maxChars);
      analysis.structure = describeXml(text, { fileName: file.name });
      analysis.pages = [{ page: 1, text: analysis.text, label: 'XML document' }];
      return analysis;
    }

    if (['png', 'jpg', 'jpeg', 'webp', 'tif', 'tiff'].includes(ext)) {
      analysis.image = imageDimensions(bytes);
      analysis.status = 'metadata-only';
      analysis.warnings.push('No OCR engine is installed. Only container metadata is read; no text or clinical finding is extracted from the image.');
      analysis.limitations.push('Image content was not interpreted. Do not treat this record as an imaging report.');
      return analysis;
    }

    if (['edf', 'hea', 'dat'].includes(ext)) {
      analysis.status = 'metadata-only';
      analysis.warnings.push(UNSUPPORTED_FORMAT_NOTE);
      analysis.limitations.push('Waveform samples were not decoded and no derived signal feature was computed.');
      return analysis;
    }

    analysis.status = 'metadata-only';
    analysis.warnings.push(UNSUPPORTED_FORMAT_NOTE);
    return analysis;
  } catch (error) {
    analysis.status = 'error';
    analysis.error = error?.message || 'The file could not be read.';
    return analysis;
  }
}

/** Bound an analysis for persistence without dropping its statistics. */
export function compactAnalysis(analysis, { maxText = 40000, maxRows = 100 } = {}) {
  if (!analysis) return null;
  return {
    ...analysis,
    text: String(analysis.text ?? '').slice(0, maxText),
    pages: (analysis.pages ?? []).slice(0, 400).map((page) => ({ ...page, text: String(page.text ?? '').slice(0, 8000) })),
    tables: (analysis.tables ?? []).slice(0, 12).map((table) => ({
      ...table,
      rows: (table.rows ?? []).slice(0, maxRows),
      rowsPersisted: Math.min((table.rows ?? []).length, maxRows),
      rowsTotal: table.rowCount ?? (table.rows ?? []).length,
    })),
    structure: analysis.structure
      ? JSON.parse(JSON.stringify(analysis.structure, (key, value) => (
          typeof value === 'string' && value.length > 4000 ? `${value.slice(0, 4000)}…` : value
        )))
      : null,
  };
}

/* ------------------------------------------------------------------ */
/* Search and grounded question answering                              */
/* ------------------------------------------------------------------ */

function normalise(value) {
  return String(value ?? '').toLowerCase();
}

function snippetAround(text, index, radius = 120) {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + radius);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).replace(/\s+/g, ' ').trim()}${end < text.length ? '…' : ''}`;
}

/**
 * Search one analysis. Returns matches with a locator that can be cited.
 */
export function searchAnalysis(record, query, { limit = 20 } = {}) {
  const needle = normalise(query).trim();
  if (!needle) return [];
  const analysis = record.analysis || record;
  const matches = [];

  for (const page of analysis.pages ?? []) {
    const text = String(page.text ?? '');
    let index = normalise(text).indexOf(needle);
    while (index >= 0 && matches.length < limit) {
      matches.push({
        fileId: record.id ?? null,
        fileName: record.name || analysis.fileName,
        locator: page.label || `page ${page.page}`,
        page: page.page ?? null,
        snippet: snippetAround(text, index),
      });
      index = normalise(text).indexOf(needle, index + needle.length);
    }
  }

  for (const table of analysis.tables ?? []) {
    for (const [rowIndex, row] of (table.rows ?? []).entries()) {
      const values = Object.values(row ?? {});
      const hit = values.find((value) => normalise(value).includes(needle));
      if (hit !== undefined && matches.length < limit) {
        matches.push({
          fileId: record.id ?? null,
          fileName: record.name || analysis.fileName,
          locator: `${table.name || 'table'} · row ${rowIndex + 1}`,
          snippet: Object.entries(row).map(([key, value]) => `${key}: ${value}`).join('; ').slice(0, 240),
        });
      }
    }
  }

  if (!matches.length && analysis.text) {
    const index = normalise(analysis.text).indexOf(needle);
    if (index >= 0) {
      matches.push({
        fileId: record.id ?? null,
        fileName: record.name || analysis.fileName,
        locator: 'document text',
        snippet: snippetAround(analysis.text, index),
      });
    }
  }

  return matches;
}

function queryTerms(question) {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'from', 'what', 'which', 'who', 'how', 'why', 'does', 'did',
    'this', 'that', 'these', 'those', 'file', 'files', 'document', 'documents', 'uploaded',
    'show', 'tell', 'give', 'please', 'about', 'into', 'are', 'is', 'was', 'were', 'can', 'you',
    'summary', 'summarize', 'summarise', 'overview', 'analyze', 'analyse', 'compare', 'between',
    'any', 'all', 'there', 'their', 'has', 'have', 'had', 'not', 'but', 'its', 'our', 'your',
  ]);
  return String(question ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9.%-]+/g, ' ')
    .split(/\s+/)
    .filter((term) => term.length > 2 && !stop.has(term))
    .slice(0, 6);
}

function firstExcerpt(analysis, length = 700) {
  if (analysis.text && analysis.text.trim()) return analysis.text.replace(/\s+/g, ' ').trim().slice(0, length);
  const table = analysis.tables?.[0];
  if (table) {
    return `Table "${table.name}" has ${table.rowCount} row(s) and ${table.columnCount} column(s): ${table.columns.map((column) => `${column.name} (${column.type})`).join(', ')}.`;
  }
  return 'No text or table content was extracted.';
}

function fileFacts(record) {
  const analysis = record.analysis || record;
  const facts = [
    { label: 'File', value: record.name || analysis.fileName },
    { label: 'Format', value: analysis.format },
    { label: 'Status', value: analysis.status },
    { label: 'Extraction', value: analysis.extraction },
  ];
  if (analysis.pages?.length) facts.push({ label: 'Pages / lines', value: analysis.pages.length });
  if (analysis.tables?.length) {
    facts.push({ label: 'Tables / sheets', value: analysis.tables.length });
    facts.push({
      label: 'Rows per table',
      value: analysis.tables.map((table) => `${table.name}: ${table.rowCount}`).join('; '),
    });
  }
  if (analysis.image) {
    facts.push({ label: 'Image dimensions', value: analysis.image.width ? `${analysis.image.width} × ${analysis.image.height}` : 'not decoded' });
  }
  return facts;
}

function citationsFor(record, locators, extra = {}) {
  const analysis = record.analysis || record;
  return locators.map((locator) => ({
    title: `${record.name || analysis.fileName} — ${locator}`,
    publisher: 'Uploaded file (user-owned)',
    url: null,
    date: analysis.extractedAt ? String(analysis.extractedAt).slice(0, 10) : null,
    quality: 'User-supplied source; not independently verified',
    limitation: 'Citation points to the stored file excerpt only. It does not validate the document’s claims.',
    ...extra,
  }));
}

/**
 * Answer a question using only the selected file analyses.
 *
 * This is deterministic retrieval and table arithmetic, not a language model.
 * Every factual statement is tied to a locator, and the function says so when
 * the selected files cannot answer the question.
 */
export function answerFileQuestion(records, question) {
  const selected = (Array.isArray(records) ? records : []).filter(
    (record) => record && (record.analysis || record.text || record.tables),
  );
  const q = String(question ?? '').trim();
  const limitations = [
    'Answers are deterministic retrieval and arithmetic over the selected files; no generative model is called.',
    'A file citation shows where text was found, not whether the document is clinically valid or up to date.',
    'OCR, imaging interpretation and waveform decoding are not performed.',
  ];

  if (!selected.length) {
    return {
      status: 'insufficient-data',
      summary: 'No analyzed files are selected. Open Universal File Intelligence, upload a supported file, then select it for OMNI.',
      facts: [],
      evidence: [],
      citations: [],
      limitations,
      explain: ['The file tool requires at least one stored analysis record.'],
      data: { fileCount: 0 },
    };
  }

  if (!q) {
    return {
      status: 'needs-input',
      summary: 'Select one or more files and ask a question about their content, columns, statistics or differences.',
      facts: selected.map((record) => ({ label: record.name, value: (record.analysis || record).format })),
      citations: [],
      limitations,
      explain: ['No question was supplied.'],
      data: { fileCount: selected.length },
    };
  }

  const lower = q.toLowerCase();
  const facts = selected.flatMap(fileFacts);

  if (/compare|difference|versus|vs\b|which file|both files/.test(lower) && selected.length > 1) {
    const summaries = selected.map((record) => {
      const analysis = record.analysis || record;
      return {
        name: record.name || analysis.fileName,
        format: analysis.format,
        textChars: String(analysis.text ?? '').length,
        pages: analysis.pages?.length ?? 0,
        tables: (analysis.tables ?? []).map((table) => ({
          name: table.name,
          rows: table.rowCount,
          columns: table.columns.map((column) => column.name),
        })),
      };
    });
    const columnSets = summaries.map((summary) => new Set(summary.tables.flatMap((table) => table.columns)));
    const shared = [...(columnSets[0] ?? [])].filter((column) => columnSets.every((set) => set.has(column)));
    return {
      status: 'ok',
      summary: `Compared ${selected.length} files. ${shared.length ? `Shared column names: ${shared.join(', ')}.` : 'No identical column names were found across all selected tables.'}`,
      facts: summaries.flatMap((summary) => [
        { label: `${summary.name} format`, value: summary.format },
        { label: `${summary.name} content`, value: `${summary.pages} page/line record(s), ${summary.textChars} text character(s), ${summary.tables.length} table(s)` },
        ...summary.tables.map((table) => ({ label: `${summary.name} · ${table.name}`, value: `${table.rows} rows; columns: ${table.columns.join(', ')}` })),
      ]),
      citations: selected.flatMap((record) => citationsFor(record, ['file record'])),
      limitations,
      explain: ['Comparison uses stored metadata, extracted text length and table schemas; it does not infer that one file is more accurate.'],
      data: { files: selected.length, sharedColumns: shared },
    };
  }

  if (/column|header|field|schema|sheet|structure|json path|xml element/.test(lower)
    && !/average|mean|median|\bmin\b|\bmax\b|distribution|correlat|statistic|count|how many|\bsum\b/.test(lower)) {
    const detail = selected.flatMap((record) => {
      const analysis = record.analysis || record;
      const lines = [];
      for (const table of analysis.tables ?? []) {
        lines.push({
          label: `${record.name} · ${table.name}`,
          value: `${table.rowCount} rows, ${table.columnCount} columns: ${table.columns.map((column) => `${column.name} (${column.type}, missing ${column.missing})`).join(', ')}`,
        });
      }
      if (analysis.structure) {
        lines.push({ label: `${record.name} · structure`, value: JSON.stringify(analysis.structure).slice(0, 600) });
      }
      return lines;
    });
    return {
      status: detail.length ? 'ok' : 'insufficient-data',
      summary: detail.length
        ? `Schema and structure for ${selected.length} selected file(s).`
        : 'No table, JSON structure or XML structure was extracted from the selected files.',
      facts: [...facts, ...detail],
      citations: selected.flatMap((record) => citationsFor(record, ['schema'])),
      limitations,
      explain: ['Column types are lexical inferences; missing counts are exact cell counts.'],
      data: { files: selected.length },
    };
  }

  if (/missing|duplicate|quality|empty|null|invalid/.test(lower)) {
    const detail = selected.flatMap((record) => {
      const analysis = record.analysis || record;
      return (analysis.tables ?? []).map((table) => ({
        label: `${record.name} · ${table.name}`,
        value: `${table.duplicates} duplicate row(s); ${table.columns.filter((column) => column.missing).map((column) => `${column.name}: ${column.missing} missing`).join('; ') || 'no missing cells'}`,
      }));
    });
    return {
      status: detail.length ? 'ok' : 'insufficient-data',
      summary: detail.length
        ? 'Data-quality inspection over the selected tables. Missing cells are counted and left in place.'
        : 'No tabular analysis is available for the selected files.',
      facts: [...facts, ...detail],
      citations: selected.flatMap((record) => citationsFor(record, ['table quality'])),
      limitations: [...limitations, 'This is a structural check, not a clinical data-quality adjudication.', 'Missing cells are counted and left in place; no value is imputed.'],
      explain: ['Missing values are never imputed and duplicates are never automatically removed.'],
      data: { files: selected.length },
    };
  }

  if (/average|mean|median|min|max|distribution|correlat|statistic|count|how many|sum\b/.test(lower)) {
    const detail = selected.flatMap((record) => {
      const analysis = record.analysis || record;
      return (analysis.tables ?? []).flatMap((table) => [
        { label: `${record.name} · ${table.name}`, value: `${table.rowCount} row(s), ${table.columnCount} column(s), ${table.duplicates} exact duplicate(s)` },
        ...table.columns
          .filter((column) => column.type === 'number')
          .map((column) => ({
            label: `${record.name} · ${column.name}`,
            value: `n=${table.rowCount - column.missing} (missing ${column.missing}); mean ${column.mean ?? 'n/a'}, median ${column.median ?? 'n/a'}, min ${column.min ?? 'n/a'}, max ${column.max ?? 'n/a'}`,
          })),
        ...(table.correlations ?? []).map((correlation) => ({
          label: `${record.name} · correlation`,
          value: `${correlation.a} vs ${correlation.b}: r=${correlation.r} (n=${correlation.n}) — descriptive only`,
        })),
      ]);
    });
    if (detail.length) {
      return {
        status: 'ok',
        summary: 'Descriptive statistics were computed from the selected tables. No value was inferred for a missing cell.',
        facts: [...facts, ...detail],
        citations: selected.flatMap((record) => citationsFor(record, ['table statistics'])),
        limitations: [...limitations, 'Pearson correlations describe association, not causation, and are not adjusted for confounding or multiple comparisons.'],
        explain: ['Means, medians, minima and maxima use only parseable numeric cells.'],
        data: { files: selected.length },
      };
    }
  }

  if (/summar|overview|what.*(is|are).*(in|about)|describe/.test(lower)) {
    return {
      status: 'ok',
      summary: selected
        .map((record) => `${record.name}: ${firstExcerpt(record.analysis || record, 500)}`)
        .join('\n\n'),
      facts,
      citations: selected.flatMap((record) => citationsFor(record, [((record.analysis || record).pages?.[0]?.label) || 'document text'])),
      limitations: [...limitations, 'A summary generated by extraction selects the opening text; it is not a semantic abstract.'],
      explain: ['The excerpt is the stored beginning of the extracted text or the first table schema.'],
      data: { files: selected.length },
    };
  }

  const terms = queryTerms(q);
  const matches = selected.flatMap((record) => (
    terms.length
      ? terms.flatMap((term) => searchAnalysis(record, term, { limit: 8 }))
      : []
  ));
  const uniqueMatches = [];
  const seen = new Set();
  for (const match of matches) {
    const key = `${match.fileName}|${match.locator}|${match.snippet}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueMatches.push(match);
  }

  if (uniqueMatches.length) {
    return {
      status: 'ok',
      summary: `Found ${uniqueMatches.length} grounded match(es) across ${selected.length} selected file(s). The excerpts are quoted from the stored extraction.`,
      facts: [...facts, ...uniqueMatches.slice(0, 6).map((match) => ({ label: `${match.fileName} · ${match.locator}`, value: match.snippet }))],
      citations: selected.flatMap((record) => {
        const locators = uniqueMatches.filter((match) => match.fileName === (record.name || (record.analysis || record).fileName)).map((match) => match.locator);
        return citationsFor(record, [...new Set(locators.length ? locators : ['document text'])]);
      }),
      limitations: [...limitations, 'The query is matched by substring against extracted text and table cells; synonyms are not expanded.'],
      explain: ['Search terms were extracted from the question and matched case-insensitively against pages, lines and table cells.'],
      data: { files: selected.length, matches: uniqueMatches },
    };
  }

  return {
    status: 'insufficient-data',
    summary: `The selected file(s) do not contain a match for "${q}". No answer was invented. Try a term that appears in the document, or ask for a summary, schema, statistics or a comparison.`,
    facts,
    citations: selected.flatMap((record) => citationsFor(record, ['file record'])),
    limitations,
    explain: ['No grounded match was found; the tool reports that instead of producing an unsupported answer.'],
    data: { files: selected.length, matches: [] },
  };
}
