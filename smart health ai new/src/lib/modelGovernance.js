import { classificationMetrics, rocAuc } from './benchmark.js';
import { createEvidenceClaim, createEvidenceSource, EVIDENCE_TYPES, VERIFICATION_STATUS } from './evidenceLedger.js';
import { getRegistryEntry } from './registry.js';
import { createReportEnvelope, REPORT_STATUS } from './unifiedReportEnvelope.js';

export const EVALUATION_METHOD_VERSION = '1.0.0';
export const EVALUATION_SPLITS = Object.freeze([
  'held-out-test',
  'validation',
  'cross-validation',
  'other',
]);

const SUBGROUP_MINIMUM = 20;
const CALIBRATION_BINS = 10;

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function numberType(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function validateSchemaValue(schema, value, path, errors) {
  if (!schema || !schema.type) return;
  if (value == null && schema.nullable) return;
  const validTypes = {
    object: isObject(value),
    array: Array.isArray(value),
    string: typeof value === 'string',
    number: numberType(value),
    boolean: typeof value === 'boolean',
  };
  if (!validTypes[schema.type]) {
    errors.push(`${path} must be ${schema.type}`);
    return;
  }
  if (schema.type === 'number') {
    if (schema.minimum != null && value < schema.minimum) errors.push(`${path} must be at least ${schema.minimum}`);
    if (schema.maximum != null && value > schema.maximum) errors.push(`${path} must be at most ${schema.maximum}`);
  }
  if (schema.type === 'string') {
    if (schema.minLength != null && value.trim().length < schema.minLength) errors.push(`${path} must not be empty`);
    if (schema.enum && !schema.enum.includes(value)) errors.push(`${path} must be one of: ${schema.enum.join(', ')}`);
  }
  if (schema.type === 'array') {
    if (schema.minItems != null && value.length < schema.minItems) errors.push(`${path} must contain at least ${schema.minItems} item(s)`);
    if (schema.items) value.forEach((item, index) => validateSchemaValue(schema.items, item, `${path}[${index}]`, errors));
  }
  if (schema.type === 'object') {
    for (const required of schema.required ?? []) {
      if (!Object.prototype.hasOwnProperty.call(value, required)) errors.push(`${path}.${required} is required`);
    }
    for (const [key, propertySchema] of Object.entries(schema.properties ?? {})) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        validateSchemaValue(propertySchema, value[key], `${path}.${key}`, errors);
      }
    }
  }
}

export function validateModelInput(schema, input) {
  const errors = [];
  validateSchemaValue(schema, input, 'input', errors);
  return { valid: errors.length === 0, errors };
}

function unavailable(reason) {
  return { status: 'not-computed', value: null, reason };
}

function averagePrecision(rows) {
  const scored = rows.filter((row) => numberType(row.score) && typeof row.truth === 'boolean');
  const positives = scored.filter((row) => row.truth).length;
  const negatives = scored.length - positives;
  if (!positives || !negatives) {
    return unavailable('AUPRC requires scored labels from both classes.');
  }
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  let truePositives = 0;
  let falsePositives = 0;
  let previousRecall = 0;
  let area = 0;
  let index = 0;
  while (index < sorted.length) {
    const threshold = sorted[index].score;
    let end = index;
    while (end < sorted.length && sorted[end].score === threshold) {
      if (sorted[end].truth) truePositives += 1;
      else falsePositives += 1;
      end += 1;
    }
    const recall = truePositives / positives;
    const precision = truePositives / (truePositives + falsePositives);
    area += (recall - previousRecall) * precision;
    previousRecall = recall;
    index = end;
  }
  return {
    status: 'computed',
    value: Math.round(area * 1000) / 1000,
    method: 'Average precision over descending score thresholds, treating tied scores as one threshold.',
  };
}

