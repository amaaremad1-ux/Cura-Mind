import { trendSummary } from './appDataSelectors.js';
import {
  dataQualityScorecard,
  MEDICAL_ENTITY_TYPES,
  normalizeMedicalEntity,
  SOURCE_CLASSES,
} from './unifiedMedicalData.js';
import {
  flagReferenceRange,
  normalizeLabObservation,
  reconcileLabObservations,
} from './labIntelligence.js';
import { PRIMARY_PROFILE_ID } from '../data/healthProfiles.js';

const asArray = (value) => (Array.isArray(value) ? value : []);
const recordArray = (value) => asArray(value).filter((record) =>
  record !== null && typeof record === 'object' && !Array.isArray(record),
);
const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);

function sourceClassFor(record) {
  if (Object.values(SOURCE_CLASSES).includes(record.sourceClass)) return record.sourceClass;
  const source = `${record.source || ''} ${record.origin || ''} ${record.note || ''}`.toLowerCase();
  if (/synthetic|demo/.test(source)) return SOURCE_CLASSES.SYNTHETIC_DEMO;
  if (/research.?dataset|dataset/.test(source)) return SOURCE_CLASSES.RESEARCH_DATASET;
  if (/patient.?entered|entered on dashboard|manual entry|uploaded:|import(?:ed|s)?|hospital import/i.test(source)) {
    return SOURCE_CLASSES.REAL_USER;
  }
  return SOURCE_CLASSES.UNSPECIFIED;
}

function medicalEntity(type, record, profile, sourceReference, provenance = {}) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
  const sourceRecord = type === MEDICAL_ENTITY_TYPES.LAB ? normalizeLabObservation(record) : record;
  const sourceClass = sourceClassFor(sourceRecord);
  const store = provenance.store || 'record';
  const normalized = normalizeMedicalEntity({
    id: `${type}:${store}:${sourceRecord.id || sourceReference || 'unidentified'}`,
    type,
    subjectId: profile.id,
    code: sourceRecord.code || sourceRecord.field || sourceRecord.variant || null,
    name: sourceRecord.name || sourceRecord.label || sourceRecord.gene || sourceRecord.displayName || sourceRecord.originalName,
    value: sourceRecord.value,
    valueText: sourceRecord.valueText,
    unit: sourceRecord.unit,
    observedAt: sourceRecord.observedAt || sourceRecord.date || sourceRecord.onsetDate || sourceRecord.startDate || null,
    recordedAt: sourceRecord.recordedAt || sourceRecord.createdAt || sourceRecord.uploadedAt || null,
    source: text(sourceRecord.source),
    sourceClass,
    sourceReference: text(sourceReference),
    interpretation: text(sourceRecord.interpretation),
    provenance: {
      ...(sourceRecord.provenance && typeof sourceRecord.provenance === 'object'
        ? sourceRecord.provenance
        : {}),
      ...provenance,
      store,
      sourceClass,
      status: text(sourceRecord.status),
      validationStatus: text(sourceRecord.validationStatus),
      extractionMethod: text(sourceRecord.extractionMethod),
      extractionConfidence: sourceRecord.extractionConfidence || null,
      referenceRange: sourceRecord.referenceRange || provenance.referenceRange || null,
      referenceSource: sourceRecord.referenceSource || provenance.referenceSource || null,
      referenceRangeFlag: type === MEDICAL_ENTITY_TYPES.LAB
        ? flagReferenceRange(sourceRecord.value, sourceRecord.referenceRange || provenance.referenceRange)
        : null,
      sourceReferences: sourceReference ? [sourceReference] : [],
    },
  });
  if (!normalized.entity) return null;
  return {
    ...normalized.entity,
    normalizationStatus: normalized.valid ? 'complete' : 'incomplete',
    normalizationErrors: normalized.errors,
  };
}

function fileName(value) {
  return String(value || '').trim().toLowerCase();
}

function importedLabAlreadyStored(record, bloodTests) {
  const names = [record.displayName, record.originalName, record.filename]
    .map(fileName)
    .filter(Boolean);
  if (!names.length) return false;
  return bloodTests.some((lab) => {
    const source = String(lab.source || '');
    if (!/^uploaded:\s*/i.test(source)) return false;
    const uploadedName = fileName(source.replace(/^uploaded:\s*/i, ''));
    return names.includes(uploadedName);
  });
}

