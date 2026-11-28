import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppDataProvider, useAppData } from '../context/AppDataContext.jsx';
import { PRIMARY_PROFILE_ID } from '../data/healthProfiles.js';
import MedicalRecords from './MedicalRecords.jsx';

function memoryStore() {
  let snapshot = null;
  return {
    mode: 'local',
    loadSnapshot: () => snapshot,
    saveSnapshot: (value) => {
      snapshot = JSON.parse(JSON.stringify(value));
      return true;
    },
  };
}

function ImagingRecordsProbe() {
  const { profileRecords } = useAppData();
  return (
    <output data-testid="imaging-records">
      {JSON.stringify(profileRecords[PRIMARY_PROFILE_ID]?.imaging || [])}
    </output>
  );
}

describe('DICOM JSON metadata end-to-end local import', () => {
  it('parses metadata, requires review, and stores only whitelisted profile data', async () => {
    const store = memoryStore();
    render(
      <AppDataProvider store={store} authStatus="disabled">
        <MedicalRecords />
        <ImagingRecordsProbe />
      </AppDataProvider>,
    );
    const file = new File([JSON.stringify({
      '00080060': { vr: 'CS', Value: ['MR'] },
      '00080020': { vr: 'DA', Value: ['20260512'] },
      '00081030': { vr: 'LO', Value: ['Research follow-up MRI'] },
      '00180015': { vr: 'CS', Value: ['BRAIN'] },
      '00100010': { vr: 'PN', Value: [{ Alphabetic: 'Sensitive Patient Name' }] },
      '00100020': { vr: 'LO', Value: ['sensitive-id'] },
      '0020000D': { vr: 'UI', Value: ['sensitive-uid'] },
      '7FE00010': { vr: 'OB', InlineBinary: 'image-pixels' },
    })], 'follow-up-dicom.json', { type: 'application/json' });
    const input = document.querySelector('input[type="file"]');
    fireEvent.change(input, { target: { files: [file] } });

    const card = (await screen.findByText('follow-up-dicom.json')).closest('article');
    await within(card).findByText('Imaging metadata', {}, { timeout: 5000 });
    expect(within(card).getByText(/Review metadata before import/)).toBeTruthy();
    expect(JSON.parse(screen.getByTestId('imaging-records').textContent)).toEqual([]);
    expect(JSON.stringify(store.loadSnapshot())).not.toContain('Sensitive Patient Name');
    expect(JSON.stringify(store.loadSnapshot())).not.toContain('sensitive-id');
    expect(JSON.stringify(store.loadSnapshot())).not.toContain('sensitive-uid');
    expect(JSON.stringify(store.loadSnapshot())).not.toContain('image-pixels');

    fireEvent.click(within(card).getByRole('button', { name: 'Approve' }));
    fireEvent.click(within(card).getByRole('button', { name: /Import approved fields/i }));

    await waitFor(() => {
      const records = JSON.parse(screen.getByTestId('imaging-records').textContent);
      expect(records).toMatchObject([{
        modality: 'MR',
        studyDescription: 'Research follow-up MRI',
        bodyPart: 'BRAIN',
        observedAt: '2026-05-12',
        validationStatus: 'human-approved',
        provenance: {
          jsonPath: '/',
          patientIdentifiersExcluded: true,
          filename: 'follow-up-dicom.json',
        },
      }]);
      expect(JSON.stringify(records)).not.toContain('Sensitive Patient Name');
      expect(JSON.stringify(records)).not.toContain('sensitive-uid');
    });
  });
});
