import { useEffect, useRef, useState } from 'react';
import Icon from '../components/icons.jsx';
import { Panel, Badge } from '../components/ui/index.js';
import FileDropzone from '../components/FileDropzone.jsx';
import PrivacyNotice from '../components/PrivacyNotice.jsx';
import MedicalDisclaimer from '../components/MedicalDisclaimer.jsx';
import AnswerBlocks from '../components/AnswerBlocks.jsx';
import { useAppData } from '../context/AppDataContext.jsx';
import {
  runPipeline,
  extensionOf,
  FILE_CATEGORIES,
  isTextType,
} from '../lib/filePipeline.js';
import { analyzeRecord } from '../lib/recordAnalysis.js';
import { normalizeLabObservation } from '../lib/labIntelligence.js';
import { PRIMARY_PROFILE_ID } from '../data/healthProfiles.js';

const STATUS_TONE = {
  idle: 'neutral',
  uploading: 'info',
  processing: 'info',
  analyzing: 'info',
  processed: 'good',
  error: 'bad',
};

const TYPE_ICON = {
  pdf: 'file',
  png: 'eye',
  jpg: 'eye',
  jpeg: 'eye',
  csv: 'database',
  txt: 'file',
};

function guessCategory(filename, ext) {
  const n = String(filename).toLowerCase();
  if (/genetic|dna|genom/.test(n)) return 'DNA / Genetic Report';
  if (/xray|x-ray|mri|\bct\b|scan|imaging|radiolog|dicom/.test(n)) return 'Imaging Report';
  if (/prescription|\brx\b|medication|pharmacy/.test(n)) return 'Prescription';
  if (/blood|lipid|cbc|chem|lab|panel|glucose|a1c/.test(n) || ext === 'csv') return 'Blood Test';
  if (/report|note|summary|discharge/.test(n)) return 'Medical Report';
  return 'Other';
}

