const DICOM_TAGS = Object.freeze({
  modality: '00080060',
  studyDate: '00080020',
  studyDescription: '00081030',
  bodyPart: '00180015',
  manufacturer: '00080070',
});

const RECOGNIZED_TAGS = new Set([
  ...Object.values(DICOM_TAGS),
  '00080018',
  '0020000D',
  '0020000E',
  '00200011',
]);

function firstValue(dataset, tag, maxLength) {
  const item = dataset[tag];
  if (!item || !Array.isArray(item.Value)) return null;
  const value = item.Value[0];
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized && normalized.length <= maxLength ? normalized : null;
}

function dicomStudyDate(value) {
  if (!/^\d{8}$/.test(value || '')) return null;
  const date = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
    ? date
    : null;
}

function studyFromDataset(dataset, index, isArray) {
  const modality = firstValue(dataset, DICOM_TAGS.modality, 16);
  if (!modality || !/^[A-Za-z0-9_-]+$/.test(modality)) return null;

  const studyDescription = firstValue(dataset, DICOM_TAGS.studyDescription, 160);
  const bodyPart = firstValue(dataset, DICOM_TAGS.bodyPart, 80);
  const manufacturer = firstValue(dataset, DICOM_TAGS.manufacturer, 80);
  const rawStudyDate = firstValue(dataset, DICOM_TAGS.studyDate, 16);
  const date = dicomStudyDate(rawStudyDate);
  const label = [modality, studyDescription, bodyPart].filter(Boolean).join(' · ');

  return {
    id: `dicom-study-${index + 1}`,
    name: label || `${modality} imaging study`,
    modality: modality.toUpperCase(),
    studyDescription,
    bodyPart,
    manufacturer,
    date,
    rawStudyDate,
    dateStatus: rawStudyDate ? (date ? 'valid' : 'invalid-or-partial') : 'missing',
    validationStatus: 'pending-human-review',
    extractionMethod: 'local DICOM JSON metadata whitelist; pixel data not processed',
    extractionConfidence: { level: 'explicit-DICOM-tag', calibrated: false },
    provenance: {
      jsonPath: isArray ? `/${index}` : '/',
      sourceTags: Object.values(DICOM_TAGS),
      patientIdentifiersExcluded: true,
      sourceText: null,
    },
  };
}

/**
 * Read a DICOM JSON metadata object without retaining identifiers or pixel data.
 * This is not a DICOM file parser or image-processing implementation.
 */
export function parseDicomJsonMetadata(text) {
  const parsed = JSON.parse(text);
  const datasets = Array.isArray(parsed) ? parsed : [parsed];
  if (datasets.length > 1000) {
    throw new RangeError('DICOM JSON metadata is limited to 1000 study objects per file.');
  }
  const candidates = datasets.filter((dataset) =>
    dataset && typeof dataset === 'object' && !Array.isArray(dataset),
  );
  const recognized = candidates.some((dataset) =>
    Object.keys(dataset).some((tag) => RECOGNIZED_TAGS.has(tag.toUpperCase())),
  );

  if (!recognized) return { recognized: false, studies: [], rejectedDatasetCount: 0 };

  const studies = [];
  let rejectedDatasetCount = 0;
  for (const [index, dataset] of candidates.entries()) {
    if (!Object.keys(dataset).some((tag) => RECOGNIZED_TAGS.has(tag.toUpperCase()))) continue;
    const study = studyFromDataset(dataset, index, Array.isArray(parsed));
    if (study) studies.push(study);
    else rejectedDatasetCount += 1;
  }
  return { recognized: true, studies, rejectedDatasetCount };
}