function dateKey(value) {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString().slice(0, 10);
}

function chronological(a, b) {
  const left = dateKey(a.observedAt);
  const right = dateKey(b.observedAt);
  if (!left && !right) return String(a.recordedAt || '').localeCompare(String(b.recordedAt || ''));
  if (!left) return 1;
  if (!right) return -1;
  return left.localeCompare(right);
}

function reverseChronological(a, b) {
  const left = dateKey(a.observedAt);
  const right = dateKey(b.observedAt);
  if (left && !right) return -1;
  if (!left && right) return 1;
  return -chronological(a, b);
}

function findConflicts(entities) {
  const groups = new Map();
  for (const entity of entities) {
    if (![MEDICAL_ENTITY_TYPES.LAB, MEDICAL_ENTITY_TYPES.VITAL].includes(entity.type)) continue;
    const day = dateKey(entity.observedAt);
    if (!day || entity.value == null) continue;
    const key = [
      entity.subjectId,
      entity.type,
      String(entity.name || entity.code || '').trim().toLowerCase(),
      day,
      String(entity.unit || '').trim().toLowerCase(),
    ].join('|');
    groups.set(key, [...(groups.get(key) || []), entity]);
  }
  return [...groups.values()]
    .filter((records) => new Set(records.map((record) => record.value)).size > 1)
    .map((records) => ({
      subjectId: records[0].subjectId,
      type: records[0].type,
      name: records[0].name || records[0].code,
      date: dateKey(records[0].observedAt),
      unit: records[0].unit,
      records,
      resolution: 'unresolved',
    }));
}

function buildLabTrends(entities) {
  const groups = new Map();
  for (const entity of entities) {
    if (entity.type !== MEDICAL_ENTITY_TYPES.LAB || entity.value == null) continue;
    const label = String(entity.name || entity.code || 'Unnamed analyte');
    const unit = entity.unit || '';
    const key = `${label.trim().toLowerCase()}|${unit.trim().toLowerCase()}`;
    groups.set(key, [...(groups.get(key) || []), entity]);
  }
  return [...groups.values()].map((records) => {
    const recordsByDay = new Map();
    for (const record of records) {
      const day = dateKey(record.observedAt);
      if (day) recordsByDay.set(day, [...(recordsByDay.get(day) || []), record]);
    }
    const series = [...recordsByDay.values()]
      .filter((sameDay) => new Set(sameDay.map((record) => record.value)).size === 1)
      .map((sameDay) => sameDay[0])
      .sort(chronological);
    const summary = trendSummary(series.map((record) => ({
      date: record.observedAt,
      value: record.value,
      unit: record.unit,
    })));
    return {
      name: series[0]?.name || series[0]?.code || records[0].name || records[0].code || 'Unnamed analyte',
      unit: series[0]?.unit || records[0].unit || '',
      records: series,
      ...summary,
    };
  }).sort((a, b) => a.name.localeCompare(b.name) || a.unit.localeCompare(b.unit));
}

