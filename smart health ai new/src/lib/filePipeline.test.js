import { beforeEach, describe, expect, it, vi } from 'vitest';

const pdfjs = vi.hoisted(() => ({
  GlobalWorkerOptions: {},
  getDocument: vi.fn(),
}));

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => pdfjs);

import { parseLabJson, parseLabText, runPipeline } from './filePipeline.js';

const noWait = async () => {};
const pdfFile = {
  name: 'lab-report.pdf',
  size: 12,
  arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
};

function mockPdfDocument(textLines) {
  const document = {
    numPages: textLines.length,
    getPage: vi.fn(async (pageNumber) => ({
      getTextContent: async () => ({
        items: [{ str: textLines[pageNumber - 1], hasEOL: true }],
      }),
    })),
    destroy: vi.fn(async () => {}),
  };
  pdfjs.getDocument.mockReturnValue({ promise: Promise.resolve(document) });
  return document;
}

describe('medical document extraction pipeline', () => {
  beforeEach(() => {
    pdfjs.getDocument.mockReset();
    pdfjs.GlobalWorkerOptions.workerSrc = '';
  });

  it('extracts PDF text locally with page/line provenance and keeps candidates review-pending', async () => {
    const document = mockPdfDocument([
      'Laboratory results:\nGlucose: 112 mg/dL (ref 70-99)',
      'Collection date: 2026-03-11',
      'Diagnosis: Hypertension',
      'Medication: Lisinopril 10 mg daily',
      'Clinical finding: Reports dizziness',
    ]);

    const result = await runPipeline(pdfFile, { wait: noWait, category: 'Medical Report' });

    expect(result.error).toBeNull();
    expect(result.documentType).toBe('laboratory-report');
    expect(result.extractionMethod).toContain('PDF.js');
    expect(result.extracted).toHaveLength(1);
    expect(result.extracted[0]).toMatchObject({
      name: 'Glucose',
      value: 112,
      date: null,
      validationStatus: 'pending-human-review',
      provenance: { page: 1, line: 2, section: 'Laboratory results' },
    });
    expect(result.dateCandidates[0]).toMatchObject({
      date: '2026-03-11',
      status: 'unambiguous',
      validationStatus: 'pending-human-review',
      provenance: { page: 2, line: 1 },
    });
    expect(result.structuredFields.diagnoses[0].name).toBe('Hypertension');
    expect(result.structuredFields.medications[0]).toMatchObject({ name: 'Lisinopril', dose: '10 mg' });
    expect(result.structuredFields.observations[0].name).toBe('Reports dizziness');
    expect(document.destroy).toHaveBeenCalledOnce();
    expect(pdfjs.getDocument).toHaveBeenCalledWith(expect.objectContaining({ isEvalSupported: false }));
  });

  it('does not parse ambiguous dates or assign a document date to a laboratory observation', async () => {
    mockPdfDocument([
      'Glucose: 90 mg/dL',
      'Collection date: 03/04/2026',
    ]);

    const result = await runPipeline(pdfFile, { wait: noWait });

    expect(result.dateCandidates[0]).toMatchObject({ date: null, status: 'ambiguous' });
    expect(result.extracted[0].date).toBeNull();
  });

  it('surfaces malformed PDFs and never returns success-shaped extracted records', async () => {
    pdfjs.getDocument.mockReturnValue({ promise: Promise.reject(new Error('Invalid PDF structure')) });

    const result = await runPipeline(pdfFile, { wait: noWait });

    expect(result.error).toContain('Invalid PDF structure');
    expect(result.extractionAvailable).toBe(false);
    expect(result.extracted).toEqual([]);
  });

  it('preserves source line metadata, reports incompatible units, and skips nonnumeric rows', () => {
    const rows = parseLabText([
      'Glucose,90,mg/dL,70-99',
      'Glucose,not-a-number,mg/dL',
      'Glucose: 3 mmHg',
    ].join('\n'), { pageNumber: 2 });

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      originalName: 'Glucose',
      name: 'Glucose',
      validationStatus: 'pending-human-review',
      extractionMethod: 'delimited-row-parser',
      provenance: { page: 2, line: 1 },
    });
    expect(rows[1].unitStatus).toBe('incompatible');
    expect(parseLabJson('{bad json').parseError).toContain('not valid');
  });

  it('records structured JSON dates as reviewable observations and keeps image OCR unsupported', async () => {
    const jsonFile = new File([
      JSON.stringify({
        tests: [{ name: 'Glucose', value: 90, unit: 'mg/dL', date: '2026-02-01' }],
        diagnoses: ['Asthma'],
      }),
    ], 'records.json', { type: 'application/json' });
    const result = await runPipeline(jsonFile, { wait: noWait });
    const imageResult = await runPipeline({ name: 'scan.png', size: 2 }, { wait: noWait });

    expect(result.extracted[0]).toMatchObject({
      date: '2026-02-01',
      validationStatus: 'pending-human-review',
      provenance: { jsonPath: '/tests/0' },
    });
    expect(result.structuredFields.diagnoses[0].validationStatus).toBe('pending-human-review');
    expect(imageResult.extractionAvailable).toBe(false);
    expect(imageResult.extractionMethod).toContain('metadata-only');
  });

  it('imports only whitelisted DICOM JSON metadata and keeps it review-gated', async () => {
    const dicomFile = new File([JSON.stringify({
      '00080060': { vr: 'CS', Value: ['CT'] },
      '00080020': { vr: 'DA', Value: ['20260304'] },
      '00081030': { vr: 'LO', Value: ['Chest CT'] },
      '00180015': { vr: 'CS', Value: ['CHEST'] },
      '00080070': { vr: 'LO', Value: ['Example Manufacturer'] },
      '00100010': { vr: 'PN', Value: [{ Alphabetic: 'Do Not Store' }] },
      '00100020': { vr: 'LO', Value: ['patient-id-secret'] },
      '0020000D': { vr: 'UI', Value: ['study-uid-secret'] },
      '7FE00010': { vr: 'OB', InlineBinary: 'pixel-data-secret' },
    })], 'chest-dicom.json', { type: 'application/json' });

    const result = await runPipeline(dicomFile, { wait: noWait });
    const serialized = JSON.stringify(result);

    expect(result).toMatchObject({
      error: null,
      extractionAvailable: true,
      documentType: 'imaging-metadata',
      validationStatus: 'pending-human-review',
      extractionMethod: 'local DICOM JSON tag whitelist; no pixel or image processing',
    });
    expect(result.structuredFields.imaging[0]).toMatchObject({
      modality: 'CT',
      studyDescription: 'Chest CT',
      bodyPart: 'CHEST',
      date: '2026-03-04',
      validationStatus: 'pending-human-review',
      provenance: { jsonPath: '/', patientIdentifiersExcluded: true, sourceText: null },
    });
    expect(serialized).not.toContain('Do Not Store');
    expect(serialized).not.toContain('patient-id-secret');
    expect(serialized).not.toContain('study-uid-secret');
    expect(serialized).not.toContain('pixel-data-secret');
  });

  it('does not import DICOM metadata without a supported modality', async () => {
    const dicomFile = new File([JSON.stringify({
      '0020000D': { vr: 'UI', Value: ['study-uid-secret'] },
      '00100010': { vr: 'PN', Value: [{ Alphabetic: 'Do Not Store' }] },
    })], 'incomplete-dicom.json', { type: 'application/json' });

    const result = await runPipeline(dicomFile, { wait: noWait });

    expect(result.documentType).toBe('imaging-metadata');
    expect(result.extractionAvailable).toBe(false);
    expect(result.structuredFields.imaging).toEqual([]);
    expect(result.extractionNote).toMatch(/no supported study with a valid modality/i);
    expect(JSON.stringify(result)).not.toContain('study-uid-secret');
  });
});
