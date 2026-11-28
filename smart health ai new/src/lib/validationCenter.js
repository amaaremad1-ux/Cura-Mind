/**
 * Validation centre data model.
 *
 * Every value here comes from one of two real sources:
 *
 *   1. the reproducible UCI readmission artifact written by
 *      `research/uci_readmission/run_experiment.py`
 *      (src/data/uciReadmissionEvidence.json), or
 *   2. labelled rows explicitly supplied by the current workspace, scored by
 *      the existing `benchmark.js` functions.
 *
 * There is no sample data, no placeholder metric and no fabricated curve. When
 * a source is absent the corresponding experiment is marked unavailable and the
 * UI must render an empty state.
 */

import evidenceArtifact from '../data/uciReadmissionEvidence.json';
import { runBenchmark } from './benchmark.js';

export const UCI_EXPERIMENT_ID = 'uci-readmission-30d';
export const BENCHMARK_TASK = '30-day hospital readmission (binary classification)';

export const VALIDATION_EMPTY_MESSAGE =
  'No validated experiment artifact or labelled workspace rows are available. Nothing is plotted and no metric is estimated until real labelled data exists.';

function isNumber(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
}

function num(value) {
  return isNumber(value) ? Number(value) : null;
}

function round(value, digits = 4) {
  return isNumber(value) ? Number(Number(value).toFixed(digits)) : null;
}

function modelRows(evidence) {
  const models = evidence?.models;
  if (!models || typeof models !== 'object') return [];
  return Object.entries(models).map(([id, model]) => ({
    id,
    label: model?.label ?? id,
    family: model?.family ?? null,
    threshold: num(model?.test?.threshold),
    thresholdSelection: model?.test?.threshold_selection ?? null,
    metrics: model?.test?.metrics ?? {},
    note: model?.note ?? null,
  }));
}

/** True when the artifact is complete enough to display without imputation. */
export function isEvidenceUsable(evidence) {
  if (!evidence || typeof evidence !== 'object') return false;
  if (evidence.status !== 'complete') return false;
  if (!evidence.dataset || !evidence.split) return false;
  return modelRows(evidence).some((model) => isNumber(model.metrics?.auroc));
}

/** Build the UCI readmission experiment from the committed artifact. */
export function buildUciExperiment(evidence = evidenceArtifact) {
  if (!isEvidenceUsable(evidence)) {
    return {
      id: UCI_EXPERIMENT_ID,
      status: 'unavailable',
      title: 'UCI 30-day readmission benchmark',
      task: BENCHMARK_TASK,
      dataset: null,
      method: null,
      metrics: [],
      charts: { metricComparison: null, calibration: null, split: null, importance: null },
      limitations: [
        'The reproducible artifact is absent or incomplete. No metric is shown and no substitute is generated.',
      ],
      provenance: null,
    };
  }

  const models = modelRows(evidence);
  const test = evidence.split?.test ?? null;
  const metrics = models.map((model) => ({
    modelId: model.id,
    label: model.label,
    family: model.family,
    auroc: num(model.metrics?.auroc),
    auprc: num(model.metrics?.auprc),
    accuracy: num(model.metrics?.accuracy),
    balancedAccuracy: num(model.metrics?.balanced_accuracy),
    precision: num(model.metrics?.precision),
    sensitivity: num(model.metrics?.sensitivity),
    specificity: num(model.metrics?.specificity),
    f1: num(model.metrics?.f1),
    threshold: model.threshold,
    thresholdSelection: model.thresholdSelection,
    confusion: {
      tp: num(model.metrics?.tp),
      fp: num(model.metrics?.fp),
      tn: num(model.metrics?.tn),
      fn: num(model.metrics?.fn),
    },
    note: model.note,
  }));

  const testPositives = test?.positives ?? null;
  const testNegatives = test && isNumber(test.encounters) && isNumber(test.positives)
    ? Number(test.encounters) - Number(test.positives)
    : null;

  return {
    id: UCI_EXPERIMENT_ID,
    status: 'reported',
    title: 'UCI 30-day readmission benchmark',
    task: evidence.task ?? BENCHMARK_TASK,
    target: evidence.target ?? null,
    dataset: {
      name: evidence.dataset?.name ?? 'Dataset not named',
      source: evidence.dataset?.source ?? null,
      doi: evidence.dataset?.doi ?? null,
      url: evidence.dataset?.url ?? null,
      license: evidence.dataset?.license ?? null,
      rows: num(evidence.dataset?.rows),
      patients: num(evidence.dataset?.patients),
      cohortRows: num(evidence.dataset?.cohort_rows),
      cohortPatients: num(evidence.dataset?.cohort_patients),
      sha256: evidence.dataset?.sha256 ?? null,
      exclusionNote: evidence.dataset?.exclusion_note ?? null,
    },
    split: {
      method: evidence.split?.method ?? null,
      seed: evidence.split?.seed ?? null,
      groupingVariable: evidence.split?.grouping_variable ?? null,
      patientDisjoint: evidence.split?.patient_disjoint_check === true,
      testPositives,
      testNegatives,
      partitions: ['train', 'validation', 'test']
        .filter((key) => evidence.split?.[key])
        .map((key) => ({
          name: key,
          encounters: num(evidence.split[key].encounters),
          patients: num(evidence.split[key].patients),
          positives: num(evidence.split[key].positives),
          positiveRate: num(evidence.split[key].positive_rate),
        })),
    },
    method: 'Reproducible scikit-learn pipeline; patient-disjoint random split; Platt calibration fitted on the validation partition.',
    version: evidence.generatedAt ?? null,
    statusLabel: 'Reported by the reproducible pipeline; not externally, temporally, prospectively or fairness validated.',
    metrics,
    calibration: models
      .filter((model) => evidence.calibration?.[model.id])
      .map((model) => ({
        modelId: model.id,
        label: model.label,
        method: evidence.calibration[model.id].method ?? 'none',
        brierRaw: num(evidence.calibration[model.id].brier_raw),
        brierCalibrated: num(evidence.calibration[model.id].brier_calibrated),
        eceRaw: num(evidence.calibration[model.id].ece_raw),
        eceCalibrated: num(evidence.calibration[model.id].ece_calibrated),
      })),
    featureImportance: (Array.isArray(evidence.feature_importance) ? evidence.feature_importance : [])
      .filter((row) => isNumber(row?.importance))
      .slice(0, 12)
      .map((row) => ({
        feature: row.feature,
        importance: num(row.importance),
        std: num(row.std),
        note: row.note ?? null,
      })),
    featureImportanceMethod: evidence.feature_importance_method ?? null,
    limitations: Array.isArray(evidence.limitations) ? [...evidence.limitations] : [],
    provenance: evidence.provenance ?? null,
    charts: {
      metricComparison: buildMetricComparison(metrics),
      calibration: buildCalibrationComparison(evidence),
      split: buildSplitComparison(evidence),
      importance: buildFeatureImportance(evidence),
    },
  };
}

