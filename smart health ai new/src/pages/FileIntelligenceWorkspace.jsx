import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Panel, Badge, StatCard } from '../components/ui/index.js';
import { useAppData } from '../context/AppDataContext.jsx';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import {
  FILE_PARSER_VERSION,
  FORMAT_SUPPORT,
  analyzeFile,
  compactAnalysis,
  searchAnalysis,
} from '../lib/fileIntelligence.js';
import { createEvidenceSource } from '../lib/evidenceLedger.js';
import { logEvent } from '../lib/audit.js';
import { getMedicalDocumentStorageStatus, uploadMedicalDocument } from '../lib/medicalDocuments.js';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_STORED_FILES = 40;

const STATUS_TONE = {
  processed: 'good',
  'metadata-only': 'warn',
  error: 'bad',
};

const CATEGORY_LABEL = {
  document: 'Document',
  tabular: 'Tabular',
  spreadsheet: 'Spreadsheet',
  structured: 'Structured',
  image: 'Image',
  dicom: 'DICOM metadata',
  signal: 'Signal container',
  unknown: 'Unknown',
};

function formatBytes(bytes) {
  const value = Number(bytes ?? 0);
  if (!Number.isFinite(value) || value <= 0) return '0 B';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

function newId() {
  if (globalThis.crypto?.randomUUID) return `file-${globalThis.crypto.randomUUID()}`;
  return `file-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function ownerKeyFor(userId) {
  return userId ? `user:${userId}` : 'local';
}

function ownedByCurrent(record, ownerKey) {
  return !record.ownerKey || record.ownerKey === ownerKey;
}

function TablePreview({ table }) {
  const columns = table.columns ?? [];
  const rows = (table.rows ?? []).slice(0, 25);
  return (
    <>
      <div className="mini-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Column</th>
              <th>Type</th>
              <th>Missing</th>
              <th>Unique</th>
              <th>Min</th>
              <th>Mean</th>
              <th>Median</th>
              <th>Max</th>
            </tr>
          </thead>
          <tbody>
            {columns.map((column) => (
              <tr key={column.name}>
                <th scope="row">{column.name}</th>
                <td>{column.type}</td>
                <td>{column.missing}</td>
                <td>{column.unique}</td>
                <td>{column.min ?? '—'}</td>
                <td>{column.mean ?? '—'}</td>
                <td>{column.median ?? '—'}</td>
                <td>{column.max ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4 style={{ marginTop: 14, marginBottom: 6, fontSize: 13 }}>
        Rows {rows.length ? `1–${rows.length}` : ''} of {table.rowCount}
      </h4>
      {rows.length ? (
        <div className="mini-table-wrap">
          <table className="data-table">
            <thead>
              <tr>{columns.map((column) => <th key={column.name}>{column.name}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`row-${index}`}>
                  {columns.map((column) => (
                    <td key={column.name}>{String(row[column.name] ?? '')}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="fact-note">No data rows were extracted.</p>
      )}
      {table.truncated && (
        <p className="fact-note">Only the first rows were parsed for analysis; the table is reported as truncated.</p>
      )}
      {table.correlations?.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <h4 style={{ margin: '0 0 6px', fontSize: 13 }}>Pearson correlations (descriptive only)</h4>
          <ul className="fact-note">
            {table.correlations.slice(0, 12).map((correlation) => (
              <li key={`${correlation.a}-${correlation.b}`}>
                {correlation.a} vs {correlation.b}: r = {correlation.r} (n = {correlation.n})
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="fact-note" style={{ marginTop: 8 }}>{table.method}</p>
    </>
  );
}

function FileDetail({
  record,
  selected,
  onToggleSelect,
  onDelete,
  deleting,
  onConfirmDelete,
  onCancelDelete,
}) {
  const analysis = record.analysis ?? {};
  const [tab, setTab] = useState(analysis.pages?.length && !analysis.tables?.length ? 'pages' : 'overview');
  const [pageIndex, setPageIndex] = useState(0);
  const [tableIndex, setTableIndex] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');

  const pages = analysis.pages ?? [];
  const tables = analysis.tables ?? [];
  const page = pages[Math.min(pageIndex, Math.max(0, pages.length - 1))];
  const table = tables[Math.min(tableIndex, Math.max(0, tables.length - 1))];
  const matches = useMemo(
    () => (searchTerm.trim().length >= 2 ? searchAnalysis(record, searchTerm, { limit: 25 }) : []),
    [record, searchTerm],
  );

  return (
    <Panel
      title={record.name}
      subtitle={`${analysis.format || 'Unknown format'} · ${formatBytes(record.size)} · parser ${analysis.parserVersion || FILE_PARSER_VERSION}`}
      aside={(
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`action-button ${selected ? '' : 'secondary'}`}
            aria-pressed={selected}
            onClick={onToggleSelect}
          >
            {selected ? '✓ Selected for OMNI' : 'Select for OMNI'}
          </button>
          {deleting ? (
            <>
              <button type="button" className="action-button" onClick={onConfirmDelete}>Confirm delete</button>
              <button type="button" className="action-button secondary" onClick={onCancelDelete}>Cancel</button>
            </>
          ) : (
            <button type="button" className="action-button secondary" onClick={onDelete}>Delete</button>
          )}
        </div>
      )}
    >
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <Badge tone={STATUS_TONE[analysis.status] || 'neutral'}>{analysis.status || 'unknown'}</Badge>
        <Badge tone="neutral">{CATEGORY_LABEL[analysis.category] || 'Unknown'}</Badge>
        <Badge tone="info">{analysis.extraction || 'unavailable'}</Badge>
        {analysis.digest && <Badge tone="neutral" title={analysis.digest}>SHA-256 {analysis.digest.slice(0, 12)}…</Badge>}
      </div>

      <div className="toolbar" style={{ marginBottom: 12 }}>
        {[
          ['overview', 'Overview'],
          ['pages', `Pages / lines (${pages.length})`],
          ['tables', `Tables / sheets (${tables.length})`],
          ['structure', 'Structure'],
          ['search', 'Search text'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`action-button ${tab === id ? '' : 'secondary'}`}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
          <div className="info-card">
            <p className="fact-note" style={{ margin: 0 }}>Extracted text</p>
            <p style={{ margin: '4px 0 0' }}>{String(analysis.text ?? '').length.toLocaleString()} characters</p>
          </div>
          <div className="info-card">
            <p className="fact-note" style={{ margin: 0 }}>Page / line records</p>
            <p style={{ margin: '4px 0 0' }}>{pages.length}</p>
          </div>
          <div className="info-card">
            <p className="fact-note" style={{ margin: 0 }}>Tables / sheets</p>
            <p style={{ margin: '4px 0 0' }}>{tables.length}</p>
          </div>
          <div className="info-card">
            <p className="fact-note" style={{ margin: 0 }}>Extracted at</p>
            <p style={{ margin: '4px 0 0' }}>{analysis.extractedAt ? new Date(analysis.extractedAt).toLocaleString() : 'Not recorded'}</p>
          </div>
          {analysis.image && (
            <div className="info-card">
              <p className="fact-note" style={{ margin: 0 }}>Image</p>
              <p style={{ margin: '4px 0 0' }}>
                {analysis.image.format}
                {analysis.image.width ? ` · ${analysis.image.width} × ${analysis.image.height}` : ' · dimensions not decoded'}
              </p>
              <p className="fact-note" style={{ margin: '4px 0 0' }}>{analysis.image.method}</p>
            </div>
          )}
          {analysis.structure && (
            <div className="info-card" style={{ gridColumn: '1 / -1' }}>
              <p className="fact-note" style={{ margin: 0 }}>Structure summary</p>
              <pre style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap', fontSize: 12 }}>
                {JSON.stringify(analysis.structure, null, 2).slice(0, 1600)}
              </pre>
            </div>
          )}
          {analysis.datasetQuality && (
            <div className="info-card" style={{ gridColumn: '1 / -1' }}>
              <p className="fact-note" style={{ margin: 0 }}>Dataset quality and leakage review</p>
              <p style={{ margin: '6px 0 4px', fontSize: 12 }}>
                Duplicates: {analysis.datasetQuality.duplicates} · Missing columns: {analysis.datasetQuality.missingness?.length ?? 0}
              </p>
              {analysis.datasetQuality.targetCandidates?.length > 0 && (
                <p className="fact-note" style={{ margin: '4px 0' }}>
                  Possible targets: {analysis.datasetQuality.targetCandidates.map((item) => item.name).join(', ')}
                </p>
              )}
              {(analysis.datasetQuality.leakageWarnings ?? []).map((warning) => (
                <p className="fact-note" role="note" key={warning} style={{ margin: '4px 0' }}>{warning}</p>
              ))}
              <p className="fact-note" style={{ margin: '6px 0 0' }}>
                Exploratory only; no imputation, model training or predictive validity is claimed.
              </p>
            </div>
          )}
        </div>
      )}

      {tab === 'pages' && (
        <div>
          {pages.length === 0 ? (
            <div className="empty-state">
              <p>No page or line text was extracted from this file.</p>
              <p className="fact-note">
                {analysis.status === 'metadata-only'
                  ? 'The parser reported metadata only. OCR and waveform decoding are not performed.'
                  : 'The format did not yield a text layer.'}
              </p>
            </div>
          ) : (
            <>
              <div className="toolbar" style={{ marginBottom: 10 }}>
                <button type="button" className="action-button secondary" onClick={() => setPageIndex((value) => Math.max(0, value - 1))} disabled={pageIndex <= 0}>
                  Previous
                </button>
                <select
                  aria-label="Select page"
                  value={pageIndex}
                  onChange={(event) => setPageIndex(Number(event.target.value))}
                >
                  {pages.map((item, index) => (
                    <option key={`${item.page}-${index}`} value={index}>
                      {item.label || `page ${item.page}`}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="action-button secondary"
                  onClick={() => setPageIndex((value) => Math.min(pages.length - 1, value + 1))}
                  disabled={pageIndex >= pages.length - 1}
                >
                  Next
                </button>
                <span className="fact-note">{pageIndex + 1} of {pages.length}</span>
              </div>
              <pre
                aria-label={`Extracted text of ${page?.label || `page ${page?.page}`}`}
                style={{ whiteSpace: 'pre-wrap', maxHeight: 420, overflow: 'auto', fontSize: 13, lineHeight: 1.5 }}
              >
                {page?.text || '(no text on this page)'}
              </pre>
            </>
          )}
        </div>
      )}

      {tab === 'tables' && (
        <div>
          {tables.length === 0 ? (
            <div className="empty-state">
              <p>No table or worksheet was extracted.</p>
            </div>
          ) : (
            <>
              {tables.length > 1 && (
                <div className="toolbar" style={{ marginBottom: 10 }}>
                  <label>
                    <span className="form-label">Table / sheet</span>
                    <select
                      aria-label="Select table or sheet"
                      value={tableIndex}
                      onChange={(event) => setTableIndex(Number(event.target.value))}
                    >
                      {tables.map((item, index) => (
                        <option key={`${item.name}-${index}`} value={index}>{item.name}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              <p className="fact-note" style={{ marginTop: 0 }}>
                {table.name}: {table.rowCount} row(s), {table.columnCount} column(s), {table.duplicates} exact duplicate row(s).
              </p>
              <TablePreview table={table} />
            </>
          )}
        </div>
      )}

      {tab === 'structure' && (
        <div>
          {analysis.structure ? (
            <pre style={{ whiteSpace: 'pre-wrap', maxHeight: 480, overflow: 'auto', fontSize: 12 }}>
              {JSON.stringify(analysis.structure, null, 2)}
            </pre>
          ) : (
            <div className="empty-state"><p>No structured representation is available for this file.</p></div>
          )}
        </div>
      )}

      {tab === 'search' && (
        <div>
          <label>
            <span className="form-label">Search the stored extraction</span>
            <input
              aria-label="Search within extracted text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="At least two characters, e.g. metformin"
            />
          </label>
          {searchTerm.trim().length >= 2 && (
            <p className="fact-note" style={{ marginTop: 8 }}>
              {matches.length} grounded match(es). Each result cites the page, line, table row or document text where it was found.
            </p>
          )}
          {matches.length > 0 && (
            <ul style={{ paddingLeft: 18 }}>
              {matches.map((match, index) => (
                <li key={`${match.locator}-${index}`} style={{ marginBottom: 8 }}>
                  <strong>{(match.fileName || record.name)} · {match.locator}</strong>
                  <p className="fact-note" style={{ margin: '2px 0 0' }}>{match.snippet}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {(analysis.warnings?.length > 0 || analysis.limitations?.length > 0) && (
        <div style={{ marginTop: 14 }}>
          {analysis.warnings?.length > 0 && (
            <div className="notice-banner tone-border-warn" role="note">
              {analysis.warnings.map((warning) => <p key={warning} style={{ margin: '2px 0' }}>{warning}</p>)}
            </div>
          )}
          {analysis.limitations?.length > 0 && (
            <ul className="fact-note">
              {analysis.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}

export default function FileIntelligenceWorkspace() {
  const navigate = useNavigate();
  const appData = useAppData();
  const auth = useOptionalAuth();
  const inputRef = useRef(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(null);
  const [errors, setErrors] = useState([]);
  const [notice, setNotice] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [storeOriginals, setStoreOriginals] = useState(false);
  const [storageStatus, setStorageStatus] = useState({ enabled: false, loading: true });
  const ingestInFlightRef = useRef(false);

  useEffect(() => {
    let active = true;
    if (!auth?.user?.user_id) {
      setStorageStatus({ enabled: false, loading: false });
      setStoreOriginals(false);
      return () => { active = false; };
    }
    setStorageStatus({ enabled: false, loading: true });
    getMedicalDocumentStorageStatus()
      .then((result) => {
        if (active) setStorageStatus({ enabled: result?.enabled === true, loading: false });
      })
      .catch(() => {
        if (active) setStorageStatus({ enabled: false, loading: false });
      });
    return () => { active = false; };
  }, [auth?.user?.user_id]);

  const ownerKey = ownerKeyFor(auth?.user?.user_id);
  const allFiles = appData.researchWorkspace?.files ?? [];
  const files = useMemo(
    () => allFiles.filter((record) => ownedByCurrent(record, ownerKey)),
    [allFiles, ownerKey],
  );
  const evidenceCount = (appData.researchWorkspace?.evidenceSources ?? []).filter(
    (source) => source.uploadedFileId,
  ).length;
  const selectedFiles = useMemo(
    () => files.filter((record) => selectedIds.includes(record.id)),
    [files, selectedIds],
  );
  const activeFile = files.find((record) => record.id === activeId) ?? null;

  const toggleSelect = (id) => {
    setSelectedIds((previous) => (
      previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id]
    ));
  };

  const removeFile = (id) => {
    appData.removeResearchWorkspaceRecord('files', id);
    appData.removeResearchWorkspaceRecord('evidenceSources', `file-source-${id}`);
    setPendingDeleteId(null);
    setSelectedIds((previous) => previous.filter((value) => value !== id));
    if (activeId === id) setActiveId(null);
    setNotice('File analysis and its evidence-source record were deleted from this workspace.');
  };

  const ingest = useCallback(async (fileList) => {
    if (ingestInFlightRef.current) return;
    const incoming = Array.from(fileList ?? []);
    if (!incoming.length) return;
    ingestInFlightRef.current = true;
    setNotice('');
    const nextErrors = [];

    if (files.length >= MAX_STORED_FILES) {
      setErrors([`The workspace holds the maximum of ${MAX_STORED_FILES} analysed files. Delete one before uploading more.`]);
      ingestInFlightRef.current = false;
      return;
    }

    const accepted = [];
    const acceptedKeys = new Set();
    for (const file of incoming) {
      if (!file || typeof file.name !== 'string') {
        nextErrors.push('A dropped item was not a readable file.');
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        nextErrors.push(`${file.name}: ${formatBytes(file.size)} exceeds the ${formatBytes(MAX_FILE_BYTES)} upload limit.`);
        continue;
      }
      if (files.some((record) => record.name === file.name && record.size === file.size)) {
        nextErrors.push(`${file.name}: this file was already analysed and was not submitted again.`);
        continue;
      }
      const duplicateKey = `${file.name}\u0000${file.size}\u0000${file.type || ''}`;
      if (acceptedKeys.has(duplicateKey)) {
        nextErrors.push(`${file.name}: duplicate file in this submission was not submitted again.`);
        continue;
      }
      acceptedKeys.add(duplicateKey);
      if (files.length + accepted.length >= MAX_STORED_FILES) {
        nextErrors.push(`${file.name}: not analysed because the ${MAX_STORED_FILES}-file workspace limit was reached.`);
        continue;
      }
      accepted.push(file);
    }

    const added = [];
    let privateStoredCount = 0;
    for (let index = 0; index < accepted.length; index += 1) {
      const file = accepted[index];
      setProgress({ current: index + 1, total: accepted.length, name: file.name });
      // Yield so the progress indicator can paint before synchronous work.
      await Promise.resolve();
      const analysis = await analyzeFile(file);
      if (analysis.status === 'error') {
        nextErrors.push(`${file.name}: ${analysis.error}`);
        continue;
      }
      let privateDocument = null;
      if (storeOriginals) {
        try {
          privateDocument = await uploadMedicalDocument(file, appData.activeProfileId);
          privateStoredCount += 1;
        } catch (error) {
          nextErrors.push(`${file.name}: local analysis was saved, but private original storage failed: ${error.message}`);
        }
      }
      const id = newId();
      const record = {
        id,
        name: file.name,
        size: file.size,
        mime: file.type || 'application/octet-stream',
        uploadedAt: new Date().toISOString(),
        ownerKey,
        ownerProfileId: appData.activeProfileId ?? null,
        medicalDocumentId: privateDocument?.id ?? null,
        privateStorageStatus: privateDocument ? 'stored-pending-review' : 'not-uploaded',
        parserVersion: analysis.parserVersion ?? FILE_PARSER_VERSION,
        analysis: compactAnalysis(analysis),
      };
      appData.saveResearchWorkspaceRecord('files', record);
      added.push(id);

      const evidence = createEvidenceSource({
        sourceId: `file-source-${id}`,
        sourceType: 'uploaded-file',
        origin: 'User-supplied upload processed locally',
        title: file.name,
        reference: `Workspace file ${id}`,
        accessedAt: new Date().toISOString(),
        qualityStatus: 'unassessed',
        qualityDescription: `${analysis.format} extraction: ${analysis.extraction}. Parser ${analysis.parserVersion ?? FILE_PARSER_VERSION}.`,
        limitations: [
          'User-supplied file; its content was extracted but not independently verified.',
          ...(analysis.limitations ?? []),
        ],
      });
      if (evidence.valid) {
        appData.saveResearchWorkspaceRecord('evidenceSources', {
          ...evidence.source,
          id: `file-source-${id}`,
          uploadedFileId: id,
        });
      }
      logEvent(
        'MEASUREMENT_RECEIVED',
        `File analysed: ${file.name} (${analysis.format}, ${analysis.status})`,
        { fileId: id, parserVersion: analysis.parserVersion ?? FILE_PARSER_VERSION },
      );
    }

    setProgress(null);
    setErrors(nextErrors);
    ingestInFlightRef.current = false;
    if (added.length) {
      setNotice(`${added.length} file(s) analysed and registered as an evidence source.${privateStoredCount ? ` ${privateStoredCount} original(s) stored in private medical documents.` : ''}`);
      setSelectedIds((previous) => [...new Set([...previous, ...added])]);
      setActiveId(added[0]);
    }
  }, [appData, files.length, ownerKey, storeOriginals]);

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    if (progress) return;
    ingest(event.dataTransfer?.files);
  };

  const totalChars = files.reduce((sum, record) => sum + String(record.analysis?.text ?? '').length, 0);
  const tableCount = files.reduce((sum, record) => sum + (record.analysis?.tables?.length ?? 0), 0);
  const processedCount = files.filter((record) => record.analysis?.status === 'processed').length;

  return (
    <>
      <Panel
        title="Universal File Intelligence Workspace"
        subtitle="Select a supported document or dataset, inspect what was actually extracted, then choose whether to send the analysis to OMNI. Extraction is local and deterministic; this step does not call a generative model."
        aside={<Badge tone={files.length ? 'info' : 'warn'}>{files.length} stored file(s)</Badge>}
      >
        <div className="notice-banner tone-border-info" role="note">
          Supported extraction: PDF text layers (page-numbered), DOCX paragraphs and tables, XLSX worksheets,
          CSV/TSV statistics, TXT/Markdown, JSON and XML structure, and image container metadata. OCR is not installed,
          so images and scanned PDFs are metadata-only. DICOM JSON metadata is read through the existing allowlist.
          EDF/HEA/DAT signal waveforms are not decoded.
        </div>
        <div className="notice-banner tone-border-warn" role="note">
          Privacy and storage: the original file is read in your browser; this page does not upload the original
          file bytes. Extracted text, tables, and metadata are saved in your workspace. When authenticated Server
          mode is enabled, that workspace snapshot is synchronized to the Cura Mind backend. Extracted content may
          still contain identifiable health information, so only process documents you are authorized to use.
        </div>

        <div className="stat-grid" style={{ marginTop: 14 }}>
          <StatCard label="Stored files" value={files.length} note={`Limit ${MAX_STORED_FILES} per workspace`} />
          <StatCard label="Fully processed" value={processedCount} note="Excludes metadata-only and failed files" />
          <StatCard label="Extracted text" value={totalChars.toLocaleString()} note="Characters currently persisted" />
          <StatCard label="Tables / sheets" value={tableCount} note="Across stored files" />
          <StatCard label="Evidence records" value={evidenceCount} note="One unassessed source per uploaded file" />
        </div>

        <div
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          style={{
            marginTop: 16,
            border: `2px dashed ${dragging ? 'var(--primary)' : 'var(--border, #3b4252)'}`,
            borderRadius: 12,
            padding: '18px 16px',
            textAlign: 'center',
            background: dragging ? 'var(--primary-soft)' : 'transparent',
          }}
        >
          <p style={{ margin: 0, fontWeight: 600 }}>Drag and drop files here</p>
          <p className="fact-note" style={{ margin: '4px 0 10px' }}>
            Multiple files are accepted. Maximum {formatBytes(MAX_FILE_BYTES)} per file, {MAX_STORED_FILES} stored files.
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            data-testid="file-input"
            aria-label="Upload files"
            style={{ display: 'none' }}
            onChange={(event) => {
              ingest(event.target.files);
              event.target.value = '';
            }}
          />
          <button
            type="button"
            className="action-button"
            onClick={() => inputRef.current?.click()}
            disabled={Boolean(progress)}
          >
            Choose files
          </button>
          <div style={{ marginTop: 12, textAlign: 'left' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
              <input
                type="checkbox"
                checked={storeOriginals}
                onChange={(event) => setStoreOriginals(event.target.checked)}
                disabled={!storageStatus.enabled || !auth?.user?.user_id || !appData.activeProfileId || Boolean(progress)}
              />
              <span>Also store original files in private medical documents</span>
            </label>
            <p className="fact-note" style={{ margin: '6px 0 0' }}>
              {storageStatus.loading
                ? 'Checking private storage availability…'
                : !storageStatus.enabled
                  ? 'Private storage is not configured yet. Original files will not be uploaded.'
                  : !appData.activeProfileId
                    ? 'Select an active patient profile to link originals securely.'
                    : 'Optional: selected originals will be uploaded and linked to the active profile. Upload only documents you are authorized to store. Server-side extraction and malware scanning are not enabled yet.'}
            </p>
          </div>
          {progress && (
            <div style={{ marginTop: 12 }} aria-live="polite">
              <p className="fact-note" style={{ margin: '0 0 4px' }}>
                Processing {progress.current} of {progress.total}: {progress.name}
              </p>
              <div aria-hidden="true" style={{ height: 8, borderRadius: 4, background: 'var(--surface-3, #2e3440)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.round((progress.current / progress.total) * 100)}%`,
                    background: 'var(--primary)',
                    transition: 'width 120ms linear',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {notice && <p className="fact-note" style={{ marginTop: 10 }} role="status">{notice}</p>}
        {errors.length > 0 && (
          <div className="notice-banner tone-border-bad" role="alert" style={{ marginTop: 10 }}>
            {errors.map((message) => <p key={message} style={{ margin: '2px 0' }}>{message}</p>)}
            <button type="button" className="action-button secondary" style={{ marginTop: 6 }} onClick={() => setErrors([])}>
              Dismiss errors
            </button>
          </div>
        )}
      </Panel>

      <Panel
        title="Stored file analyses"
        subtitle="Selection is shared with OMNI and the comparison view. Files uploaded under another account are not listed."
        aside={<Badge tone="neutral">{selectedFiles.length} selected</Badge>}
      >
        {files.length === 0 ? (
          <div className="empty-state">
            <p>No file has been analysed yet.</p>
            <p className="fact-note">Use the upload panel above. A new analysis appears here immediately after extraction.</p>
          </div>
        ) : (
          <>
            <div className="toolbar" style={{ marginBottom: 10 }}>
              <button
                type="button"
                className="action-button"
                onClick={() => navigate(`/omni-ai?files=${selectedFiles.map((record) => record.id).join(',')}`)}
                disabled={selectedFiles.length === 0}
              >
                Send {selectedFiles.length || ''} file(s) to OMNI
              </button>
              <button
                type="button"
                className="action-button secondary"
                onClick={() => setCompareOpen((value) => !value)}
                disabled={selectedFiles.length < 2}
              >
                {compareOpen ? 'Hide comparison' : 'Compare selected'}
              </button>
              <button
                type="button"
                className="action-button secondary"
                onClick={() => setSelectedIds([])}
                disabled={selectedIds.length === 0}
              >
                Clear selection
              </button>
            </div>

            <div className="mini-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Select</th>
                    <th>File</th>
                    <th>Format</th>
                    <th>Status</th>
                    <th>Size</th>
                    <th>Pages</th>
                    <th>Tables</th>
                    <th>Uploaded</th>
                    <th>Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((record) => {
                    const analysis = record.analysis ?? {};
                    return (
                      <tr key={record.id}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${record.name} for OMNI`}
                            checked={selectedIds.includes(record.id)}
                            onChange={() => toggleSelect(record.id)}
                          />
                        </td>
                        <th scope="row">{record.name}</th>
                        <td>{analysis.format}</td>
                        <td><Badge tone={STATUS_TONE[analysis.status] || 'neutral'}>{analysis.status}</Badge></td>
                        <td>{formatBytes(record.size)}</td>
                        <td>{analysis.pages?.length ?? 0}</td>
                        <td>{analysis.tables?.length ?? 0}</td>
                        <td>{record.uploadedAt ? new Date(record.uploadedAt).toLocaleString() : '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="action-button secondary"
                            onClick={() => setActiveId(record.id === activeId ? null : record.id)}
                          >
                            {record.id === activeId ? 'Close' : 'Open'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Panel>

      {compareOpen && selectedFiles.length >= 2 && (
        <Panel
          title="Selected-file comparison"
          subtitle="Comparison is limited to what was extracted. It does not rank files or claim which source is correct."
          aside={<button type="button" className="action-button secondary" onClick={() => setCompareOpen(false)}>Close</button>}
        >
          <div className="mini-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Attribute</th>
                  {selectedFiles.map((record) => <th key={record.id}>{record.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {[
                  ['Format', (record) => record.analysis?.format],
                  ['Category', (record) => CATEGORY_LABEL[record.analysis?.category] || 'Unknown'],
                  ['Extraction', (record) => record.analysis?.extraction],
                  ['Status', (record) => record.analysis?.status],
                  ['Text characters', (record) => String(record.analysis?.text ?? '').length.toLocaleString()],
                  ['Pages / lines', (record) => record.analysis?.pages?.length ?? 0],
                  ['Tables / sheets', (record) => record.analysis?.tables?.length ?? 0],
                  ['Rows per table', (record) => (record.analysis?.tables ?? []).map((table) => `${table.name}: ${table.rowCount}`).join('; ') || 'none'],
                  ['Columns', (record) => (record.analysis?.tables ?? []).map((table) => table.columns.map((column) => column.name).join(', ')).join(' | ') || 'none'],
                  ['Warnings', (record) => (record.analysis?.warnings ?? []).join(' ') || 'none'],
                ].map(([label, get]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {selectedFiles.map((record) => <td key={record.id}>{get(record) ?? '—'}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {activeFile && (
        <FileDetail
          key={activeFile.id}
          record={activeFile}
          selected={selectedIds.includes(activeFile.id)}
          onToggleSelect={() => toggleSelect(activeFile.id)}
          deleting={pendingDeleteId === activeFile.id}
          onDelete={() => setPendingDeleteId(activeFile.id)}
          onConfirmDelete={() => removeFile(activeFile.id)}
          onCancelDelete={() => setPendingDeleteId(null)}
        />
      )}

      <Panel title="Format support and security boundaries" subtitle="What this workspace actually does with each format">
        <div className="mini-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Format</th>
                <th>Category</th>
                <th>Parser</th>
                <th>Extraction</th>
              </tr>
            </thead>
            <tbody>
              {FORMAT_SUPPORT.map((entry) => (
                <tr key={entry.label}>
                  <th scope="row">{entry.label} ({entry.extensions.join(', ')})</th>
                  <td>{CATEGORY_LABEL[entry.category] || entry.category}</td>
                  <td>{entry.parser}</td>
                  <td>{entry.extraction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="fact-note" style={{ marginTop: 12 }}>
          <li>Only analysed text and statistics are persisted in the research workspace; the uploaded binary is not stored by this page.</li>
          <li>Files are processed in the browser. No upload URL is created and no file content is logged.</li>
          <li>Each analysis records its parser version and a SHA-256 digest where the browser exposes WebCrypto.</li>
          <li>Every stored file gets an evidence-source record with status <em>unassessed</em>; it is not treated as verified evidence.</li>
          <li>Deleting a file removes its stored analysis and its evidence-source record from this workspace.</li>
          <li>This page is research tooling. It does not produce a diagnosis, and extracted values are not automatically imported into the patient record.</li>
        </ul>
      </Panel>
    </>
  );
}
