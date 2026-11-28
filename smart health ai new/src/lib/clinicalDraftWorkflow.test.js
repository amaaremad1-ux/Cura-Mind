import { describe, expect, it } from 'vitest';
import { createSoapDraft, validateSoapDraft } from './clinicalDraftWorkflow.js';

describe('SOAP clinical draft workflow', () => {
  it('rejects incomplete drafts instead of creating a signed clinical note', () => {
    const validation = validateSoapDraft({
      subjective: 'Chief complaint',
      objective: '',
      assessment: '',
      plan: 'Follow-up',
    });
    expect(validation.valid).toBe(false);
    expect(validation.missing).toEqual(['objective', 'assessment']);
  });

  it('creates an explicit human-review draft with source and limitations', () => {
    const outcome = createSoapDraft({
      id: 'soap-test',
      subjectReference: 'profile-1',
      timestamp: '2026-11-28T22:00:00.000Z',
      sourceReferences: ['profile:profile-1', 'lab:lab-1'],
      subjective: 'Patient history',
      objective: 'Measured value',
      assessment: 'Clinician impression',
      plan: 'Clinician next step',
    });

    expect(outcome.valid).toBe(true);
    expect(outcome.draft.status).toBe('needs_human_review');
    expect(outcome.draft.reviewDecision).toBeNull();
    expect(outcome.draft.sourceReferences).toEqual(['profile:profile-1', 'lab:lab-1']);
    expect(outcome.draft.limitations.join(' ')).toMatch(/not a signed clinical note/i);
  });
});