function calibrationMetrics(rows) {
  const values = rows.filter(
    (row) => typeof row.truth === 'boolean' && numberType(row.probability) && row.probability >= 0 && row.probability <= 1,
  );
  if (!values.length) {
    return {
      brier: unavailable('No labeled rows with probabilities in [0, 1] were supplied.'),
      ece: unavailable('No labeled rows with probabilities in [0, 1] were supplied.'),
      n: 0,
      bins: [],
      method: 'Brier mean squared probability error and 10 equal-width expected-calibration-error bins.',
    };
  }
  const brier = values.reduce((sum, row) => sum + (row.probability - Number(row.truth)) ** 2, 0) / values.length;
  const bins = Array.from({ length: CALIBRATION_BINS }, () => []);
  for (const row of values) {
    const bin = Math.min(CALIBRATION_BINS - 1, Math.floor(row.probability * CALIBRATION_BINS));
    bins[bin].push(row);
  }
  const rawCalibrationBins = bins.flatMap((bin, index) => {
    if (!bin.length) return [];
    const meanProbability = bin.reduce((total, row) => total + row.probability, 0) / bin.length;
    const eventRate = bin.filter((row) => row.truth).length / bin.length;
    return [{
      lower: index / CALIBRATION_BINS,
      upper: (index + 1) / CALIBRATION_BINS,
      count: bin.length,
      meanProbability,
      observedFrequency: eventRate,
    }];
  });
  const ece = rawCalibrationBins.reduce(
    (sum, bin) => sum + (bin.count / values.length) * Math.abs(bin.meanProbability - bin.observedFrequency),
    0,
  );
  const calibrationBins = rawCalibrationBins.map((bin) => ({
    ...bin,
    meanProbability: Math.round(bin.meanProbability * 1000) / 1000,
    observedFrequency: Math.round(bin.observedFrequency * 1000) / 1000,
  }));
  return {
    brier: { status: 'computed', value: Math.round(brier * 1000) / 1000 },
    ece: { status: 'computed', value: Math.round(ece * 1000) / 1000 },
    n: values.length,
    bins: calibrationBins,
    method: 'Brier mean squared probability error and 10 equal-width expected-calibration-error bins.',
  };
}

function subgroupMetrics(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (typeof row.truth !== 'boolean' || typeof row.predicted !== 'boolean') continue;
    const label = typeof row.group === 'string' ? row.group.trim() : '';
    if (!label) continue;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(row);
  }
  const reported = [];
  let suppressedGroups = 0;
  for (const [group, values] of groups) {
    if (values.length < SUBGROUP_MINIMUM) {
      suppressedGroups += 1;
      continue;
    }
    const metrics = classificationMetrics(values, { label: `Research subgroup ${group}` });
    reported.push({
      group,
      n: values.length,
      sensitivity: metrics.metrics.recall,
      specificity: metrics.metrics.specificity,
    });
  }
  const completeSensitivity = reported.map((group) => group.sensitivity).filter(numberType);
  const completeSpecificity = reported.map((group) => group.specificity).filter(numberType);
  const gap = (values) => values.length > 1 ? Math.max(...values) - Math.min(...values) : null;
  return {
    status: reported.length > 1 ? 'computed-descriptive-only' : 'not-computed',
    minimumGroupSize: SUBGROUP_MINIMUM,
    reported,
    suppressedGroups,
    sensitivityGap: gap(completeSensitivity),
    specificityGap: gap(completeSpecificity),
    reason: reported.length > 1 ? null : 'At least two researcher-labeled groups with 20 or more labeled rows each are required.',
  };
}