/** Grouped metric bars: every plotted value is a recorded test metric. */
export function buildMetricComparison(metrics = []) {
  const rows = metrics.filter((m) => isNumber(m.auroc) || isNumber(m.auprc));
  if (!rows.length) return null;
  return {
    categories: rows.map((m) => m.label),
    series: [
      {
        id: 'auroc',
        label: 'AUROC (test)',
        color: 'var(--primary)',
        values: rows.map((m) => num(m.auroc) ?? 0),
      },
      {
        id: 'auprc',
        label: 'AUPRC (test)',
        color: 'var(--accent, #7c3aed)',
        values: rows.map((m) => num(m.auprc) ?? 0),
      },
    ],
    yMax: 1,
    caption: 'Discrimination on the patient-disjoint held-out test partition. AUPRC is prevalence-sensitive; the test positive rate is shown separately.',
  };
}

/** Calibration comparison: Brier and ECE, raw vs calibrated. */
export function buildCalibrationComparison(evidence) {
  const calibration = evidence?.calibration;
  if (!calibration || typeof calibration !== 'object') return null;
  const rows = Object.entries(calibration)
    .filter(([, value]) => value && (isNumber(value.brier_raw) || isNumber(value.brier_calibrated)))
    .map(([id, value]) => ({
      id,
      brierRaw: num(value.brier_raw),
      brierCalibrated: num(value.brier_calibrated),
      eceRaw: num(value.ece_raw),
      eceCalibrated: num(value.ece_calibrated),
    }));
  if (!rows.length) return null;
  return rows;
}

/** Split composition from the recorded split object. */
export function buildSplitComparison(evidence) {
  const split = evidence?.split;
  if (!split) return null;
  const partitions = ['train', 'validation', 'test'].filter((key) => split[key]);
  if (!partitions.length) return null;
  return {
    categories: partitions,
    series: [
      {
        id: 'encounters',
        label: 'Encounters',
        color: 'var(--info, #0ea5e9)',
        values: partitions.map((key) => num(split[key].encounters) ?? 0),
      },
      {
        id: 'patients',
        label: 'Patients',
        color: 'var(--good, #16a34a)',
        values: partitions.map((key) => num(split[key].patients) ?? 0),
      },
    ],
    caption: split.method ?? null,
  };
}

