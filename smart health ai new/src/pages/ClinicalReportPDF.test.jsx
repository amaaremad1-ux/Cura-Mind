import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ClinicalReportPDF from './ClinicalReportPDF.jsx';

vi.mock('../context/AppDataContext.jsx', () => ({
  useAppData: () => ({
    profiles: [{ id: 'profile-real', name: 'Supplied Patient', age: 45, sex: 'F', heightCm: 170, weightKg: 68 }],
    activeProfileId: 'profile-real',
    profileRecords: {
      'profile-real': { labs: [], vitals: [], genes: [], notes: [] },
    },
    bloodTests: [
      { id: 'lab-1', name: 'Glucose', value: 96, unit: 'mg/dL', date: '2026-11-01', validationStatus: 'pending-human-review' },
    ],
    conversations: [],
    geneticRecords: [],
    bioSignals: [],
  }),
}));

describe('ClinicalReportPDF', () => {
  it('renders a real supplied laboratory row and no treatment recommendation', () => {
    render(<ClinicalReportPDF />);

    expect(screen.getAllByText('Supplied Patient').length).toBeGreaterThan(0);
    expect(screen.getByText('Glucose')).toBeInTheDocument();
    expect(screen.getByText(/96 mg\/dL/)).toBeInTheDocument();
    expect(screen.getAllByText(/No treatment recommendation|pending-human-review/i).length)
      .toBeGreaterThan(0);
  });
});