function evaluationId() {
  return `model-evaluation-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function evaluateModelOutputs(input = {}) {
  const errors = [];
  const entry = getRegistryEntry(input.artifactId);
  if (!entry) errors.push('Select a model artifact present in the registry.');
  if (input.modelVersion != null && (typeof input.modelVersion !== 'string' || !input.modelVersion.trim())) {
    errors.push('Model version label must be a non-empty string when supplied.');
  }
  if (!isObject(input.dataset)) errors.push('Dataset identity and provenance are required.');
  const dataset = isObject(input.dataset) ? input.dataset : {};
  if (typeof dataset.name !== 'string' || !dataset.name.trim()) errors.push('Dataset name is required.');
  if (typeof dataset.version !== 'string' || !dataset.version.trim()) errors.push('Dataset version is required.');
  if (typeof dataset.source !== 'string' || !dataset.source.trim()) errors.push('Dataset provenance/source is required.');
  if (dataset.sha256 != null && !/^[a-f\d]{64}$/i.test(dataset.sha256)) errors.push('Dataset SHA-256 must contain exactly 64 hexadecimal characters.');
  if (typeof input.labelDefinition !== 'string' || !input.labelDefinition.trim()) errors.push('Label definition is required.');
  if (!EVALUATION_SPLITS.includes(input.split)) errors.push(`Split must be one of: ${EVALUATION_SPLITS.join(', ')}.`);
  if (!Array.isArray(input.rows) || input.rows.length === 0) errors.push('At least one prediction row is required.');
  if (errors.length) return { valid: false, errors };

  const rows = input.rows;
  const modelVersion = input.modelVersion?.trim() || entry.version;
  const modelVersionStatus = modelVersion === entry.version
    ? 'registry-current-version'
    : 'researcher-supplied-unverified-version';
  const sampleIds = rows.map((row) => row?.sampleId).filter((id) => typeof id === 'string' && id.trim());
  if (new Set(sampleIds).size !== sampleIds.length) {
    return { valid: false, errors: ['Duplicate sample IDs were supplied; remove duplicates before evaluation.'] };
  }
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    if (!isObject(row)) return { valid: false, errors: [`Row ${index + 1} must be an object.`] };
    if (row.score != null && !numberType(row.score)) return { valid: false, errors: [`Row ${index + 1} score must be a finite number.`] };
    if (row.probability != null && (!numberType(row.probability) || row.probability < 0 || row.probability > 1)) {
      return { valid: false, errors: [`Row ${index + 1} probability must be a finite number from 0 to 1.`] };
    }
  }

  const classification = classificationMetrics(rows, { label: `${entry.name} supplied-output evaluation` });
  if (!classification.available) {
    return {
      valid: false,
      errors: ['No rows contain both a boolean prediction and a boolean reference label; no evaluation metrics were computed.'],
      missingData: {
        rowsSupplied: rows.length,
        rowsWithTruth: rows.filter((row) => typeof row.truth === 'boolean').length,
        rowsWithPrediction: rows.filter((row) => typeof row.predicted === 'boolean').length,
      },
    };
  }
  const scored = rows.filter((row) => typeof row.truth === 'boolean' && numberType(row.score));
  const auc = rocAuc(scored, { label: `${entry.name} supplied-output evaluation` });
  const auprc = averagePrecision(scored);
  const calibration = calibrationMetrics(rows);
  const subgroups = subgroupMetrics(rows);
  const metrics = {
    ...classification.metrics,
    auroc: auc.available ? auc.metrics.auc : null,
    auprc: auprc.status === 'computed' ? auprc.value : null,
    brier: calibration.brier.status === 'computed' ? calibration.brier.value : null,
    ece: calibration.ece.status === 'computed' ? calibration.ece.value : null,
  };
  // Intervals are kept separate from point estimates so a consumer cannot
  // mistake a bound for the metric itself. Every entry carries its method.
  const intervals = {
    ...(classification.intervals || {}),
    auroc: auc.available ? auc.interval : null,
    auprc: null,
    brier: null,
    ece: null,
  };
  const validPredictions = rows.filter((row) => typeof row.truth === 'boolean' && typeof row.predicted === 'boolean').length;
  const missingData = {
    rowsSupplied: rows.length,
    rowsWithTruth: rows.filter((row) => typeof row.truth === 'boolean').length,
    rowsWithPrediction: rows.filter((row) => typeof row.predicted === 'boolean').length,
    rowsWithScore: scored.length,
    rowsWithProbability: rows.filter((row) => typeof row.truth === 'boolean' && numberType(row.probability)).length,
    rowsExcludedFromClassification: rows.length - validPredictions,
  };
  const id = input.id || evaluationId();
  const createdAt = new Date().toISOString();
  const sourceId = `source-${id}`;
  const claimId = `claim-${id}`;
  const sourceResult = createEvidenceSource({
    sourceId,
    sourceType: 'computed-model-evaluation',
    title: `${dataset.name} ${dataset.version}`,
    reference: dataset.source,
    origin: `Researcher-supplied labels evaluated against ${entry.id} ${modelVersion}`,
    accessedAt: createdAt,
    qualityStatus: 'researcher-supplied-unverified',
    qualityDescription: 'Dataset provenance is recorded as supplied by the researcher and was not independently verified.',
    limitations: ['This record describes supplied predictions and labels; it does not prove that the outputs were generated by the registered artifact.'],
  });
  const source = sourceResult.source;
  const claimResult = createEvidenceClaim({
    claimId,
    claimText: `Evaluation metrics were computed from ${validPredictions} supplied labeled row(s) for ${entry.name} ${modelVersion} on ${dataset.name} ${dataset.version}.`,
    modelOrSourceOrigin: entry.id,
    evidenceType: EVIDENCE_TYPES.MEASURED_DATA,
    supportingEvidenceIds: [sourceId],
    verificationStatus: VERIFICATION_STATUS.PENDING,
    reviewerStatus: 'not_reviewed',
    context: input.labelDefinition.trim(),
    limitations: ['Metrics are limited to the researcher-supplied rows and labels; this claim is not clinical validation.'],
  });
  const claim = claimResult.claim;
  const metricAvailability = {
    auroc: auc.available ? { status: 'computed', reason: null } : { status: 'not-computed', reason: auc.reason },
    auprc,
    brier: { status: calibration.brier.status, reason: calibration.brier.reason ?? null },
    ece: { status: calibration.ece.status, reason: calibration.ece.reason ?? null },
  };
  const limitations = [
    'The evaluator scores supplied model outputs; it does not execute this artifact or verify that outputs came from the registered version.',
    modelVersionStatus === 'researcher-supplied-unverified-version'
      ? 'The evaluated version label differs from the registry current version and was not independently verified.'
      : null,
    'The dataset identity, provenance, labels, and split are researcher-declared and were not independently verified.',
    'Train/test leakage cannot be assessed without the original split manifests or training identifiers.',
    'Wilson score intervals are reported for direct proportions and a Hanley–McNeil normal-approximation interval for AUROC. AUPRC, Brier, calibration and F1 intervals are not computed.',
    'Intervals describe sampling uncertainty for the supplied rows only; they do not account for clustering, label error or dataset shift.',
    'Metrics describe this supplied sample only and do not establish clinical validity, authorization, or fitness for use.',
    ...classification.limitations,
    !auc.available ? auc.reason : null,
    auprc.status !== 'computed' ? auprc.reason : null,
    subgroups.status === 'not-computed' ? subgroups.reason : 'Subgroup gaps are descriptive only and are not a fairness certification.',
  ].filter(Boolean);
  const envelopeResult = createReportEnvelope({
    reportId: `report-${id}`,
    systemId: 'cura-mind-model-governance',
    reportType: 'research-model-evaluation',
    timestamp: createdAt,
    dataSourceReferences: [sourceId],
    inputSnapshot: {
      artifactId: entry.id,
      modelVersion,
      modelVersionStatus,
      dataset: { name: dataset.name.trim(), version: dataset.version.trim(), source: dataset.source.trim(), sha256: dataset.sha256 || null },
      labelDefinition: input.labelDefinition.trim(),
      split: input.split,
      sampleSize: rows.length,
      labeledRows: validPredictions,
    },
    findings: [{
      type: 'measured-evaluation-metrics',
      metrics,
      intervals,
      metricAvailability,
      confusionMatrix: classification.confusion,
      missingData,
      calibration: { n: calibration.n, bins: calibration.bins, method: calibration.method },
      subgroups,
    }],
    claims: [claim],
    evidenceReferences: [sourceId],
    metrics,
    limitations,
    modelId: entry.id,
    modelVersion,
    validationStatus: 'research-evaluation-not-clinical-validation',
    authorizationContext: 'research evaluation only; evaluation does not authorize model execution or clinical use',
    provenance: {
      generatedBy: 'CURA MIND Model Evaluation Laboratory',
      methodVersion: EVALUATION_METHOD_VERSION,
      classificationMethod: classification.method,
      aurocMethod: auc.available ? auc.method : null,
      intervalMethods: {
        proportions: 'Wilson score interval (95%)',
        auroc: auc.available && auc.interval ? auc.interval.method : null,
        auprc: null,
        brier: null,
        ece: null,
        f1: null,
      },
      auprcMethod: auprc.method ?? null,
      calibrationMethod: calibration.method,
      splitDeclaration: 'researcher-declared',
      leakageCheck: 'not-assessable-without-source-split-manifests',
      outputRowsRetained: false,
    },
    auditTrail: [{ action: 'model.evaluation.computed', timestamp: createdAt, artifactId: entry.id, version: entry.version }],
    humanReview: { status: 'required_before_use', reviewerId: null, decision: null },
    status: REPORT_STATUS.NEEDS_REVIEW,
  });
  if (!source || !claim || !envelopeResult.valid) {
    return { valid: false, errors: [...sourceResult.errors, ...claimResult.errors, ...envelopeResult.errors] };
  }
  return {
    valid: true,
    evaluation: {
      id,
      artifactId: entry.id,
      artifactName: entry.name,
      modelVersion,
      modelVersionStatus,
      dataset: {
        name: dataset.name.trim(),
        version: dataset.version.trim(),
        source: dataset.source.trim(),
        sha256: dataset.sha256 || null,
        provenanceStatus: 'researcher-supplied-unverified',
      },
      labelDefinition: input.labelDefinition.trim(),
      split: input.split,
      splitStatus: 'researcher-declared',
      sampleSize: rows.length,
      labeledRows: validPredictions,
      missingData,
      confusionMatrix: classification.confusion,
      calibration: { n: calibration.n, bins: calibration.bins, method: calibration.method },
      metrics,
      intervals,
      metricAvailability,
      subgroups,
      evaluationMethod: `CURA MIND Model Evaluation Laboratory ${EVALUATION_METHOD_VERSION}`,
      leakageCheck: 'not-assessable-without-source-split-manifests',
      limitations,
      validationStatus: 'research-evaluation-not-clinical-validation',
      createdAt,
      reportId: envelopeResult.report.reportId,
      sourceId,
      claimId,
    },
    source,
    claim,
    report: envelopeResult.report,
  };
}

export function compareEvaluationVersions(evaluations = []) {
  const eligible = (Array.isArray(evaluations) ? evaluations : []).filter((item) =>
    item?.artifactId && item?.modelVersion && item?.dataset?.name && item?.dataset?.version && item?.labelDefinition,
  );
  const pairs = [];
  for (let left = 0; left < eligible.length; left += 1) {
    for (let right = left + 1; right < eligible.length; right += 1) {
      const a = eligible[left];
      const b = eligible[right];
      if (
        a.artifactId !== b.artifactId ||
        a.modelVersion === b.modelVersion ||
        a.dataset.name !== b.dataset.name ||
        a.dataset.version !== b.dataset.version ||
        a.dataset.source !== b.dataset.source ||
        a.labelDefinition !== b.labelDefinition ||
        a.split !== b.split
      ) continue;
      const metricDeltas = {};
      for (const metric of ['auroc', 'auprc', 'sensitivity', 'specificity', 'f1', 'brier', 'ece']) {
        const from = a.metrics?.[metric];
        const to = b.metrics?.[metric];
        if (numberType(from) && numberType(to)) metricDeltas[metric] = Math.round((to - from) * 1000) / 1000;
      }
      pairs.push({
        artifactId: a.artifactId,
        fromVersion: a.modelVersion,
        toVersion: b.modelVersion,
        dataset: `${a.dataset.name} ${a.dataset.version}`,
        sampleSize: Math.min(a.labeledRows ?? a.sampleSize, b.labeledRows ?? b.sampleSize),
        metricDeltas,
        authorizationEffect: 'none',
      });
    }
  }
  return pairs;
}
