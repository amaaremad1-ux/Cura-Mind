import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppDataProvider } from '../context/AppDataContext.jsx';
import Experiments from './Experiments.jsx';

function renderPage() {
  return render(
    <AppDataProvider authStatus="disabled">
      <MemoryRouter>
        <Experiments />
      </MemoryRouter>
    </AppDataProvider>,
  );
}

describe('Experiments page', () => {
  it('renders without throwing', () => {
    expect(() => renderPage()).not.toThrow();
  });

  it('shows the Model Evaluation Laboratory panel heading', () => {
    renderPage();
    expect(screen.getByText('Model Evaluation Laboratory')).toBeInTheDocument();
  });

  it('shows the evaluate button in the empty state', () => {
    renderPage();
    expect(
      screen.getByRole('button', { name: /evaluate supplied outputs/i }),
    ).toBeInTheDocument();
  });

  it('shows the research-only disclaimer', () => {
    renderPage();
    expect(screen.getByText(/Research-only evaluation/i)).toBeInTheDocument();
  });
});
