import { describe, expect, it } from 'vitest';
import { buildUnifiedPatientIntelligence } from './unifiedPatientIntelligence.js';

const primary = { id: 'profile-self', name: 'Primary', isPrimary: true };
const secondary = { id: 'profile-family', name: 'Family member', isPrimary: false };

describe('unified patient and longitudinal intelligence', () => {
  it('normalizes primary-profile records across existing stores with provenance and neutral trends', () => {
    const result = buildUnifiedPatientIntelligence({
      profile: primary,
      records: {
        labs: [{
          id: 'own-lab',
          name: 'Glucose',
          value: '101',
          unit: 'mg/dL',
          date: '2026-01-02',
          source: 'Patient-entered',
        }],
        meds: [{ id: 'med-1', name: 'Metformin', startDate: '2026-01-01', status: 'current', source: 'Patient-entered' }],
        diagnoses: [{ id: 'dx-1', name: 'Type 2 diabetes', status: 'uncertain', source: 'Patient-entered' }],
      },
      appData: {
        bloodTests: [{
          id: 'global-lab',
          name: 'Glucose',
          value: 95,
          unit: 'mg/dL',
          date: '2025-12-01',
          source: 'Hospital import',
        }],
        geneticRecords: [{
          id: 'gene-1',
          gene: 'GENE1',
          variant: 'rs123',
          zygosity: 'Heterozygous',
          source: 'Research dataset',
        }],
        medicalRecords: [{
          id: 'image-1',
          displayName: 'scan.dcm',
          category: 'Imaging',
          fileType: 'dicom',
          uploadedAt: '2026-01-03T10:00:00Z',
          source: 'Hospital import',
        }],
      },
    });

    expect(result.entities.map((entity) => entity.type)).toEqual(expect.arrayContaining([
      'lab',
      'lab',
      'diagnosis',
      'medication',
      'genomic',
      'imaging',
    ]));
    expect(result.provenance.globalStoresIncluded).toBe(true);
    expect(result.labTrends[0]).toMatchObject({
      name: 'Glucose',
      count: 2,
      current: { value: 101 },
      previous: { value: 95 },
      direction: 'increasing',
    });
    expect(result.modalityStatus.imaging).toMatchObject({ status: 'metadata-only', count: 1 });
    expect(result.modalityStatus.imaging.interpretation).toMatch(/not implemented/i);
    expect(result.entities.find((entity) => entity.sourceReference === 'gene-1').provenance.clinicalInterpretation)
      .toMatch(/no variant interpretation/i);
  });

  it('never mixes primary global records into a secondary profile', () => {
    const result = buildUnifiedPatientIntelligence({
      profile: secondary,
      records: {
        labs: [{ id: 'family-lab', name: 'ALT', value: 20, unit: 'U/L', date: '2026-03-01', source: 'Patient-entered' }],
      },
      appData: {
        bloodTests: [{ id: 'owner-lab', name: 'Glucose', value: 999, unit: 'mg/dL', date: '2026-03-01', source: 'Synthetic Demo Data' }],
        medicalRecords: [{ id: 'owner-document', displayName: 'owner.txt', source: 'Synthetic Demo Data' }],
        geneticRecords: [{ id: 'owner-gene', gene: 'OWNER', variant: 'rs1', source: 'Synthetic Demo Data' }],
      },
    });

    expect(result.entities.map((entity) => entity.sourceReference)).toEqual(['family-lab']);
    expect(result.provenance.globalStoresExcludedForSecondaryProfiles).toBe(true);
    expect(result.entities[0].subjectId).toBe(secondary.id);
  });

  it('connects only reviewed imaging metadata to the timeline without interpreting pixels', () => {
    const result = buildUnifiedPatientIntelligence({
      profile: primary,
      records: {
        imaging: [{
          id: 'dicom-study-1',
          name: 'CT · Chest CT · CHEST',
          modality: 'CT',
          studyDescription: 'Chest CT',
          bodyPart: 'CHEST',
          observedAt: '2026-03-04',
          source: 'Uploaded: study-dicom.json',
          sourceClass: 'real-user',
          validationStatus: 'human-approved',
          interpretation: 'Metadata only; image pixels and diagnosis were not analyzed.',
          provenance: { sourceDocumentId: 'document-1', jsonPath: '/0', patientIdentifiersExcluded: true },
        }],
      },
    });

    expect(result.modalityStatus.imaging).toMatchObject({ status: 'metadata-only', count: 1 });
    expect(result.timeline[0]).toMatchObject({
      type: 'imaging',
      name: 'CT · Chest CT · CHEST',
      observedAt: '2026-03-04',
      interpretation: 'Metadata only; image pixels and diagnosis were not analyzed.',
      provenance: {
        store: 'profileRecords.profile-self.imaging',
        sourceReferences: ['dicom-study-1'],
      },
    });
  });

  it('preserves same-date conflicting values and excludes them from trend direction', () => {
    const result = buildUnifiedPatientIntelligence({
      profile: primary,
      appData: {
        bloodTests: [
          { id: 'old', name: 'Glucose', value: 90, unit: 'mg/dL', date: '2026-01-01', source: 'Lab' },
          { id: 'conflict-a', name: 'Glucose', value: 100, unit: 'mg/dL', date: '2026-02-01', source: 'Lab A' },
          { id: 'conflict-b', name: 'Glucose', value: 110, unit: 'mg/dL', date: '2026-02-01', source: 'Lab B' },
        ],
      },
    });

    expect(result.conflicts).toHaveLength(1);
    expect(result.conflicts[0].records.map((record) => record.value)).toEqual([100, 110]);
    expect(result.conflicts[0].resolution).toBe('unresolved');
    expect(result.entities).toHaveLength(3);
    expect(result.labTrends[0]).toMatchObject({ count: 1, direction: 'insufficient' });
  });

  it('does not expose unreviewed document extraction as patient data', () => {
    const result = buildUnifiedPatientIntelligence({
      profile: primary,
      appData: {
        medicalRecords: [{
          id: 'doc-1',
          displayName: 'lab-report.pdf',
          category: 'Laboratory report',
          uploadedAt: '2026-04-03T12:00:00Z',
          source: 'Synthetic Demo Data',
          extracted: [{
            name: 'Creatinine',
            value: 1.1,
            unit: 'mg/dL',
            validationStatus: 'pending-human-review',
          }],
        }],
      },
    });

    const extractedLab = result.entities.find((entity) => entity.type === 'lab');
    expect(extractedLab).toBeUndefined();
    expect(result.entities.some((entity) => entity.type === 'report')).toBe(true);
  });

  it('preserves reviewed extraction provenance and never substitutes ingestion time for observation time', () => {
    const result = buildUnifiedPatientIntelligence({
      profile: primary,
      appData: {
        medicalRecords: [{
          id: 'doc-2',
          displayName: 'lab-report.pdf',
          category: 'Laboratory report',
          uploadedAt: '2026-04-03T12:00:00Z',
          source: 'User upload',
          sourceClass: 'real-user',
          extracted: [{
            id: 'lab-row-1',
            name: 'Creatinine',
            value: 1.1,
            unit: 'mg/dL',
            date: null,
            validationStatus: 'human-approved',
            extractionMethod: 'PDF.js text layer plus rule-based matching',
            extractionConfidence: { level: 'labeled-numeric-pattern', calibrated: false },
            provenance: { page: 2, line: 4, sourceText: 'Creatinine 1.1 mg/dL' },
          }],
        }],
      },
    });

    const extractedLab = result.entities.find((entity) => entity.type === 'lab');
    expect(extractedLab.observedAt).toBeNull();
    expect(extractedLab.recordedAt).toBe('2026-04-03T12:00:00Z');
    expect(extractedLab.provenance).toMatchObject({
      page: 2,
      line: 4,
      validationStatus: 'human-approved',
      extractionConfidence: { level: 'labeled-numeric-pattern', calibrated: false },
    });
    expect(result.labTrends[0].count).toBe(0);
    expect(result.missingData.some((message) => message.includes('no usable observation date'))).toBe(true);
  });

  it('keeps research dataset imports out of patient timelines and lab trends', () => {
    const result = buildUnifiedPatientIntelligence({
      profile: primary,
      appData: {
        bloodTests: [{
          id: 'research-lab',
          name: 'Glucose',
          value: 900,
          unit: 'mg/dL',
          date: '2026-03-01',
          source: 'Uploaded: cohort.csv',
          sourceClass: 'research-dataset',
          dataClass: 'research-dataset',
        }],
        geneticRecords: [{
          id: 'research-gene',
          gene: 'GENE1',
          variant: 'rs1',
          source: 'Uploaded: variants.vcf',
          sourceClass: 'research-dataset',
        }],
      },
    });

    expect(result.entities).toEqual([]);
    expect(result.labTrends).toEqual([]);
  });

  it('keeps incomplete records visible and reports malformed inputs instead of inventing defaults', () => {
    const result = buildUnifiedPatientIntelligence({
      profile: secondary,
      records: { labs: [null, [], { id: 'incomplete', value: 12 }] },
      appData: null,
    });

    expect(result.entities).toHaveLength(1);
    expect(result.entities[0].normalizationStatus).toBe('incomplete');
    expect(result.entities[0].normalizationErrors).toContain('Entity code or display name is missing');
    expect(result.missingData).toContain('2 malformed record item(s) were skipped during normalization.');
    expect(result.quality.dimensions.schemaIntegrity.score).toBe(0);
  });
});