export function buildUnifiedPatientIntelligence(input = {}) {
  const { profile, records: suppliedRecords, appData: suppliedAppData } =
    input && typeof input === 'object' ? input : {};
  const records = suppliedRecords && typeof suppliedRecords === 'object' ? suppliedRecords : {};
  const appData = suppliedAppData && typeof suppliedAppData === 'object' ? suppliedAppData : {};
  if (!profile?.id) {
    return {
      profileId: null,
      profileContext: null,
      entities: [],
      timeline: [],
      labTrends: [],
      conflicts: [],
      labDataIssues: { duplicates: [], conflicts: [], incompatibleUnits: [], mixedUnits: [] },
      missingData: ['No active patient profile is selected.'],
      quality: dataQualityScorecard([]),
      modalityStatus: {},
      provenance: { source: 'AppDataContext', profileScoped: true },
      status: 'unavailable',
    };
  }

  const isPrimary = profile.isPrimary === true || profile.id === PRIMARY_PROFILE_ID;
  const isResearchDatasetRecord = (record) =>
    record.sourceClass === SOURCE_CLASSES.RESEARCH_DATASET ||
    record.dataClass === SOURCE_CLASSES.RESEARCH_DATASET;
  const bloodTests = isPrimary
    ? recordArray(appData.bloodTests).filter((record) => !isResearchDatasetRecord(record))
    : [];
  const medicalRecords = isPrimary ? recordArray(appData.medicalRecords) : [];
  const geneticRecords = isPrimary
    ? recordArray(appData.geneticRecords).filter((record) => !isResearchDatasetRecord(record))
    : [];
  const ownLabs = recordArray(records.labs);
  const ownVitals = recordArray(records.vitals);
  const ownGenes = recordArray(records.genes);
  const diagnoses = recordArray(records.diagnoses);
  const medications = [...recordArray(records.meds), ...recordArray(records.medications)];
  const notes = recordArray(records.notes);
  const imaging = recordArray(records.imaging);
  const rawInputs = [
    ...bloodTests,
    ...(isPrimary ? asArray(appData.medicalRecords) : []),
    ...geneticRecords,
    ...asArray(records.labs),
    ...asArray(records.vitals),
    ...asArray(records.genes),
    ...asArray(records.diagnoses),
    ...asArray(records.meds),
    ...asArray(records.medications),
    ...asArray(records.notes),
    ...asArray(records.imaging),
  ];
  const invalidInputCount = rawInputs.filter((record) =>
    record === null || typeof record !== 'object' || Array.isArray(record),
  ).length;
  const candidates = [];
  const add = (entity) => {
    if (entity) candidates.push(entity);
  };

  for (const record of bloodTests) {
    add(medicalEntity(MEDICAL_ENTITY_TYPES.LAB, record, profile, record.id, {
      store: 'AppDataContext.bloodTests',
      referenceRange: record.referenceRange || null,
      referenceSource: record.referenceSource || null,
    }));
  }
  for (const record of ownLabs) {
    add(medicalEntity(MEDICAL_ENTITY_TYPES.LAB, record, profile, record.id, {
      store: `profileRecords.${profile.id}.labs`,
      referenceRange: record.referenceRange || null,
      referenceSource: record.referenceSource || null,
    }));
  }
  for (const record of ownVitals) {
    add(medicalEntity(MEDICAL_ENTITY_TYPES.VITAL, {
      ...record,
      name: record.name || record.label || record.field,
    }, profile, record.id, { store: `profileRecords.${profile.id}.vitals` }));
  }
  for (const record of geneticRecords) {
    add(medicalEntity(MEDICAL_ENTITY_TYPES.GENOMIC, {
      ...record,
      name: record.gene || record.name,
      code: record.variant || record.code,
      valueText: record.valueText || [
        record.zygosity,
        record.reference && record.alternate ? `${record.reference}>${record.alternate}` : null,
        record.classification,
      ].filter(Boolean).join(' · '),
    }, profile, record.id, {
      store: 'AppDataContext.geneticRecords',
      clinicalInterpretation: 'Research-only or source-reported; no variant interpretation performed.',
    }));
  }
  for (const record of ownGenes) {
    add(medicalEntity(MEDICAL_ENTITY_TYPES.GENOMIC, {
      ...record,
      name: record.gene || record.name,
      code: record.variant || record.code,
      valueText: record.valueText || [
        record.zygosity,
        record.reference && record.alternate ? `${record.reference}>${record.alternate}` : null,
        record.classification,
      ].filter(Boolean).join(' · '),
    }, profile, record.id, {
      store: `profileRecords.${profile.id}.genes`,
      clinicalInterpretation: 'User-entered or source-reported; no variant interpretation performed.',
    }));
  }
  for (const record of diagnoses) {
    add(medicalEntity(MEDICAL_ENTITY_TYPES.DIAGNOSIS, record, profile, record.id, {
      store: `profileRecords.${profile.id}.diagnoses`,
      verification: 'patient-entered; not independently verified',
      status: record.status || 'not stated',
      onsetDate: record.onsetDate || record.date || null,
    }));
  }
  for (const record of medications) {
    add(medicalEntity(MEDICAL_ENTITY_TYPES.MEDICATION, record, profile, record.id, {
      store: `profileRecords.${profile.id}.meds`,
      verification: 'patient-entered; not independently verified',
      dose: record.dose || null,
      route: record.route || null,
      frequency: record.frequency || null,
      status: record.status || 'not stated',
      startDate: record.startDate || null,
      endDate: record.endDate || null,
    }));
  }
  for (const record of notes) {
    add(medicalEntity(MEDICAL_ENTITY_TYPES.OBSERVATION, {
      ...record,
      name: record.title || 'Patient note',
      valueText: record.text || record.valueText,
    }, profile, record.id, {
      store: `profileRecords.${profile.id}.notes`,
      observationType: 'self-reported note',
    }));
  }
  for (const record of imaging) {
    const metadata = [
      record.modality ? `Modality: ${record.modality}` : null,
      record.studyDescription ? `Study: ${record.studyDescription}` : null,
      record.bodyPart ? `Body part: ${record.bodyPart}` : null,
      record.manufacturer ? `Manufacturer: ${record.manufacturer}` : null,
    ].filter(Boolean).join(' · ');
    add(medicalEntity(MEDICAL_ENTITY_TYPES.IMAGING, {
      ...record,
      name: record.name || record.studyDescription || `${record.modality || 'Imaging'} study`,
      valueText: metadata || 'DICOM study metadata; no image pixels were processed.',
      observedAt: record.observedAt || record.date || null,
      interpretation: 'Metadata only; image pixels and diagnosis were not analyzed.',
    }, profile, record.id, {
      store: `profileRecords.${profile.id}.imaging`,
      interpretation: 'Metadata only; image pixels and diagnosis were not analyzed.',
    }));
  }

  for (const record of medicalRecords) {
    const category = `${record.category || ''} ${record.fileType || ''} ${record.displayName || ''}`;
    const isImaging = /\b(image|imaging|radiology|dicom|ultrasound|mri|ct|x-ray|xray)\b/i.test(category);
    add(medicalEntity(
      isImaging ? MEDICAL_ENTITY_TYPES.IMAGING : MEDICAL_ENTITY_TYPES.REPORT,
      {
        ...record,
        name: record.displayName || record.originalName || record.category || 'Medical document',
        observedAt: record.observedAt || null,
        recordedAt: record.recordedAt || record.uploadedAt,
        valueText: isImaging
          ? 'Document metadata only; image pixels were not processed.'
          : `${record.category || 'Medical document'} · ${record.status || 'status not stated'} · ${asArray(record.extracted).filter((item) => item.validationStatus === 'human-approved').length} human-approved value(s)`,
      },
      profile,
      record.id,
      {
        store: 'AppDataContext.medicalRecords',
        fileType: record.fileType || null,
        extractionAvailable: record.extractionAvailable ?? null,
        extractedCount: asArray(record.extracted).length,
        approvedExtractionCount: asArray(record.extracted).filter((item) => item.validationStatus === 'human-approved').length,
        extractionMethod: record.extractionMethod || null,
        extractionValidationStatus: record.validationStatus || null,
        imagingProcessing: isImaging ? 'metadata-only; no image interpretation' : 'not-applicable',
      },
    ));

    if (!importedLabAlreadyStored(record, bloodTests)) {
      for (const extracted of asArray(record.extracted).filter((item) => item.validationStatus === 'human-approved')) {
        add(medicalEntity(MEDICAL_ENTITY_TYPES.LAB, {
          ...extracted,
          recordedAt: record.uploadedAt,
          source: record.source,
          validationStatus: 'human-approved',
        }, profile, record.id, {
          store: 'AppDataContext.medicalRecords.extracted',
          documentName: record.displayName || record.originalName,
          extraction: extracted.extractionMethod || record.extractionMethod || 'method not recorded',
        }));
      }
    }
  }

  const exact = new Set();
  const entities = candidates.filter((entity) => {
    const key = [
      entity.id,
      entity.type,
      entity.subjectId,
      entity.name,
      entity.code,
      entity.value,
      entity.valueText,
      entity.observedAt,
      entity.sourceReference,
    ].join('|');
    if (exact.has(key)) return false;
    exact.add(key);
    return true;
  }).sort(chronological);

  const labDataIssues = reconcileLabObservations(
    entities.filter((entity) => entity.type === MEDICAL_ENTITY_TYPES.LAB),
  );
  const conflicts = [
    ...findConflicts(entities.filter((entity) => entity.type === MEDICAL_ENTITY_TYPES.VITAL)),
    ...labDataIssues.conflicts.map((conflict) => ({
      subjectId: profile.id,
      type: MEDICAL_ENTITY_TYPES.LAB,
      ...conflict,
      resolution: 'unresolved',
    })),
  ];
  const labTrends = buildLabTrends(entities);
  const missingData = [];
  if (!entities.length) missingData.push('No supported medical records are available for this profile.');
  if (invalidInputCount) missingData.push(`${invalidInputCount} malformed record item(s) were skipped during normalization.`);
  const undatedCount = entities.filter((entity) => !dateKey(entity.observedAt)).length;
  if (undatedCount) missingData.push(`${undatedCount} record(s) have no usable observation date; their temporal position is unknown.`);
  for (const trend of labTrends) {
    if (trend.count < 2) {
      missingData.push(`${trend.name}: only ${trend.count} dated numeric measurement(s); a change over time cannot be calculated.`);
    }
  }
  if (conflicts.length) {
    missingData.push(`${conflicts.length} same-date measurement conflict(s) need reconciliation; all conflicting values are preserved.`);
  }
  if (labDataIssues.duplicates.length) {
    missingData.push(`${labDataIssues.duplicates.length} exact laboratory duplicate candidate(s) need review; no record was automatically removed.`);
  }
  if (labDataIssues.incompatibleUnits.length) {
    missingData.push(`${labDataIssues.incompatibleUnits.length} laboratory record(s) have units not listed for the mapped test; values and units were retained without conversion.`);
  }
  if (labDataIssues.mixedUnits.length) {
    missingData.push(`${labDataIssues.mixedUnits.length} same-date laboratory series use different units; no conversion was performed.`);
  }

  const counts = Object.fromEntries(Object.values(MEDICAL_ENTITY_TYPES).map((type) => [
    type,
    entities.filter((entity) => entity.type === type).length,
  ]));
  const dated = entities.map((entity) => dateKey(entity.observedAt)).filter(Boolean).sort();
  const modalityStatus = {
    structuredRecords: { status: counts.lab || counts.vital ? 'available' : 'no-records', count: counts.lab + counts.vital },
    diagnoses: { status: counts.diagnosis ? 'available' : 'no-records', count: counts.diagnosis },
    medications: { status: counts.medication ? 'available' : 'no-records', count: counts.medication },
    genomics: { status: counts.genomic ? 'available' : 'no-records', count: counts.genomic, interpretation: 'No clinical variant interpretation performed.' },
    imaging: { status: counts.imaging ? 'metadata-only' : 'no-records', count: counts.imaging, interpretation: 'Image processing and interpretation are not implemented.' },
    documents: { status: counts.report ? 'metadata-available' : 'no-records', count: counts.report },
  };

  return {
    profileId: profile.id,
    profileName: profile.name || 'Unnamed profile',
    profileContext: {
      name: profile.name || null,
      relation: profile.relation || null,
      age: Number.isFinite(profile.age) ? profile.age : null,
      sex: profile.sex || null,
      heightCm: Number.isFinite(profile.heightCm) ? profile.heightCm : null,
      weightKg: Number.isFinite(profile.weightKg) ? profile.weightKg : null,
      sourceClass: sourceClassFor(profile),
      source: text(profile.source) || (text(profile.note) ? 'Profile note' : 'Profile-field provenance not separately recorded.'),
    },
    dataClass: profile.isSynthetic === true ? SOURCE_CLASSES.SYNTHETIC_DEMO : null,
    entities,
    timeline: entities.slice().sort(reverseChronological),
    labTrends,
    conflicts,
    labDataIssues,
    missingData,
    quality: dataQualityScorecard(entities),
    counts,
    modalityStatus,
    coverage: { firstObserved: dated[0] || null, lastObserved: dated[dated.length - 1] || null },
    provenance: {
      source: 'AppDataContext and active-profile record collections',
      subjectId: profile.id,
      profileScoped: true,
      globalStoresIncluded: isPrimary,
      globalStoresExcludedForSecondaryProfiles: !isPrimary,
      modelsExecuted: false,
    },
    limitations: [
      'This view reconciles stored records only; it does not establish a clinical diagnosis.',
      'Missing historical records cannot be distinguished from records that were never collected.',
      'Conflicting values are preserved and flagged; no automatic winner is selected.',
      'Units are retained as recorded; no automatic unit conversion is performed.',
      'Research-dataset imports are excluded from patient intelligence; mixed or unsupported laboratory units remain separate and unconverted.',
      'Patient-entered diagnoses and medication histories are not independently verified.',
      'Genomic records are displayed as supplied; no clinical variant interpretation is performed.',
      'Imaging documents are indexed as metadata only; image pixels are not processed.',
    ],
    status: entities.length ? 'descriptive-record-summary' : 'insufficient-data',
  };
}
