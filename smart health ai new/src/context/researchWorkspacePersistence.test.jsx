import { describe, expect, it } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import {
  AppDataProvider,
  normalizeResearchWorkspace,
  upsertResearchWorkspaceRecord,
  useAppData,
} from './AppDataContext.jsx';

function memoryStorage(initial) {
  const values = new Map(Object.entries(initial || {}));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

function Harness() {
  const data = useAppData();
  return (
    <div>
      <output data-testid="node-count">{data.researchWorkspace.graphNodes.length}</output>
      <output data-testid="evaluation-count">{data.researchWorkspace.modelEvaluations.length}</output>
      <button
        type="button"
        onClick={() =>
          data.saveResearchWorkspaceRecord('graphNodes', {
            id: 'node-1',
            type: 'study',
            label: 'Test study',
          })
        }
      >
        Add node
      </button>
      <button
        type="button"
        onClick={() =>
          data.saveResearchWorkspaceRecord('modelEvaluations', {
            id: 'evaluation-1',
            artifactId: 'uci-readmission-hist-gradient-boosting',
            metrics: { auroc: 0.75 },
          })
        }
      >
        Add evaluation
      </button>
    </div>
  );
}

describe('research workspace persistence', () => {
  it('normalizes missing workspace collections and upserts without duplicates', () => {
    const empty = normalizeResearchWorkspace({ graphNodes: [{ id: 'n1' }] });
    expect(empty.graphNodes).toHaveLength(1);
    expect(empty.reports).toEqual([]);
    expect(empty.modelEvaluations).toEqual([]);
    const updated = upsertResearchWorkspaceRecord(empty, 'graphNodes', {
      id: 'n1',
      label: 'Updated',
    });
    expect(updated.graphNodes).toHaveLength(1);
    expect(updated.graphNodes[0].label).toBe('Updated');
  });

  it('persists and reloads model evaluation summaries without raw prediction rows', async () => {
    const storage = memoryStorage();
    const store = {
      mode: 'local',
      loadSnapshot: () => {
        const value = storage.getItem('snapshot');
        return value ? JSON.parse(value) : null;
      },
      saveSnapshot: (snapshot) => {
        storage.setItem('snapshot', JSON.stringify(snapshot));
        return true;
      },
    };

    const mounted = render(
      <AppDataProvider store={store} authStatus="disabled">
        <Harness />
      </AppDataProvider>,
    );
    act(() => screen.getByRole('button', { name: 'Add evaluation' }).click());
    await waitFor(() => expect(screen.getByTestId('evaluation-count')).toHaveTextContent('1'));
    await waitFor(() => {
      const saved = JSON.parse(storage.getItem('snapshot'));
      expect(saved.researchWorkspace.modelEvaluations[0]).toMatchObject({
        id: 'evaluation-1',
        metrics: { auroc: 0.75 },
      });
      expect(saved.researchWorkspace.modelEvaluations[0]).not.toHaveProperty('rows');
    });
    mounted.unmount();
    render(
      <AppDataProvider store={store} authStatus="disabled">
        <Harness />
      </AppDataProvider>,
    );
    expect(screen.getByTestId('evaluation-count')).toHaveTextContent('1');
  });

  it('persists workspace records through the existing local snapshot store', async () => {
    const storage = memoryStorage();
    const store = {
      mode: 'local',
      loadSnapshot: () => {
        const value = storage.getItem('snapshot');
        return value ? JSON.parse(value) : null;
      },
      saveSnapshot: (snapshot) => {
        storage.setItem('snapshot', JSON.stringify(snapshot));
        return true;
      },
    };

    const mounted = render(
      <AppDataProvider store={store} authStatus="disabled">
        <Harness />
      </AppDataProvider>,
    );
    act(() => screen.getByRole('button', { name: 'Add node' }).click());
    await waitFor(() => expect(screen.getByTestId('node-count')).toHaveTextContent('1'));
    await waitFor(() => {
      const saved = JSON.parse(storage.getItem('snapshot'));
      expect(saved.researchWorkspace.graphNodes[0].id).toBe('node-1');
    });
    mounted.unmount();
    render(
      <AppDataProvider store={store} authStatus="disabled">
        <Harness />
      </AppDataProvider>,
    );
    expect(screen.getByTestId('node-count')).toHaveTextContent('1');
  });
});
