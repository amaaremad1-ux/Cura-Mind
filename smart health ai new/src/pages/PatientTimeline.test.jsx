import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppDataProvider } from '../context/AppDataContext.jsx';
import HealthDataEntry from '../components/HealthDataEntry.jsx';
import PatientTimeline from './PatientTimeline.jsx';

function createStore(snapshot) {
  let value = snapshot;
  return {
    mode: 'local',
    loadSnapshot: () => value,
    saveSnapshot: (next) => {
      value = JSON.parse(JSON.stringify(next));
      return true;
    },
    getSnapshot: () => value,
  };
}

describe('patient-to-longitudinal intelligence workflow', () => {
  it('carries reviewed document provenance into the timeline evidence and report', async () => {
    const profile = { id: 'profile-self', name: 'Primary profile', relation: 'Self', isPrimary: true };
    const store = createStore({
      medicalRecords: [{
        id: 'doc-reviewed',
        displayName: 'lab-report.pdf',
        originalName: 'lab-report.pdf',
        category: 'Blood Test',
        fileType: 'pdf',
        status: 'processed',
        source: 'User upload',
        sourceClass: 'real-user',
        subjectId: profile.id,
        uploadedAt: '2026-03-12T10:00:00Z',
        imported: true,
        extractionAvailable: true,
        extractionMethod: 'PDF.js text-layer extraction plus deterministic rules',
        extracted: [{
          id: 'candidate-glucose',
          name: 'Glucose',
          value: 112,
          unit: 'mg/dL',
          date: '2026-03-11',
          validationStatus: 'human-approved',
          extractionMethod: 'labeled-value-regex',
          extractionConfidence: { level: 'labeled-numeric-pattern', calibrated: false },
          provenance: { page: 2, line: 4, sourceText: 'Glucose: 112 mg/dL (ref 70-99)' },
        }],
      }],
      bloodTests: [{
        id: 'lab-reviewed',
        name: 'Glucose',
        originalName: 'Glucose',
        canonicalName: 'Glucose',
        canonicalCode: 'glucose',
        value: 112,
        unit: 'mg/dL',
        date: '2026-03-11',
        referenceRange: '70-99',
        referenceSource: 'source-provided',
        source: 'Uploaded: lab-report.pdf',
        sourceClass: 'real-user',
        subjectId: profile.id,
        validationStatus: 'human-approved',
        extractionMethod: 'labeled-value-regex',
        extractionConfidence: { level: 'labeled-numeric-pattern', calibrated: false },
        provenance: {
          sourceDocumentId: 'doc-reviewed',
          page: 2,
          line: 4,
          extractionMethod: 'labeled-value-regex',
          extractionConfidence: { level: 'labeled-numeric-pattern', calibrated: false },
        },
      }],
      geneticRecords: [],
      profiles: [profile],
      activeProfileId: profile.id,
      profileRecords: {
        [profile.id]: { labs: [], vitals: [], genes: [], notes: [], diagnoses: [], meds: [] },
      },
      researchWorkspace: {
        graphNodes: [],
        graphEdges: [],
        evidenceSources: [],
        evidenceClaims: [],
        cohortConfigurations: [],
        cohortAnalyses: [],
        reports: [],
      },
    });

    render(
      <AppDataProvider store={store} authStatus="disabled">
        <PatientTimeline />
      </AppDataProvider>,
    );

    expect(await screen.findByText(/Extraction source: page 2, line 4/)).toBeInTheDocument();
    expect(screen.getByText(/above source-provided reference range \(not a diagnosis\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save longitudinal review report' }));
    expect(await screen.findByText(/Saved report longitudinal-summary/)).toBeInTheDocument();
    await waitFor(() => {
      const workspace = store.getSnapshot().researchWorkspace;
      expect(workspace.evidenceSources).toHaveLength(2);
      expect(workspace.evidenceSources.some((source) =>
        source.qualityDescription.includes('PDF.js text-layer extraction plus deterministic rules'),
      )).toBe(true);
      expect(workspace.reports[0].relatedEntityIds).toContain('lab:AppDataContext.bloodTests:lab-reviewed');
      expect(workspace.reports[0].evidenceReferences).toHaveLength(2);
    });
  });

  it('reconciles profile-owned records, adds medication and diagnosis history, and saves linked evidence/report', async () => {
    const profile = { id: 'family-1', name: 'Family member', relation: 'Parent', isPrimary: false };
    const store = createStore({
      medicalRecords: [],
      bloodTests: [{
        id: 'owner-only',
        name: 'Owner glucose',
        value: 999,
        unit: 'mg/dL',
        date: '2026-03-01',
        source: 'Synthetic Demo Data',
      }],
      geneticRecords: [],
      profiles: [profile],
      activeProfileId: profile.id,
      profileRecords: {
        [profile.id]: {
          labs: [
            { id: 'lab-old', name: 'Glucose', value: 90, unit: 'mg/dL', date: '2026-01-01', source: 'Patient-entered' },
            { id: 'lab-new', name: 'Glucose', value: 95, unit: 'mg/dL', date: '2026-02-01', source: 'Patient-entered' },
          ],
          vitals: [],
          genes: [],
          notes: [],
        },
      },
      researchWorkspace: {
        graphNodes: [],
        graphEdges: [],
        evidenceSources: [],
        evidenceClaims: [],
        cohortConfigurations: [],
        cohortAnalyses: [],
        reports: [],
      },
    });

    render(
      <AppDataProvider store={store} authStatus="disabled">
        <>
          <HealthDataEntry profile={profile} records={store.loadSnapshot().profileRecords[profile.id]} />
          <PatientTimeline />
        </>
      </AppDataProvider>,
    );

    expect(await screen.findByText(/Glucose: 2 dated measurement/)).toBeInTheDocument();
    expect(screen.getByText(/95 mg\/dL on 2026-02-01/)).toBeInTheDocument();
    expect(screen.queryByText('Owner glucose')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Medication (0)' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Medication name' }), {
      target: { value: 'Metformin' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'Medication dose' }), {
      target: { value: '500 mg' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add medication record' }));
    expect(await screen.findByText(/Medication: Metformin/)).toBeInTheDocument();
    expect(screen.getByText(/500 mg/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Diagnosis (0)' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Diagnosis name' }), {
      target: { value: 'Type 2 diabetes' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Diagnosis status' }), {
      target: { value: 'uncertain' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add diagnosis record' }));
    expect(await screen.findByText(/Diagnosis: Type 2 diabetes/)).toBeInTheDocument();
    expect(screen.getByText(/Reported uncertain/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Save longitudinal review report' }));
    expect(await screen.findByText(/Saved report longitudinal-summary/)).toBeInTheDocument();
    await waitFor(() => {
      const workspace = store.getSnapshot().researchWorkspace;
      expect(workspace.evidenceSources).toHaveLength(4);
      expect(workspace.evidenceClaims).toHaveLength(1);
      expect(workspace.reports).toHaveLength(1);
      expect(workspace.reports[0].outputStatus).toBe('needs_human_review');
      expect(workspace.reports[0].evidenceReferences).toHaveLength(4);
      expect(store.getSnapshot().profileRecords[profile.id].meds).toHaveLength(1);
      expect(store.getSnapshot().profileRecords[profile.id].diagnoses).toHaveLength(1);
    });
    const firstEvidenceIds = store.getSnapshot().researchWorkspace.reports[0].evidenceReferences;
    fireEvent.click(screen.getByRole('button', { name: 'Save longitudinal review report' }));
    await waitFor(() => {
      const workspace = store.getSnapshot().researchWorkspace;
      expect(workspace.reports).toHaveLength(2);
      expect(workspace.evidenceSources).toHaveLength(8);
      expect(workspace.reports[0].evidenceReferences).toEqual(firstEvidenceIds);
      expect(workspace.reports[1].evidenceReferences).not.toEqual(firstEvidenceIds);
    });
  });
});
