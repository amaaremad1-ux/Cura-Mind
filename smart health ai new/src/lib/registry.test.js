import { describe, expect, it } from 'vitest';
import uciEvidence from '../data/uciReadmissionEvidence.json';
import {
  CLINICAL_USE,
  ENTRY_STATUS,
  getRegistryEntry,
  listRegistryEntries,
  registrySummary,
  scanClaims,
} from './registry.js';

const UCI_ID = 'uci-readmission-hist-gradient-boosting';

describe('registry entries', () => {
  it('exposes the UCI readmission benchmark', () => {
    const entry = getRegistryEntry(UCI_ID);
    expect(entry).toBeTruthy();
    expect(entry.status).toBe(ENTRY_STATUS.RESEARCH_BENCHMARK);
    expect(entry.clinicalUse).toBe(CLINICAL_USE.PROHIBITED);
    expect(entry.name).toMatch(/UCI 30-day readmission benchmark/i);
  });

  it('copies metrics from the tracked evidence file rather than re-typing them', () => {
    const entry = getRegistryEntry(UCI_ID);
    const source = uciEvidence.models.hist_gradient_boosting.test.metrics;
    expect(entry.metrics.auroc).toBe(source.auroc);
    expect(entry.metrics.auprc).toBe(source.auprc);
    expect(entry.metrics.sensitivity).toBe(source.sensitivity);
    expect(entry.metrics.specificity).toBe(source.specificity);
  });

  it('records the dataset checksum and license', () => {
    const entry = getRegistryEntry(UCI_ID);
    expect(entry.dataset.sha256).toBe(uciEvidence.dataset.sha256);
    expect(entry.dataset.sha256).toHaveLength(64);
    expect(entry.dataset.license).toBe('CC BY 4.0');
  });

  it('does not claim external, prospective, temporal, or fairness validation', () => {
    const entry = getRegistryEntry(UCI_ID);
    expect(entry.validation.externalValidation).toBe(false);
    expect(entry.validation.prospectiveValidation).toBe(false);
    expect(entry.validation.fairnessAudit).toBe(false);
    expect(entry.validation.temporalSplit).toBe(false);
    expect(entry.limitations.length).toBeGreaterThanOrEqual(5);
  });

  it('lists tracked artifacts and the regenerable model binary', () => {
    const entry = getRegistryEntry(UCI_ID);
    const tracked = entry.artifacts.filter((a) => a.tracked).map((a) => a.path);
    const regenerable = entry.artifacts.filter((a) => !a.tracked).map((a) => a.path);
    expect(tracked).toContain('src/data/uciReadmissionEvidence.json');
    expect(regenerable.some((path) => path.endsWith('.joblib'))).toBe(true);
  });

  it('summarizes entries without claiming clinical clearance', () => {
    const summary = registrySummary();
    expect(summary.total).toBe(listRegistryEntries().length);
    expect(summary.clinicalUseProhibited).toBe(summary.total);
  });
});

describe('claims hygiene', () => {
  it('flags unsupported effect sizes', () => {
    const findings = scanClaims('Early follow-up reduces readmission by 25%.');
    expect(findings.map((f) => f.id)).toContain('unsupported-effect-size');
  });

  it('flags autonomous clinical action', () => {
    const findings = scanClaims('The agent autonomously prescribes antibiotics.');
    expect(findings.map((f) => f.id)).toContain('autonomous-action');
  });

  it('allows qualified research language', () => {
    expect(
      scanClaims('Research benchmark only. Not for diagnosis or treatment. No external validation.'),
    ).toEqual([]);
  });
});
