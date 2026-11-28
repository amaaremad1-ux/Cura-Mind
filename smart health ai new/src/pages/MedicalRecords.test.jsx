import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, useAppData } from '../context/AppDataContext.jsx';
import { PRIMARY_PROFILE_ID } from '../data/healthProfiles.js';
import MedicalRecords from './MedicalRecords.jsx';

const mocks = vi.hoisted(() => ({ runPipeline: vi.fn() }));

vi.mock('../lib/filePipeline.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, runPipeline: mocks.runPipeline };
});

function memoryStore() {
  let snapshot = null;
  return {
    mode: 'local',
    loadSnapshot: () => snapshot,
    saveSnapshot: (value) => {
      snapshot = JSON.parse(JSON.stringify(value));
      return true;
    },
    getSnapshot: () => snapshot,
  };
}

function Probe() {
  const { bloodTests, profileRecords } = useAppData();
  return (
    <>
      <output data-testid="blood-tests">{JSON.stringify(bloodTests)}</output>
      <output data-testid="imaging-records">{JSON.stringify(profileRecords[PRIMARY_PROFILE_ID]?.imaging || [])}</output>
    </>
  );
}

describe('medical document human-review workflow', () => {
  beforeEach(() => mocks.runPipeline.mockReset());

  it('keeps extracted lab candidates out of patient data until reviewed and preserves missing observation dates', async () => {
    const store = memoryStore();
    mocks.runPipeline.mockResolvedValue({
      error: null,
      extracted: [{
        name: 'Glucose',
        originalName: 'Fasting glucose',
        canonicalName: 'Glucose',
        canonicalCode: 'glucose',
        value: 91,
        unit: 'mg/dL',
        date: null,
        referenceRange: '70-99',
        referenceSource: 'source-provided',
        validationStatus: 'pending-human-review',
        extractionMethod: 'rule-based-line-parser',
        extractionConfidence: { level: 'explicit-delimited-fields', calibrated: false },
        provenance: { page: 1, line: 2, sourceText: 'Fasting glucose,91,mg/dL,70-99' },
      }],
      structuredFields: { diagnoses: [], medications: [], observations: [] },
      dateCandidates: [],
      documentType: 'laboratory-report',
      extractionMethod: 'local CSV parser; no generative AI',
      validationStatus: 'pending-human-review',
      extractionAvailable: true,
      extractionNote: 'One structured result; human review is required.',
      textPreview: 'Fasting glucose,91,mg/dL,70-99',
    });

    const { container } = render(
      <AppDataProvider store={store} authStatus="disabled">
        <MedicalRecords />
        <Probe />
      </AppDataProvider>,
    );
    const file = new File(['ignored by mocked parser'], 'glucose.csv', { type: 'text/csv' });
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });

    await screen.findByLabelText('Value for Glucose');
    const uploadCard = screen.getByText('glucose.csv').closest('article');
    expect(JSON.parse(screen.getByTestId('blood-tests').textContent)
      .some((record) => record.source === 'Uploaded: glucose.csv')).toBe(false);
    expect(within(uploadCard).getByRole('button', { name: /Import approved fields/i })).toBeDisabled();

    fireEvent.click(within(uploadCard).getByRole('button', { name: 'Approve' }));
    fireEvent.click(within(uploadCard).getByRole('button', { name: /Import approved fields/i }));

    await waitFor(() => {
      const saved = JSON.parse(screen.getByTestId('blood-tests').textContent);
      const imported = saved.find((record) => record.source === 'Uploaded: glucose.csv');
      expect(imported).toMatchObject({
        name: 'Glucose',
        originalName: 'Fasting glucose',
        value: 91,
        date: null,
        subjectId: 'profile-self',
        validationStatus: 'human-approved',
        provenance: { page: 1, line: 2, observationDateSource: 'not stated; not inferred from upload date' },
      });
      expect(imported.provenance.transformationHistory).toEqual(expect.arrayContaining([
        { operation: 'unit conversion', result: 'not performed' },
      ]));
    });
    await waitFor(() => expect(store.getSnapshot().medicalRecords[0].imported).toBe(true));
  });

  it('blocks an incompatible unit until a reviewer corrects it, retaining the source unit', async () => {
    const store = memoryStore();
    mocks.runPipeline.mockResolvedValue({
      error: null,
      extracted: [{
        name: 'Glucose',
        originalName: 'Glucose',
        value: 91,
        unit: 'mmHg',
        originalUnit: 'mmHg',
        date: '2026-01-02',
        validationStatus: 'pending-human-review',
        extractionMethod: 'rule-based-line-parser',
        provenance: { page: 1, line: 1 },
      }],
      structuredFields: { diagnoses: [], medications: [], observations: [] },
      dateCandidates: [],
      documentType: 'laboratory-report',
      extractionMethod: 'local CSV parser; no generative AI',
      validationStatus: 'pending-human-review',
      extractionAvailable: true,
      extractionNote: 'One structured result; human review is required.',
      textPreview: 'Glucose,91,mmHg',
    });

    const { container } = render(
      <AppDataProvider store={store} authStatus="disabled">
        <MedicalRecords />
        <Probe />
      </AppDataProvider>,
    );
    const file = new File(['ignored'], 'bad-unit.csv', { type: 'text/csv' });
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });

    const unitInput = await screen.findByLabelText('Unit for Glucose');
    const uploadCard = screen.getByText('bad-unit.csv').closest('article');
    const approveButton = within(uploadCard).getByRole('button', { name: 'Approve' });
    expect(approveButton).toBeDisabled();

    fireEvent.change(unitInput, { target: { value: 'mg/dL' } });
    expect(within(uploadCard).getByRole('button', { name: 'Approve' })).toBeEnabled();
    fireEvent.click(within(uploadCard).getByRole('button', { name: 'Approve' }));
    fireEvent.click(within(uploadCard).getByRole('button', { name: /Import approved fields/i }));

    await waitFor(() => {
      const imported = JSON.parse(screen.getByTestId('blood-tests').textContent)
        .find((record) => record.source === 'Uploaded: bad-unit.csv');
      expect(imported).toMatchObject({
        unit: 'mg/dL',
        originalUnit: 'mmHg',
        unitCorrectedByReviewer: true,
        provenance: { originalUnit: 'mmHg' },
      });
      expect(imported.provenance.transformations).toContain('reviewer corrected unit');
    });
  });

  it('requires human approval before importing DICOM JSON metadata into the patient record', async () => {
    const store = memoryStore();
    mocks.runPipeline.mockResolvedValue({
      error: null,
      extracted: [],
      structuredFields: {
        diagnoses: [],
        medications: [],
        observations: [],
        imaging: [{
          id: 'dicom-study-1',
          name: 'CT · Chest CT · CHEST',
          modality: 'CT',
          studyDescription: 'Chest CT',
          bodyPart: 'CHEST',
          manufacturer: 'Example Manufacturer',
          date: '2026-03-04',
          validationStatus: 'pending-human-review',
          extractionMethod: 'local DICOM JSON metadata whitelist; no pixel or image processing',
          extractionConfidence: { level: 'explicit-DICOM-tag', calibrated: false },
          provenance: {
            jsonPath: '/',
            patientIdentifiersExcluded: true,
            sourceText: null,
          },
        }],
      },
      dateCandidates: [],
      documentType: 'imaging-metadata',
      extractionMethod: 'local DICOM JSON tag whitelist; no pixel or image processing',
      validationStatus: 'pending-human-review',
      extractionAvailable: true,
      extractionNote: 'DICOM metadata parsed; review is required.',
    });

    const { container } = render(
      <AppDataProvider store={store} authStatus="disabled">
        <MedicalRecords />
        <Probe />
      </AppDataProvider>,
    );
    const file = new File(['{}'], 'study-dicom.json', { type: 'application/json' });
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });

    const uploadCard = screen.getByText('study-dicom.json').closest('article');
    await within(uploadCard).findByText('Imaging metadata');
    const importButton = within(uploadCard).getByRole('button', { name: /Import approved fields/i });
    expect(importButton).toBeDisabled();
    expect(JSON.parse(screen.getByTestId('imaging-records').textContent)).toEqual([]);

    fireEvent.click(within(uploadCard).getByRole('button', { name: 'Approve' }));
    fireEvent.click(importButton);

    await waitFor(() => {
      expect(JSON.parse(screen.getByTestId('imaging-records').textContent)).toMatchObject([{
        name: 'CT · Chest CT · CHEST',
        modality: 'CT',
        studyDescription: 'Chest CT',
        observedAt: '2026-03-04',
        validationStatus: 'human-approved',
        source: 'Uploaded: study-dicom.json',
        provenance: {
          jsonPath: '/',
          patientIdentifiersExcluded: true,
          filename: 'study-dicom.json',
        },
      }]);
    });
  });
});
