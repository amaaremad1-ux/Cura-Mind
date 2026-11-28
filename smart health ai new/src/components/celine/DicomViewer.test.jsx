import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import DicomViewer from './DicomViewer.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Synthetic imaging phantom', () => {
  it('identifies generated imagery and intensity as demo-only, not DICOM or AI output', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    render(<DicomViewer />);

    expect(screen.getByText('Synthetic Imaging Phantom (Demo)')).toBeTruthy();
    expect(screen.getByText(/no patient imaging or AI inference/i)).toBeTruthy();
    expect(screen.getByText(/synthetic intensity \d+%/i)).toBeTruthy();
    expect(screen.getByText(/no patient image, DICOM data, AI analysis, or clinical finding/i)).toBeTruthy();
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', expect.stringContaining('not a medical image'));
  });
});
