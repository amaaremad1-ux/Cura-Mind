import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import InfectionRiskPage from './InfectionRiskPage.jsx';
import LiverAssessmentPage from './LiverAssessmentPage.jsx';
import { useArtifactAuthorization } from '../hooks/useArtifactAuthorization.js';

vi.mock('../hooks/useArtifactAuthorization.js', () => ({
  useArtifactAuthorization: vi.fn(),
}));

describe('specialty model execution authorization', () => {
  beforeEach(() => {
    useArtifactAuthorization.mockReset();
  });

  it('blocks the liver formula page when registry authorization is denied', () => {
    useArtifactAuthorization.mockReturnValue({
      status: 'denied',
      decision: { reason: 'Research use is not authorized.' },
    });

    render(<LiverAssessmentPage />);

    expect(screen.getByText('Model execution blocked')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Research use is not authorized.');
    expect(screen.queryByText('FIB-4')).not.toBeInTheDocument();
  });

  it('validates liver inputs against the registry schema before calculating', () => {
    useArtifactAuthorization.mockReturnValue({
      status: 'allowed',
      decision: { entry: { version: 'unversioned-source' }, disclosureRequired: true },
    });

    render(<LiverAssessmentPage />);
    fireEvent.change(screen.getByLabelText(/Age/), { target: { value: '17' } });

    expect(screen.getByText('Model input validation blocked execution')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('input.age must be at least 18');
    expect(screen.queryByText('FIB-4')).not.toBeInTheDocument();
  });

  it('blocks infection rules when registry authorization is denied', () => {
    useArtifactAuthorization.mockReturnValue({
      status: 'denied',
      decision: { reason: 'Artifact is retired.' },
    });

    render(<InfectionRiskPage />);

    expect(screen.getByText('Model execution blocked')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Artifact is retired.');
    expect(screen.queryByText('Rabies exposure category')).not.toBeInTheDocument();
  });

  it('preserves the valid no-exposure case in the existing rule engine', () => {
    useArtifactAuthorization.mockReturnValue({
      status: 'allowed',
      decision: { entry: { version: 'unversioned-source' }, disclosureRequired: true },
    });

    render(<InfectionRiskPage />);
    fireEvent.click(screen.getByRole('button', { name: /Single or multiple transdermal bites/ }));

    expect(screen.getByText('Category I — no PEP')).toBeInTheDocument();
  });
});
