import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GlobalMedicalPlatformsBenchmark from './GlobalMedicalPlatformsBenchmark.jsx';

function renderPage() {
  return render(
    <MemoryRouter>
      <GlobalMedicalPlatformsBenchmark />
    </MemoryRouter>,
  );
}

describe('Global Medical Platforms Benchmark', () => {
  it('renders the existing 30-platform inventory and its status counts', () => {
    renderPage();

    expect(screen.getByText('Global Medical Platforms Benchmark')).toBeInTheDocument();
    expect(screen.getByText('Platforms reviewed')).toBeInTheDocument();
    expect(screen.getByText('30')).toBeInTheDocument();
    expect(screen.getByText('Tempus AI / Tempus Lens')).toBeInTheDocument();
    expect(screen.getByText('NVIDIA MONAI')).toBeInTheDocument();
    expect(
      screen.getByText(/Select up to four platforms to compare side by side/i),
    ).toBeInTheDocument();
  });

  it('filters by free text and by implementation status', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Search platforms'), {
      target: { value: 'pathology' },
    });
    expect(screen.getByText('PathAI')).toBeInTheDocument();
    expect(screen.getByText('Paige')).toBeInTheDocument();
    expect(screen.queryByText('Tempus AI / Tempus Lens')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search platforms'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Filter by status'), {
      target: { value: 'implemented-natively' },
    });
    expect(screen.getByText('No platform matches these filters.')).toBeInTheDocument();
  });

  it('opens a platform detail with its evidence basis and official source', () => {
    renderPage();

    const card = screen.getByText('SOPHiA GENETICS').closest('article');
    fireEvent.click(within(card).getByRole('button', { name: 'Open detail' }));

    expect(screen.getAllByText('Official source').length).toBeGreaterThan(0);
    expect(screen.getByText('Connected modules')).toBeInTheDocument();
    expect(screen.getByText(/Public industry capability description/i)).toBeInTheDocument();
  });

  it('compares selected platforms feature by feature against CURA MIND status', () => {
    renderPage();

    const tempus = screen.getByText('Tempus AI / Tempus Lens').closest('article');
    fireEvent.click(within(tempus).getByRole('button', { name: 'Compare' }));
    const openEvidence = screen.getByText('OpenEvidence').closest('article');
    fireEvent.click(within(openEvidence).getByRole('button', { name: 'Compare' }));

    expect(screen.getByText('Feature-by-feature comparison')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getByText('Shared intelligence system')).toBeInTheDocument();
    expect(within(table).getByText('Unified Medical Intelligence')).toBeInTheDocument();
    expect(within(table).getByText('Evidence & Literature Adapter')).toBeInTheDocument();
    expect(
      screen.getByText(/No vendor performance claim is reproduced here/i),
    ).toBeInTheDocument();
  });

  it('states the limits of the comparison rather than claiming superiority', () => {
    renderPage();
    expect(
      screen.getByText(/This is a research comparison, not a claim of superiority/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No performance, accuracy, market-share or clinical-outcome comparison is claimed/i),
    ).toBeInTheDocument();
  });
});
