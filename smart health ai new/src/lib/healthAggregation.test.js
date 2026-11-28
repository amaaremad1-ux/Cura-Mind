import { describe, expect, it } from 'vitest';
import { buildProfileHealthSnapshot } from './healthAggregation.js';

describe('research and patient record separation', () => {
  it('excludes research dataset labs and variants from the primary patient summary', () => {
    const snapshot = buildProfileHealthSnapshot({
      profile: { id: 'profile-self', isPrimary: true },
      records: {},
      appStore: {
        bloodTests: [
          { id: 'patient-lab', name: 'Glucose', value: 95, unit: 'mg/dL', date: '2026-01-01' },
          { id: 'research-lab', name: 'Glucose', value: 900, unit: 'mg/dL', date: '2026-01-01', dataClass: 'research-dataset' },
        ],
        geneticRecords: [
          { id: 'patient-gene', gene: 'GENE1', variant: 'rs1' },
          { id: 'research-gene', gene: 'GENE2', variant: 'rs2', sourceClass: 'research-dataset' },
        ],
      },
    });

    expect(snapshot.labs.map((record) => record.id)).toEqual(['patient-lab']);
    expect(snapshot.genes.map((record) => record.gene)).toEqual(['GENE1']);
    expect(snapshot.counts.labs).toBe(1);
    expect(snapshot.sources.find((source) => source.id === 'app-records').detail)
      .toContain('research-dataset records excluded');
  });
});
