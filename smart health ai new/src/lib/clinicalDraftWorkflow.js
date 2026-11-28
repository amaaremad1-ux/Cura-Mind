export const SOAP_SECTIONS = Object.freeze(['subjective', 'objective', 'assessment', 'plan']);

export function validateSoapDraft(draft = {}) {
  const missing = SOAP_SECTIONS.filter((section) =>
    typeof draft[section] !== 'string' || !draft[section].trim(),
  );
  return {
    valid: missing.length === 0,
    missing,
    errors: missing.length
      ? [`The ${missing.join(', ')} section(s) require text before a review draft can be saved.`]
      : [],
  };
}

export function createSoapDraft(input = {}) {
  const validation = validateSoapDraft(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draft: null };
  }
  const timestamp = typeof input.timestamp === 'string' && input.timestamp
    ? input.timestamp
    : new Date().toISOString();
  return {
    valid: true,
    errors: [],
    draft: {
      id: input.id || `soap-draft-${Date.now()}`,
      subjectReference: input.subjectReference || null,
      status: 'needs_human_review',
      createdAt: timestamp,
      updatedAt: timestamp,
      reviewerId: input.reviewerId || null,
      reviewDecision: null,
      sourceReferences: Array.isArray(input.sourceReferences)
        ? [...new Set(input.sourceReferences)]
        : [],
      subjective: input.subjective.trim(),
      objective: input.objective.trim(),
      assessment: input.assessment.trim(),
      plan: input.plan.trim(),
      limitations: [
        'Draft only; it is not a signed clinical note.',
        'No diagnosis or treatment decision is validated by this workflow.',
        'Human clinician review is required before use.',
      ],
    },
  };
}