function formatBytes(bytes) {
  if (bytes == null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function labReviewIssue(item, extracted, bloodTests) {
  const candidate = normalizeLabObservation(item);
  if (!candidate.canonicalCode || !candidate.date) return null;
  const day = String(candidate.date).slice(0, 10);
  const existing = [
    ...(Array.isArray(bloodTests) ? bloodTests.filter((record) =>
      record.sourceClass !== 'research-dataset' && record.dataClass !== 'research-dataset',
    ) : []),
    ...(Array.isArray(extracted) ? extracted.filter((record) => record !== item) : []),
  ];
  for (const record of existing) {
    const other = normalizeLabObservation(record);
    if (other.canonicalCode !== candidate.canonicalCode || String(other.date || '').slice(0, 10) !== day) continue;
    if (String(other.unit || '').toLowerCase() !== String(candidate.unit || '').toLowerCase()) continue;
    if (Number(other.value) === Number(candidate.value)) return { type: 'duplicate', record: other };
    if (Number.isFinite(Number(other.value)) && Number.isFinite(Number(candidate.value))) {
      return { type: 'conflict', record: other };
    }
  }
  return null;
}

/**
 * Medical Records — file-management centre.
 * Upload → extract locally → human review → import into the primary profile.
 */
export default function MedicalRecords() {
  const {
    medicalRecords,
    addMedicalRecord,
    updateMedicalRecord,
    deleteMedicalRecord,
    bloodTests,
    addBloodTests,
    addProfileRecord,
  } = useAppData();

  const fileObjects = useRef(new Map());
  const objectUrls = useRef(new Map());
  const [previewId, setPreviewId] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [analysis, setAnalysis] = useState({});

  useEffect(
    () => () => {
      objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrls.current.clear();
    },
    [],
  );

  const handleFiles = async (files) => {
    for (const file of files) {
      const ext = extensionOf(file.name);
      const record = addMedicalRecord({
        displayName: file.name,
        originalName: file.name,
        fileType: ext,
        category: guessCategory(file.name, ext),
        sizeBytes: file.size,
        source: 'User upload',
        sourceClass: 'real-user',
        dataClass: 'real-user',
        subjectId: PRIMARY_PROFILE_ID,
        ingestionMethod: 'browser file selection',
      });
      fileObjects.current.set(record.id, file);

      const result = await runPipeline(file, {
        category: record.category,
        onStatus: (status) => updateMedicalRecord(record.id, { status }),
      });

      if (result.error) {
        updateMedicalRecord(record.id, { status: 'error', extractionNote: result.error });
      } else {
        updateMedicalRecord(record.id, {
          status: 'processed',
          extracted: result.extracted,
          extractionAvailable: result.extractionAvailable,
          extractionNote: result.extractionNote,
          textPreview: result.textPreview,
          documentType: result.documentType || null,
          extractionMethod: result.extractionMethod || null,
          validationStatus: result.validationStatus || 'pending-human-review',
          structuredFields: result.structuredFields || { diagnoses: [], medications: [], observations: [] },
          dateCandidates: result.dateCandidates || [],
          pageCount: result.pageCount || null,
        });
      }
    }
  };

  const openPreview = (record) => {
    if (previewId === record.id) {
      setPreviewId(null);
      setPreviewUrl(null);
      return;
    }
    // Create the object URL in the event handler (not during render).
    const file = fileObjects.current.get(record.id);
    if (file) {
      if (!objectUrls.current.has(record.id)) {
        objectUrls.current.set(record.id, URL.createObjectURL(file));
      }
      setPreviewUrl(objectUrls.current.get(record.id));
    } else {
      setPreviewUrl(null);
    }
    setPreviewId(record.id);
  };

  const handleRename = (record) => {
    const next = renameValue.trim();
    if (next) updateMedicalRecord(record.id, { displayName: next });
    setRenamingId(null);
    setRenameValue('');
  };

  const handleAnalyze = async (record) => {
    setAnalysis((prev) => ({ ...prev, [record.id]: { loading: true } }));
    try {
      const result = await analyzeRecord(record, bloodTests);
      setAnalysis((prev) => ({ ...prev, [record.id]: { loading: false, blocks: result.blocks } }));
    } catch (err) {
      setAnalysis((prev) => ({
        ...prev,
        [record.id]: { loading: false, error: err?.message || 'Analysis failed.' },
      }));
    }
  };

  const updateExtraction = (record, collection, index, patch) => {
    const items = Array.isArray(record[collection]) ? record[collection] : [];
    updateMedicalRecord(record.id, {
      [collection]: items.map((item, itemIndex) => itemIndex === index
        ? { ...item, ...patch }
        : item),
    });
  };

  const handleReviewLab = (record, index, status) => {
    const item = record.extracted?.[index];
    if (!item) return;
    if (status === 'human-approved') {
      const normalized = normalizeLabObservation(item);
      if (!Number.isFinite(Number(item.value)) || normalized.unitStatus === 'incompatible') return;
    }
    updateExtraction(record, 'extracted', index, {
      validationStatus: status === 'human-approved' ? 'human-approved' : 'excluded-by-reviewer',
      reviewedAt: new Date().toISOString(),
    });
  };

  const handleReviewField = (record, kind, index, status) => {
    const fields = record.structuredFields || {};
    const items = Array.isArray(fields[kind]) ? fields[kind] : [];
    if (!items[index]) return;
    updateMedicalRecord(record.id, {
      structuredFields: {
        ...fields,
        [kind]: items.map((item, itemIndex) => itemIndex === index
          ? {
              ...item,
              validationStatus: status === 'human-approved' ? 'human-approved' : 'excluded-by-reviewer',
              reviewedAt: new Date().toISOString(),
            }
          : item),
      },
    });
  };

  const handleImport = (record) => {
    if (record.imported) return;
    const labs = Array.isArray(record.extracted) ? record.extracted : [];
    const fields = record.structuredFields || {};
    const structured = ['diagnoses', 'medications', 'observations', 'imaging']
      .flatMap((kind) => (Array.isArray(fields[kind]) ? fields[kind] : []).map((item) => ({ ...item, kind })));
    const reviewItems = [...labs, ...structured];
    if (!reviewItems.length || reviewItems.some((item) => !['human-approved', 'excluded-by-reviewer'].includes(item.validationStatus))) {
      return;
    }

    const source = `Uploaded: ${record.displayName || record.originalName}`;
    const importedAt = new Date().toISOString();
    const provenanceFor = (item, normalizedLab = null) => ({
      ...(item.provenance && typeof item.provenance === 'object' ? item.provenance : {}),
      sourceDocumentId: record.id,
      filename: record.originalName || record.displayName,
      originalName: normalizedLab?.originalName || item.originalName || item.name,
      originalUnit: normalizedLab?.originalUnit ?? item.originalUnit ?? item.unit ?? null,
      canonicalCode: normalizedLab?.canonicalCode || null,
      unitStatus: normalizedLab?.unitStatus || null,
      extractionMethod: item.extractionMethod || record.extractionMethod || 'method not recorded',
      extractionConfidence: item.extractionConfidence || null,
      observationDateSource: item.date ? 'document value; human-reviewed' : 'not stated; not inferred from upload date',
      transformations: normalizedLab?.provenance?.unitNormalization
        || item.provenance?.unitNormalization
        || 'no unit conversion performed',
      transformationHistory: normalizedLab ? [
        { operation: 'terminology mapping', result: normalizedLab.provenance.terminologyMapping },
        { operation: 'unit normalization', result: normalizedLab.provenance.unitNormalization },
        { operation: 'unit conversion', result: 'not performed' },
      ] : [
        { operation: item.extractionMethod || record.extractionMethod || 'field extraction', result: 'human-reviewed; source text preserved' },
      ],
    });

    const approvedLabs = labs
      .filter((item) => item.validationStatus === 'human-approved')
      .map((item) => {
        const normalized = normalizeLabObservation(item);
        return {
          ...normalized,
          id: item.id,
          panel: item.panel || 'Custom',
          value: Number(item.value),
          date: item.date || null,
          observedAt: item.date || null,
          uploadedAt: record.uploadedAt || null,
          recordedAt: importedAt,
          source,
          sourceClass: 'real-user',
          subjectId: PRIMARY_PROFILE_ID,
          validationStatus: 'human-approved',
          extractionMethod: item.extractionMethod || record.extractionMethod,
          extractionConfidence: item.extractionConfidence || null,
          referenceSource: item.referenceSource || (item.referenceRange ? 'source-provided' : null),
          provenance: provenanceFor(item, normalized),
        };
      });
    if (approvedLabs.length) addBloodTests(approvedLabs);

    structured
      .filter((item) => item.validationStatus === 'human-approved')
      .forEach((item) => {
        const sourceFields = {
          source,
          sourceClass: 'real-user',
          validationStatus: 'human-approved',
          recordedAt: importedAt,
          date: item.date || null,
          provenance: provenanceFor(item),
        };
        if (item.kind === 'diagnoses') {
          addProfileRecord(PRIMARY_PROFILE_ID, 'diagnoses', {
            ...sourceFields,
            name: item.name,
            onsetDate: item.date || null,
            verification: 'document-extracted; human-reviewed',
          });
        } else if (item.kind === 'medications') {
          addProfileRecord(PRIMARY_PROFILE_ID, 'meds', {
            ...sourceFields,
            name: item.name,
            dose: item.dose || null,
            status: 'not stated',
            verification: 'document-extracted; human-reviewed',
          });
        } else if (item.kind === 'observations') {
          addProfileRecord(PRIMARY_PROFILE_ID, 'notes', {
            ...sourceFields,
            title: item.name,
            text: item.sourceText || item.name,
            verification: 'document-extracted; human-reviewed',
          });
        } else if (item.kind === 'imaging') {
          addProfileRecord(PRIMARY_PROFILE_ID, 'imaging', {
            ...sourceFields,
            name: item.name,
            modality: item.modality,
            studyDescription: item.studyDescription || null,
            bodyPart: item.bodyPart || null,
            manufacturer: item.manufacturer || null,
            observedAt: item.date || null,
            interpretation: 'Metadata only; image pixels and diagnosis were not analyzed.',
          });
        }
      });

    updateMedicalRecord(record.id, {
      imported: true,
      importedAt,
      validationStatus: 'human-review-complete',
    });
  };

  return (
    <>
      <PrivacyNotice />

      <Panel
        title="Upload medical records"
        subtitle="PDF, PNG, JPG, JPEG, CSV, TXT or JSON · text extraction runs locally; image OCR is not implemented"
        aside={<Badge tone="proto">local only</Badge>}
      >
        <FileDropzone onFiles={handleFiles} />
        <p className="muted-small">
          Uploaded files are associated with the primary profile. Structured fields remain review-pending until approved; original file bytes are not retained after the current page session.
        </p>
      </Panel>

      <Panel
        title="Uploaded files"
        subtitle={`${medicalRecords.length} record${medicalRecords.length === 1 ? '' : 's'} · pipeline: upload → extract → human review → import`}
      >
        {medicalRecords.length === 0 ? (
          <p className="muted-small">No files uploaded yet.</p>
        ) : (
          <div className="record-list">
            {medicalRecords.map((record) => (
              <RecordCard
                key={record.id}
                record={record}
                analysis={analysis[record.id]}
                previewOpen={previewId === record.id}
                previewUrl={previewId === record.id ? previewUrl : null}
                renaming={renamingId === record.id}
                renameValue={renameValue}
                onRenameValue={setRenameValue}
                onPreview={() => openPreview(record)}
                onStartRename={() => {
                  setRenamingId(record.id);
                  setRenameValue(record.displayName || record.originalName);
                }}
                onCommitRename={() => handleRename(record)}
                onCancelRename={() => setRenamingId(null)}
                onCategory={(category) => updateMedicalRecord(record.id, { category })}
                onAnalyze={() => handleAnalyze(record)}
                onImport={() => handleImport(record)}
                onEditExtracted={(index, field, value) => updateExtraction(
                  record,
                  'extracted',
                  index,
                  field === 'unit'
                    ? { unit: value, unitCorrectedByReviewer: true }
                    : { [field]: value },
                )}
                onReviewLab={(index, status) => handleReviewLab(record, index, status)}
                onReviewField={(kind, index, status) => handleReviewField(record, kind, index, status)}
                bloodTests={bloodTests}
                onDelete={() => deleteMedicalRecord(record.id)}
              />
            ))}
          </div>
        )}
      </Panel>

      <MedicalDisclaimer />
    </>
  );
}

function RecordCard({
  record,
  analysis,
  previewOpen,
  previewUrl,
  renaming,
  renameValue,
  onRenameValue,
  onPreview,
  onStartRename,
  onCommitRename,
  onCancelRename,
  onCategory,
  onAnalyze,
  onImport,
  onEditExtracted,
  onReviewLab,
  onReviewField,
  onDelete,
  bloodTests = [],
}) {
  const busy = ['uploading', 'processing', 'analyzing'].includes(record.status);
  const isImage = ['png', 'jpg', 'jpeg'].includes(record.fileType);
  const isPdf = record.fileType === 'pdf';
  const extracted = Array.isArray(record.extracted) ? record.extracted : [];
  const fields = record.structuredFields || {};
  const structured = ['diagnoses', 'medications', 'observations', 'imaging']
    .flatMap((kind) => (Array.isArray(fields[kind]) ? fields[kind].map((item, index) => ({ ...item, kind, index })) : []));
  const reviewItems = [...extracted, ...structured];
  const hasPendingReview = reviewItems.some((item) =>
    !['human-approved', 'excluded-by-reviewer'].includes(item.validationStatus),
  );
  const hasApprovedItems = reviewItems.some((item) => item.validationStatus === 'human-approved');

  return (
    <article className="record-card">
      <div className="record-head">
        <span className={`record-type-icon ${record.fileType}`}>
          <Icon name={TYPE_ICON[record.fileType] ?? 'file'} size={18} />
        </span>
        <div className="record-title">
          {renaming ? (
            <span className="record-rename">
              <input
                value={renameValue}
                onChange={(e) => onRenameValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onCommitRename();
                  if (e.key === 'Escape') onCancelRename();
                }}
                aria-label="Rename file"
                autoFocus
              />
              <button type="button" className="action-button secondary" onClick={onCommitRename}>
                Save
              </button>
              <button type="button" className="action-button secondary" onClick={onCancelRename}>
                Cancel
              </button>
            </span>
          ) : (
            <strong>{record.displayName || record.originalName}</strong>
          )}
          <p className="record-meta">
            .{record.fileType} · {formatBytes(record.sizeBytes)} · uploaded {formatDate(record.uploadedAt)} ·{' '}
            {record.source}
          </p>
        </div>
        <Badge tone={STATUS_TONE[record.status] ?? 'neutral'}>{record.status}</Badge>
      </div>

      <div className="record-controls">
        <label className="inline-select">
          <Icon name="clipboard" size={14} />
          <select
            value={record.category}
            onChange={(e) => onCategory(e.target.value)}
            aria-label="Category"
          >
            {FILE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <div className="record-actions">
          <button type="button" className="action-button secondary" onClick={onPreview}>
            <Icon name="eye" size={14} /> {previewOpen ? 'Close' : 'View'}
          </button>
          <button type="button" className="action-button secondary" onClick={onStartRename}>
            <Icon name="edit" size={14} /> Rename
          </button>
          <button type="button" className="action-button" onClick={onAnalyze} disabled={busy}>
            <Icon name="sparkles" size={14} /> Analyze record
          </button>
          {reviewItems.length > 0 && !record.imported && (
            <button type="button" className="action-button secondary" onClick={onImport}
              disabled={hasPendingReview || !hasApprovedItems}>
              <Icon name="plus" size={14} /> Import approved fields
            </button>
          )}
          {record.imported && <Badge tone="good">Imported after review</Badge>}
          <button type="button" className="action-button secondary danger" onClick={onDelete}>
            <Icon name="trash" size={14} /> Delete
          </button>
        </div>
      </div>

      {busy && (
        <p className="record-status-line">
          <span className="spinner" aria-hidden="true" /> {record.status}…
        </p>
      )}

      {record.status === 'processed' && record.extractionNote && (
        <p className="record-note">{record.extractionNote}</p>
      )}
      {record.extractionMethod && (
        <p className="muted-small">
          Method: {record.extractionMethod} · {record.documentType || 'document type not classified'} · validation: {record.validationStatus || 'not stated'}
        </p>
      )}
      {record.status === 'error' && (
        <p className="record-note error">{record.extractionNote || 'Processing failed.'}</p>
      )}

      {record.extracted?.length > 0 && (
        <div className="mini-table-wrap record-extracted">
          <table className="data-table">
            <thead>
              <tr>
                <th>Analyte</th>
                <th>Value</th>
                <th>Unit</th>
                <th>Reference range</th>
                <th>Observation date</th>
                <th>Source / review</th>
                <th>Decision</th>
              </tr>
            </thead>
            <tbody>
              {record.extracted.map((e, i) => (
                <tr key={e.id || i}>
                  <td>{e.name}<div className="muted-small">Original: {e.originalName || e.name}</div></td>
                  <td className="num">
                    <input type="number" step="any" value={e.value ?? ''}
                      aria-label={`Value for ${e.name}`}
                      onChange={(event) => onEditExtracted(i, 'value', event.target.value)} />
                  </td>
                  <td>
                    <input value={e.unit || ''} aria-label={`Unit for ${e.name}`}
                      onChange={(event) => onEditExtracted(i, 'unit', event.target.value || null)} />
                    {e.originalUnit && e.originalUnit !== e.unit && (
                      <div className="muted-small">Source unit: {e.originalUnit}</div>
                    )}
                    {normalizeLabObservation(e).unitStatus === 'incompatible' && (
                      <div className="record-note error">Unit is not listed for this mapped test.</div>
                    )}
                    {normalizeLabObservation(e).unitStatus === 'missing' && (
                      <div className="muted-small">No unit extracted; verify the source before review.</div>
                    )}
                  </td>
                  <td>{e.referenceRange ?? 'not supplied'}</td>
                  <td>
                    <input type="date" value={e.date || ''} aria-label={`Observation date for ${e.name}`}
                      onChange={(event) => onEditExtracted(i, 'date', event.target.value || null)} />
                    {!e.date && <div className="muted-small">Not stated; upload date is not used.</div>}
                  </td>
                  <td>
                    <span>Page {e.provenance?.page || '—'}, line {e.provenance?.line || '—'}</span>
                    <div className="muted-small">
                      {e.extractionConfidence?.level || 'confidence method not recorded'} · {e.validationStatus || 'pending-human-review'}
                    </div>
                    {(() => {
                      const issue = labReviewIssue(e, extracted, bloodTests);
                      return issue ? (
                        <div className="record-note error">
                          {issue.type === 'duplicate' ? 'Possible exact duplicate' : 'Conflicting same-date value'}; compare with the stored record.
                        </div>
                      ) : null;
                    })()}
                  </td>
                  <td>
                    {e.validationStatus === 'human-approved' || e.validationStatus === 'excluded-by-reviewer'
                      ? <Badge tone={e.validationStatus === 'human-approved' ? 'good' : 'neutral'}>{e.validationStatus}</Badge>
                      : (
                        <div className="record-actions">
                          <button type="button" className="action-button secondary"
                            disabled={!Number.isFinite(Number(e.value)) || normalizeLabObservation(e).unitStatus === 'incompatible'}
                            onClick={() => onReviewLab(i, 'human-approved')}>
                            {labReviewIssue(e, extracted, bloodTests)?.type === 'conflict'
                              ? 'Approve conflict after review'
                              : labReviewIssue(e, extracted, bloodTests)?.type === 'duplicate'
                                ? 'Approve duplicate after review'
                                : 'Approve'}
                          </button>
                          <button type="button" className="action-button secondary"
                            onClick={() => onReviewLab(i, 'excluded')}>Exclude</button>
                        </div>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {record.dateCandidates?.length > 0 && (
        <div className="record-note">
          <strong>Document date candidates (not assigned to observations):</strong>
          {record.dateCandidates.map((candidate) => (
            <div key={candidate.id}>
              {candidate.label}: “{candidate.rawText}” · {candidate.date || candidate.status} · page {candidate.provenance?.page}, line {candidate.provenance?.line}
            </div>
          ))}
        </div>
      )}

      {structured.length > 0 && (
        <div className="record-extracted">
          <h4>Other extracted fields — human review required</h4>
          {structured.map((item) => (
            <div className="info-card" key={item.id}>
              <strong>{item.kind === 'imaging' ? 'Imaging metadata' : `${item.kind.slice(0, -1)}: ${item.name}`}</strong>
              {item.dose && <span> · {item.dose}</span>}
              {item.modality && <span> · Modality: {item.modality}</span>}
              {item.date && <span> · Study date: {item.date}</span>}
              {item.studyDescription && <span> · {item.studyDescription}</span>}
              <p>
                {item.sourceText || item.studyDescription || 'Structured metadata'} ·{' '}
                {item.provenance?.jsonPath
                  ? `JSON ${item.provenance.jsonPath}`
                  : `page ${item.provenance?.page || '—'}, line ${item.provenance?.line || '—'}`} ·{' '}
                {item.extractionConfidence?.level || 'confidence method not recorded'}
              </p>
              {item.validationStatus === 'human-approved' || item.validationStatus === 'excluded-by-reviewer'
                ? <Badge tone={item.validationStatus === 'human-approved' ? 'good' : 'neutral'}>{item.validationStatus}</Badge>
                : (
                  <div className="record-actions">
                    <button type="button" className="action-button secondary"
                      onClick={() => onReviewField(item.kind, item.index, 'human-approved')}>Approve</button>
                    <button type="button" className="action-button secondary"
                      onClick={() => onReviewField(item.kind, item.index, 'excluded')}>Exclude</button>
                  </div>
                )}
            </div>
          ))}
        </div>
      )}

      {reviewItems.length > 0 && !record.imported && hasPendingReview && (
        <p className="record-note">Review every extracted candidate before importing. Pending values are not patient records.</p>
      )}

      {previewOpen && (
        <div className="record-preview">
          {isImage && previewUrl && <img src={previewUrl} alt={record.displayName} />}
          {isPdf && previewUrl && (
            <iframe title={record.displayName} src={previewUrl} className="record-preview-pdf" />
          )}
          {isTextType(record.fileType) && (
            <pre className="record-preview-text">
              {record.textPreview || '(no text content stored)'}
            </pre>
          )}
          {!isImage && !isPdf && !isTextType(record.fileType) && (
            <p className="muted-small">Preview not available for this type.</p>
          )}
          {isTextType(record.fileType) && !record.textPreview && previewUrl && (
            <p className="muted-small">Original file retained locally for re-processing.</p>
          )}
        </div>
      )}

      {analysis?.loading && (
        <p className="record-status-line">
          <span className="spinner" aria-hidden="true" /> analyzing…
        </p>
      )}
      {analysis?.error && <p className="record-note error">{analysis.error}</p>}
      {analysis?.blocks && <AnswerBlocks blocks={analysis.blocks} />}
    </article>
  );
}