/** Permutation importance rows (association, not causation). */
export function buildFeatureImportance(evidence) {
  const rows = evidence?.feature_importance;
  if (!Array.isArray(rows) || !rows.length) return null;
  return rows
    .filter((row) => isNumber(row?.importance))
    .sort((a, b) => Number(b.importance) - Number(a.importance))
    .slice(0, 12)
    .map((row) => ({
      label: row.feature,
      value: Number(row.importance),
      note: row.note ?? null,
      tone: 'info',
    }));
}

/**
 * Run the existing benchmark over labelled rows supplied by the workspace.
 *
 * Rows must carry boolean `truth` and boolean `predicted`, and optionally a
 * numeric `score`. Nothing is imputed; rows missing either boolean are excluded
 * by benchmark.js and counted in its limitations.
 */
export function buildWorkspaceExperiment(labels = [], { label = 'Workspace labelled rows' } = {}) {
  const rows = Array.isArray(labels) ? labels : [];
  if (!rows.length) {
    return {
      id: 'workspace-labels',
      status: 'unavailable',
      title: label,
      task: 'Binary classification benchmark',
      dataset: null,
      method: null,
      metrics: [],
      limitations: ['No labelled rows are attached to this workspace. Upload or attach per-sample labels to run a benchmark.'],
      charts: { metricComparison: null },
    };
  }

  const bench = runBenchmark({ labels: rows, label });
  const classification = bench.results?.classification;
  const auc = bench.results?.auc;
  const computed = bench.available === true && classification?.status === 'computed';
  if (!computed && auc?.status !== 'computed') {
    return {
      id: 'workspace-labels',
      status: 'unavailable',
      title: label,
      task: 'Binary classification benchmark',
      dataset: null,
      method: null,
      metrics: [],
      limitations: [
        bench.message,
        'Rows without both a boolean prediction and a boolean reference label are excluded, never imputed.',
      ].filter(Boolean),
      charts: { metricComparison: null },
    };
  }

  const metrics = [];
  if (classification?.status === 'computed') {
    metrics.push({
      modelId: 'workspace-classifier',
      label: 'Supplied predictions (fixed threshold)',
      auroc: null,
      auprc: null,
      accuracy: num(classification.metrics?.accuracy),
      balancedAccuracy: num(classification.metrics?.balancedAccuracy),
      precision: num(classification.metrics?.precision),
      sensitivity: num(classification.metrics?.recall),
      specificity: num(classification.metrics?.specificity),
      f1: num(classification.metrics?.f1),
      threshold: null,
      confusion: classification.confusion ?? null,
      intervals: classification.intervals ?? null,
    });
  }
  if (auc?.status === 'computed') {
    metrics.push({
      modelId: 'workspace-scores',
      label: 'Supplied scores (threshold-free)',
      auroc: num(auc.metrics?.auc),
      auprc: null,
      interval: auc.interval ?? null,
    });
  }

  return {
    id: 'workspace-labels',
    status: 'computed',
    title: label,
    task: 'Binary classification benchmark over supplied labelled rows',
    dataset: { name: `${classification?.n ?? auc?.n ?? rows.length} labelled rows supplied by the workspace` },
    split: null,
    method: 'Existing benchmark.js confusion-matrix and Mann-Whitney AUROC over the supplied rows. No split was performed, so these are not held-out estimates unless the rows were already held out.',
    version: new Date().toISOString(),
    statusLabel: 'Computed on supplied rows; not a held-out or external validation unless the supplier states otherwise.',
    metrics,
    calibration: [],
    featureImportance: [],
    limitations: [
      ...(classification?.limitations ?? []),
      'These metrics describe the supplied rows only and do not establish transportability or clinical utility.',
      'No patient-disjoint split was applied by this page, so these are not held-out estimates unless the rows were already withheld by the supplier.',
      ...(auc?.limitations ?? []),
    ].slice(0, 14),
    provenance: { source: 'workspace', rows: rows.length },
    charts: {
      metricComparison: null,
    },
  };
}

/** Build both real experiments and an honest summary. */
export function buildValidationCenter(evidence = evidenceArtifact, { labels = [] } = {}) {
  const uci = buildUciExperiment(evidence);
  const workspace = buildWorkspaceExperiment(labels);
  const experiments = [uci, workspace];
  const available = experiments.filter((experiment) => experiment.status !== 'unavailable');
  return {
    experiments,
    availableCount: available.length,
    empty: available.length === 0,
    message: available.length === 0 ? VALIDATION_EMPTY_MESSAGE : null,
    generatedAt: evidence?.generatedAt ?? null,
  };
}

export { round, modelRows };
