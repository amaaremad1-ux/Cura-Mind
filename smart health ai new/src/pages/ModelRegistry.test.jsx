import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ModelRegistry from './ModelRegistry.jsx';
import { AppDataProvider } from '../context/AppDataContext.jsx';

function renderPage(store) {
  return render(
    <AppDataProvider store={store} authStatus="disabled">
      <MemoryRouter>
        <ModelRegistry />
      </MemoryRouter>
    </AppDataProvider>,
  );
}

describe('ModelRegistry page', () => {
  it('renders the registered UCI benchmark with its clinical boundary', () => {
    renderPage();
    expect(screen.getByText('UCI 30-day readmission benchmark')).toBeInTheDocument();
    expect(screen.getAllByText('Not for clinical use').length).toBeGreaterThan(0);
    expect(screen.getByText('Research benchmark')).toBeInTheDocument();
    expect(screen.getAllByText('No external validation').length).toBeGreaterThan(0);
  });

  it('renders existing specialty engines and their governance boundaries', () => {
    renderPage();
    expect(screen.getByText('CURA MIND liver fibrosis formula engine')).toBeInTheDocument();
    expect(screen.getByText('CURA MIND genetic record review')).toBeInTheDocument();
    expect(screen.getByText('CURA MIND infection exposure classifier')).toBeInTheDocument();
    expect(screen.getAllByText(/No release history recorded/i).length).toBeGreaterThan(0);
    expect(screen.getByText('Model Evaluation Laboratory')).toBeInTheDocument();
  });

  it('separates demo models from registered artifacts', () => {
    renderPage();
    expect(
      screen.getByText(/Authored placeholder models that are NOT registered research artifacts/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/simulated placeholder, not a validated result/i).length,
    ).toBeGreaterThan(0);
  });

  it('links to the in-app evidence view', () => {
    renderPage();
    expect(screen.getByText('In-app evidence view').closest('a')).toHaveAttribute(
      'href',
      '/uci-readmission-evidence',
    );
  });

  it('evaluates supplied outputs and persists only aggregate evidence and a report envelope', async () => {
    const values = new Map();
    const store = {
      mode: 'local',
      loadSnapshot: () => {
        const snapshot = values.get('snapshot');
        return snapshot ? JSON.parse(snapshot) : null;
      },
      saveSnapshot: (snapshot) => {
        values.set('snapshot', JSON.stringify(snapshot));
        return true;
      },
    };
    renderPage(store);

    fireEvent.change(screen.getByLabelText('Dataset name'), { target: { value: 'Evaluation cohort' } });
    fireEvent.change(screen.getByLabelText('Dataset version'), { target: { value: 'v1' } });
    fireEvent.change(screen.getByLabelText('Dataset provenance'), { target: { value: 'local-source-reference' } });
    fireEvent.change(screen.getByLabelText('Label definition'), { target: { value: 'Outcome present at 30 days' } });
    fireEvent.change(screen.getByLabelText('Prediction rows'), {
      target: {
        value: JSON.stringify([
          { sampleId: 'a', truth: true, predicted: true, score: 0.9, probability: 0.9 },
          { sampleId: 'b', truth: false, predicted: false, score: 0.1, probability: 0.1 },
          { sampleId: 'c', truth: true, predicted: false, score: 0.4, probability: 0.3 },
          { sampleId: 'd', truth: false, predicted: true, score: 0.8, probability: 0.7 },
        ]),
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Evaluate supplied outputs' }));

    const result = await screen.findByLabelText('Latest evaluation result');
    expect(within(result).getByText(/Evaluation completed/)).toBeInTheDocument();
    await waitFor(() => {
      const saved = JSON.parse(values.get('snapshot')).researchWorkspace;
      expect(saved.modelEvaluations).toHaveLength(1);
      expect(saved.evidenceSources).toHaveLength(1);
      expect(saved.evidenceClaims[0].verificationStatus).toBe('pending_review');
      expect(saved.reports[0].reportType).toBe('research-model-evaluation');
      expect(saved.modelEvaluations[0]).not.toHaveProperty('rows');
      expect(saved.reports[0].inputSnapshot).not.toHaveProperty('rows');
    });
  });

  it('shows malformed prediction JSON instead of producing an evaluation', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Dataset name'), { target: { value: 'Evaluation cohort' } });
    fireEvent.change(screen.getByLabelText('Dataset version'), { target: { value: 'v1' } });
    fireEvent.change(screen.getByLabelText('Dataset provenance'), { target: { value: 'local-source-reference' } });
    fireEvent.change(screen.getByLabelText('Label definition'), { target: { value: 'Outcome present at 30 days' } });
    fireEvent.change(screen.getByLabelText('Prediction rows'), { target: { value: '{bad json' } });
    fireEvent.click(screen.getByRole('button', { name: 'Evaluate supplied outputs' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/valid JSON/i);
  });
});
