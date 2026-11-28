export const RELIABILITY_CRITERIA = Object.freeze([
  'source-quality',
  'study-design',
  'sample-size',
  'relevance',
  'publication-date',
  'validation',
  'reproducibility',
  'limitations',
]);

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function assessEvidenceReliability(input = {}) {
  const criteria = input.criteria && typeof input.criteria === 'object' ? input.criteria : {};
  const assessments = RELIABILITY_CRITERIA.map((name) => {
    const status = ['strong', 'limited', 'unknown', 'not-applicable'].includes(criteria[name])
      ? criteria[name]
      : 'unknown';
    return { criterion: name, status, evidence: text(criteria[`${name}Evidence`]) };
  });
  const unknown = assessments.filter((item) => item.status === 'unknown').length;
  const limited = assessments.filter((item) => item.status === 'limited').length;
  const strong = assessments.filter((item) => item.status === 'strong').length;
  return {
    status: unknown === assessments.length ? 'unassessed' : strong > limited ? 'appraised' : 'limited',
    assessments,
    summary: {
      strong,
      limited,
      unknown,
      notApplicable: assessments.filter((item) => item.status === 'not-applicable').length,
    },
    limitations: [
      'This is a transparent criterion checklist, not a validated clinical evidence grade.',
      'No strength-of-evidence or certainty claim should be inferred from unknown criteria.',
    ],
  };
}

export function createEvidenceRelationship(input = {}) {
  const required = ['fromId', 'toId', 'relationship', 'sourceId'];
  const missing = required.filter((key) => !text(input[key]));
  if (missing.length) {
    return { valid: false, errors: missing.map((key) => `${key} is required`), relationship: null };
  }
  return {
    valid: true,
    errors: [],
    relationship: {
      fromId: text(input.fromId),
      toId: text(input.toId),
      relationship: text(input.relationship),
      sourceId: text(input.sourceId),
      observedAt: text(input.observedAt),
      status: ['observed', 'hypothesis', 'contradictory', 'contextual'].includes(input.status)
        ? input.status
        : 'observed',
      confidence: ['high', 'moderate', 'low', 'unknown'].includes(input.confidence)
        ? input.confidence
        : 'unknown',
      limitations: Array.isArray(input.limitations) ? [...input.limitations] : [],
    },
  };
}

export function detectEvidenceContradictions(claims = []) {
  const list = Array.isArray(claims) ? claims : [];
  return list.flatMap((claim) => {
    const contradictions = Array.isArray(claim?.contradictoryEvidenceIds)
      ? claim.contradictoryEvidenceIds
      : [];
    return contradictions.length
      ? [{
          claimId: claim.claimId || null,
          claimText: claim.claimText || null,
          contradictoryEvidenceIds: [...new Set(contradictions)],
          status: 'contradictory',
          resolution: 'unresolved',
          message: 'Conflicting sources are retained; no source was silently chosen.',
        }]
      : [];
  });
}

export function buildBiasAndGeneralizationChecks(input = {}) {
  const sampleSize = Number.isFinite(Number(input.sampleSize)) ? Number(input.sampleSize) : null;
  const missingRate = Number.isFinite(Number(input.missingRate)) ? Number(input.missingRate) : null;
  const groups = Array.isArray(input.groups) ? input.groups : [];
  const warnings = [];
  if (sampleSize !== null && sampleSize < 100) warnings.push('Small sample size limits precision and external generalization.');
  if (missingRate !== null && missingRate >= 0.2) warnings.push(`Missingness is ${Math.round(missingRate * 100)}%; missingness bias may affect the analysis.`);
  if (groups.length < 2) warnings.push('No comparison groups were supplied; fairness or subgroup generalization could not be assessed.');
  if (input.externalValidation !== true) warnings.push('No external validation was recorded.');
  if (input.datasetShift !== false && input.datasetShift !== true) warnings.push('Dataset-shift status was not recorded.');
  return {
    status: warnings.length ? 'needs-review' : 'assessed',
    warnings,
    limitations: [
      'These checks detect common risks only; they do not establish bias absence or model fairness.',
      'Real subgroup metrics require sufficient labeled data and predeclared groups.',
    ],
  };
}

export function createReproducibilityManifest(input = {}) {
  const required = ['experimentId', 'datasetVersion', 'modelVersion', 'softwareVersion'];
  const missing = required.filter((key) => !text(input[key]));
  if (missing.length) {
    return { valid: false, errors: missing.map((key) => `${key} is required`), manifest: null };
  }
  return {
    valid: true,
    errors: [],
    manifest: {
      experimentId: text(input.experimentId),
      datasetVersion: text(input.datasetVersion),
      modelVersion: text(input.modelVersion),
      softwareVersion: text(input.softwareVersion),
      splitMethod: text(input.splitMethod) || 'not-recorded',
      preprocessing: input.preprocessing && typeof input.preprocessing === 'object' ? input.preprocessing : {},
      seed: Number.isInteger(input.seed) ? input.seed : null,
      metrics: input.metrics && typeof input.metrics === 'object' ? input.metrics : null,
      timestamp: text(input.timestamp),
      limitations: Array.isArray(input.limitations) ? [...input.limitations] : [],
    },
  };
}
