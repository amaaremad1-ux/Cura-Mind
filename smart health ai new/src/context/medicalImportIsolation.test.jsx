import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppDataProvider, useAppData } from './AppDataContext.jsx';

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

function ImportHarness({ file }) {
  const { importResearchFile, bloodTests, hubItems } = useAppData();
  return (
    <>
      <button type="button" onClick={() => importResearchFile(file, { subjectId: 'study-subject-1' })}>
        Import research dataset
      </button>
      <output data-testid="research-lab">{JSON.stringify(bloodTests.find((item) => item.sourceClass === 'research-dataset'))}</output>
      <output data-testid="research-hub">{JSON.stringify(hubItems[0])}</output>
    </>
  );
}

describe('research dataset patient-data isolation', () => {
  it('keeps missing observation dates null and persists research-only provenance', async () => {
    const store = memoryStore();
    const file = new File(['Glucose,90,mg/dL,70-99'], 'cohort-lab.csv', { type: 'text/csv' });
    render(
      <AppDataProvider store={store} authStatus="disabled">
        <ImportHarness file={file} />
      </AppDataProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Import research dataset' }));
    await waitFor(() => {
      const imported = JSON.parse(screen.getByTestId('research-lab').textContent);
      expect(imported).toMatchObject({
        date: null,
        sourceClass: 'research-dataset',
        dataClass: 'research-dataset',
        subjectId: 'study-subject-1',
        provenance: {
          filename: 'cohort-lab.csv',
          observationDateSource: 'missing; not inferred from upload date',
        },
      });
    });
    await waitFor(() => {
      expect(JSON.parse(screen.getByTestId('research-hub').textContent).linked.labIds).toHaveLength(1);
    });
    await waitFor(() => {
      expect(store.getSnapshot().bloodTests.some((item) =>
        item.sourceClass === 'research-dataset' && item.date === null,
      )).toBe(true);
    });
  });
});
