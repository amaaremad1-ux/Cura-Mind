/**
 * CURA MIND model/artifact registry (T0 foundation).
 *
 * Purpose
 * -------
 * The UI previously presented a demo model catalog without separating
 * reproducible, checksum-backed research artifacts from authored placeholder
 * models. This registry is the single source of truth for artifacts that have
 * real provenance. It records intended use, prohibited use, validation status,
 * metrics, dataset custody, limitations, and evidence links.
 *
 * It is deliberately conservative:
 *   - a `research_benchmark` entry is not a validated clinical model;
 *   - every entry carries an explicit `clinicalUse` boundary;
 *   - metrics are copied from the tracked evidence file, not typed by hand.
 */

import uciEvidence from '../data/uciReadmissionEvidence.json';
import { ANIMALS, EXPOSURES, WOUND_TYPES } from './exposureProphylaxis.js';
import { COMORBIDITY_WEIGHTS } from './readmissionRisk.js';

export const REGISTRY_SCHEMA_VERSION = '1.0.0';

export const ENTRY_STATUS = Object.freeze({
  RESEARCH_BENCHMARK: 'research_benchmark',
  DEMO_ONLY: 'demo_only',
  DEPRECATED: 'deprecated',
  RETIRED: 'retired',
  VALIDATED: 'validated',
  CLEARED: 'cleared',
});

export const CLINICAL_USE = Object.freeze({
  PROHIBITED: 'prohibited',
  RESEARCH_ONLY: 'research_only',
  CLEARED: 'cleared',
});

/** Stable artifact identifiers shared by the UI, OMNI and the backend seed. */
export const ARTIFACTS = Object.freeze({
  UCI_READMISSION: 'uci-readmission-hist-gradient-boosting',
  LACE_READMISSION: 'cura-lace-hospital-readmission',
  MULTIDISEASE_RISK: 'cura-multidisease-risk-heuristic',
  LIVER_FIBROSIS: 'cura-liver-fibrosis-formula-engine',
  GENETIC_REVIEW: 'cura-genetic-record-review',
  INFECTION_EXPOSURE: 'cura-infection-exposure-classifier',
});

export const RESEARCH_USES = Object.freeze([
  'display',
  'research',
  'report',
  'omni',
]);

export const CLINICAL_USES = Object.freeze([
  'clinical_decision',
  'patient_care',
  'triage',
]);

const uciModel = uciEvidence.models.hist_gradient_boosting;
const uciMetrics = uciModel.test.metrics;
const uciCalibration = uciEvidence.calibration.hist_gradient_boosting;

function governanceMetadata({
  modelType,
  sourceReference,
  intendedPopulation,
  inputSchema,
  outputSchema,
  versionHistory = [],
}) {
  return Object.freeze({
    modelType,
    maintainer: 'CURA MIND project',
    approvalStatus: 'research-use-only',
    reviewStatus: 'not-reviewed-for-clinical-use',
    sourceReference,
    externalSource: null,
    intendedPopulation,
    inputSchema: Object.freeze(inputSchema),
    outputSchema: Object.freeze(outputSchema),
    versionHistory: Object.freeze(versionHistory.map((version) => Object.freeze(version))),
    releaseHistoryStatus: versionHistory.length ? 'recorded-current-version-only' : 'no-release-history-recorded',
    monitoring: Object.freeze({
      status: 'offline-only',
      drift: 'unavailable-no-continuous-comparable-stream',
      failures: 'recorded-in-local-OMNI-audit-when-executed',
    }),
  });
}

/**
 * Registered artifacts. Keep IDs stable: downstream evidence objects and
 * reports reference them.
 */
export const REGISTRY_ENTRIES = Object.freeze([
  Object.freeze({
    id: 'uci-readmission-hist-gradient-boosting',
    name: 'UCI 30-day readmission benchmark',
    shortName: 'UCI readmission benchmark',
    version: '2026.11.19',
    status: ENTRY_STATUS.RESEARCH_BENCHMARK,
    clinicalUse: CLINICAL_USE.PROHIBITED,
    governance: governanceMetadata({
      modelType: 'gradient-boosted-binary-classifier',
      sourceReference: 'research/uci_readmission/run_experiment.py',
      intendedPopulation: 'UCI Diabetes 130-US Hospitals dataset population only; not an individual patient population.',
      inputSchema: { type: 'object', description: 'Offline benchmark features from the tracked UCI dataset.' },
      outputSchema: { type: 'object', properties: { score: { type: 'number' }, probability: { type: 'number', minimum: 0, maximum: 1 } } },
      versionHistory: [{ version: '2026.11.19', status: 'current', source: 'tracked UCI evidence artifact' }],
    }),
    task: uciEvidence.task,
    intendedUse:
      'Reproducible research benchmark for 30-day readmission discrimination and calibration on the UCI Diabetes 130-US Hospitals dataset. For methods comparison, teaching, and regression testing only.',
    prohibitedUse:
      'Not a diagnosis, treatment recommendation, triage tool, or clinical decision aid. Do not use for patient care, insurance decisions, or resource allocation.',
    dataset: Object.freeze({
      name: uciEvidence.dataset.name,
      source: uciEvidence.dataset.source,
      doi: uciEvidence.dataset.doi,
      license: uciEvidence.dataset.license,
      url: uciEvidence.dataset.url,
      rows: uciEvidence.dataset.rows,
      patients: uciEvidence.dataset.patients,
      positiveRate: uciEvidence.dataset.cohort_positive_rate,
      sha256: uciEvidence.dataset.sha256,
      exclusionNote: uciEvidence.dataset.exclusion_note,
    }),
    split: Object.freeze({
      method: uciEvidence.split.method,
      seed: uciEvidence.split.seed,
      patientDisjoint: uciEvidence.split.patient_disjoint_check,
    }),
    model: Object.freeze({
      family: uciModel.family,
      label: uciModel.label,
      hyperparameters: uciModel.hyperparameters,
    }),
    metrics: Object.freeze({
      auroc: uciMetrics.auroc,
      aurocCi95: uciMetrics.auroc_ci95,
      auprc: uciMetrics.auprc,
      auprcCi95: uciMetrics.auprc_ci95,
      sensitivity: uciMetrics.sensitivity,
      specificity: uciMetrics.specificity,
      precision: uciMetrics.precision,
      f1: uciMetrics.f1,
      brier: uciCalibration.brier,
      ece: uciCalibration.ece,
      calibrationMethod: uciCalibration.method,
    }),
    validation: Object.freeze({
      level: 'internal patient-disjoint random split',
      externalValidation: false,
      prospectiveValidation: false,
      fairnessAudit: false,
      temporalSplit: false,
      statement:
        'Discrimination and calibration were measured once on a held-out patient-disjoint split. No external, temporal, prospective, or fairness validation exists.',
    }),
    artifacts: Object.freeze([
      Object.freeze({
        kind: 'metrics_and_provenance',
        path: 'src/data/uciReadmissionEvidence.json',
        tracked: true,
        note: 'Metrics, calibration, feature importance, and run provenance consumed by the UI.',
      }),
      Object.freeze({
        kind: 'model_card',
        path: 'research/uci_readmission/artifacts/model_card.json',
        tracked: true,
      }),
      Object.freeze({
        kind: 'evidence_report',
        path: 'research/uci_readmission/artifacts/uci_readmission_evidence.json',
        tracked: true,
      }),
      Object.freeze({
        kind: 'serialized_model',
        path: 'research/uci_readmission/artifacts/uci_readmission_model.joblib',
        tracked: false,
        note: 'Generated by research/uci_readmission/run_experiment.py; gitignored and reproducible from the recorded seed and dataset checksum.',
      }),
      Object.freeze({
        kind: 'experiment_script',
        path: 'research/uci_readmission/run_experiment.py',
        tracked: true,
      }),
    ]),
    limitations: Object.freeze(uciEvidence.limitations),
    provenance: Object.freeze({
      generatedAt: uciEvidence.generatedAt,
      ...uciEvidence.provenance,
    }),
    evidence: Object.freeze([
      Object.freeze({
        label: 'UCI Machine Learning Repository — dataset record',
        url: uciEvidence.dataset.url,
        accessed: '2026-11-19',
      }),
      Object.freeze({
        label: 'Dataset citation recorded in the tracked evidence file',
        citation: uciEvidence.dataset.citation,
        verified: false,
      }),
      Object.freeze({
        label: 'In-app evidence view',
        url: '/uci-readmission-evidence',
        internal: true,
      }),
    ]),
    registeredAt: uciEvidence.generatedAt,
  }),
  Object.freeze({
    id: ARTIFACTS.LACE_READMISSION,
    name: 'CURA MIND LACE/HOSPITAL readmission heuristic',
    shortName: 'LACE/HOSPITAL heuristic',
    version: '2026.11.20',
    status: ENTRY_STATUS.DEMO_ONLY,
    clinicalUse: CLINICAL_USE.PROHIBITED,
    governance: governanceMetadata({
      modelType: 'deterministic-readmission-heuristic',
      sourceReference: 'src/lib/readmissionRisk.js',
      intendedPopulation: 'Workflow demonstration only; not a validated patient population.',
      inputSchema: {
        type: 'object',
        required: ['losDays', 'admissionType'],
        properties: {
          losDays: { type: 'number', minimum: 0, maximum: 30 },
          admissionType: { type: 'string', enum: ['emergent', 'emergency', 'urgent', 'elective'] },
          edVisits6m: { type: 'number', minimum: 0, maximum: 10 },
          comorbidities: { type: 'array', items: { type: 'string', enum: Object.keys(COMORBIDITY_WEIGHTS) } },
          hemoglobin: { type: 'number', minimum: 4, maximum: 20, nullable: true },
          sodium: { type: 'number', minimum: 110, maximum: 160, nullable: true },
          polypharmacyCount: { type: 'number', minimum: 0, maximum: 25 },
          dischargedOnWeekend: { type: 'boolean' },
          livesAlone: { type: 'boolean' },
          followupScheduled: { type: 'boolean' },
        },
      },
      outputSchema: { type: 'object', properties: { score: { type: 'number' }, band: { type: 'string' } } },
      versionHistory: [{ version: '2026.11.20', status: 'current', source: 'tracked implementation and registry record' }],
    }),
    task: 'Band a discharge scenario into a 30-day readmission risk category for workflow demonstration.',
    intendedUse:
      'Interactive teaching and workflow demonstration of a transparent LACE/HOSPITAL-style heuristic. It shows how a small number of discharge factors combine into a risk band.',
    prohibitedUse:
      'Not a validated individual prediction. Do not use to deny care, discharge a patient, allocate resources, or replace clinical judgement.',
    dataset: null,
    split: null,
    model: Object.freeze({
      family: 'Deterministic clinical heuristic',
      label: 'LACE + HOSPITAL-style weighted score',
      hyperparameters: Object.freeze({}),
    }),
    metrics: Object.freeze({}),
    validation: Object.freeze({
      level: 'none',
      externalValidation: false,
      prospectiveValidation: false,
      fairnessAudit: false,
      temporalSplit: false,
      statement:
        'No calibration, discrimination, external, prospective or fairness evaluation has been performed for this heuristic. The displayed probability is a band midpoint, not a calibrated risk.',
    }),
    artifacts: Object.freeze([
      Object.freeze({
        kind: 'implementation',
        path: 'src/lib/readmissionRisk.js',
        tracked: true,
        note: 'Transparent weighted score with named components.',
      }),
      Object.freeze({
        kind: 'interface',
        path: 'src/pages/ReadmissionForecast.jsx',
        tracked: true,
      }),
    ]),
    limitations: Object.freeze([
      'The probability is a band midpoint chosen for display; it was not calibrated against an outcome dataset.',
      'Missing inputs are treated as zero in some paths, which can understate risk.',
      'The score has not been externally or prospectively validated and must not drive clinical decisions.',
    ]),
    provenance: Object.freeze({
      source: 'src/lib/readmissionRisk.js',
      method: 'deterministic-weighted-score',
    }),
    evidence: Object.freeze([
      Object.freeze({
        label: 'In-app readmission workflow',
        url: '/readmission',
        internal: true,
      }),
      Object.freeze({
        label: 'Implementation',
        path: 'src/lib/readmissionRisk.js',
        verified: true,
      }),
    ]),
    registeredAt: '2026-11-20',
  }),
  Object.freeze({
    id: ARTIFACTS.MULTIDISEASE_RISK,
    name: 'CURA MIND multi-disease risk heuristic',
    shortName: 'Multi-disease risk heuristic',
    version: '2026.11.20',
    status: ENTRY_STATUS.DEMO_ONLY,
    clinicalUse: CLINICAL_USE.PROHIBITED,
    governance: governanceMetadata({
      modelType: 'deterministic-multidisease-heuristic',
      sourceReference: 'src/lib/unifiedRiskEngine.js',
      intendedPopulation: 'Current in-browser profile data for research and education only.',
      inputSchema: {
        type: 'object',
        properties: {
          bloodTests: { type: 'array' },
          medicalRecords: { type: 'array' },
          geneticRecords: { type: 'array' },
        },
      },
      outputSchema: { type: 'object', properties: { ranked: { type: 'array' }, coverage: { type: 'object' } } },
      versionHistory: [{ version: '2026.11.20', status: 'current', source: 'tracked implementation and registry record' }],
    }),
    task: 'Combine available biomarkers and history into transparent, per-disease research estimates.',
    intendedUse:
      'Research and education only: shows which inputs are present, which are missing, and how a transparent model produces each estimate.',
    prohibitedUse:
      'Not a diagnostic or triage system. Do not use for patient care, insurance, employment, or resource-allocation decisions.',
    dataset: null,
    split: null,
    model: Object.freeze({
      family: 'Deterministic multi-model heuristic',
      label: 'Existing in-app disease risk models',
      hyperparameters: Object.freeze({}),
    }),
    metrics: Object.freeze({}),
    validation: Object.freeze({
      level: 'none',
      externalValidation: false,
      prospectiveValidation: false,
      fairnessAudit: false,
      temporalSplit: false,
      statement:
        'No independent validation exists for the combined multi-disease engine. Coverage and missing-input reports are descriptive, not evidence of clinical validity.',
    }),
    artifacts: Object.freeze([
      Object.freeze({
        kind: 'implementation',
        path: 'src/lib/unifiedRiskEngine.js',
        tracked: true,
      }),
      Object.freeze({
        kind: 'interface',
        path: 'src/pages/RiskIntelligence.jsx',
        tracked: true,
      }),
    ]),
    limitations: Object.freeze([
      'Estimates depend on the inputs present in the active profile; absent inputs are reported rather than imputed.',
      'No external, prospective, calibration or fairness validation has been performed.',
      'A high or low estimate is not a diagnosis and must be interpreted by a qualified professional.',
    ]),
    provenance: Object.freeze({
      source: 'src/lib/unifiedRiskEngine.js',
      method: 'deterministic-multi-model',
    }),
    evidence: Object.freeze([
      Object.freeze({
        label: 'Risk Intelligence module',
        url: '/risk',
        internal: true,
      }),
    ]),
    registeredAt: '2026-11-20',
  }),
  Object.freeze({
    id: ARTIFACTS.LIVER_FIBROSIS,
    name: 'CURA MIND liver fibrosis formula engine',
    shortName: 'Liver fibrosis formulas',
    version: 'unversioned-source',
    status: ENTRY_STATUS.DEMO_ONLY,
    clinicalUse: CLINICAL_USE.PROHIBITED,
    governance: governanceMetadata({
      modelType: 'deterministic-clinical-formula-engine',
      sourceReference: 'src/lib/liverFibrosis.js',
      intendedPopulation: 'Research and education only; formula inputs must meet the source formula assumptions.',
      inputSchema: {
        type: 'object',
        properties: {
          age: { type: 'number', minimum: 18, maximum: 100, nullable: true },
          ast: { type: 'number', minimum: 1, maximum: 5000, nullable: true },
          alt: { type: 'number', minimum: 1, maximum: 5000, nullable: true },
          platelets: { type: 'number', minimum: 5, maximum: 1200, nullable: true },
          albumin: { type: 'number', minimum: 0.5, maximum: 6.5, nullable: true },
          bmi: { type: 'number', minimum: 10, maximum: 80, nullable: true },
          astUln: { type: 'number', minimum: 10, maximum: 200, nullable: true },
          impairedGlucoseOrDiabetes: { type: 'boolean', nullable: true },
          bloodTests: { type: 'array' },
          activeProfile: { type: 'object' },
        },
      },
      outputSchema: { type: 'object', properties: { results: { type: 'array' }, concordance: { type: 'string' } } },
    }),
    task: 'Calculate FIB-4, APRI, and NAFLD Fibrosis Score from available profile and laboratory fields.',
    intendedUse: 'Transparent arithmetic reproduction of existing formulas for research and education only.',
    prohibitedUse: 'Not a diagnosis, clinical interpretation, or substitute for clinician review.',
    dataset: null,
    split: null,
    model: Object.freeze({ family: 'Deterministic formula engine', label: 'FIB-4 / APRI / NAFLD Fibrosis Score', hyperparameters: Object.freeze({}) }),
    metrics: Object.freeze({}),
    validation: Object.freeze({
      level: 'none',
      externalValidation: false,
      prospectiveValidation: false,
      fairnessAudit: false,
      temporalSplit: false,
      statement: 'No local or external performance evaluation has been recorded for this in-app implementation.',
    }),
    artifacts: Object.freeze([
      Object.freeze({ kind: 'implementation', path: 'src/lib/liverFibrosis.js', tracked: true }),
      Object.freeze({ kind: 'interface', path: 'src/pages/LiverAssessmentPage.jsx', tracked: true }),
    ]),
    limitations: Object.freeze([
      'Results are formula outputs, not diagnoses or calibrated patient-level risks.',
      'Missing, stale, or incompatible units can make a formula unavailable or inappropriate.',
      'No local performance, fairness, external, or prospective evaluation is recorded.',
    ]),
    provenance: Object.freeze({ source: 'src/lib/liverFibrosis.js', method: 'deterministic-formula' }),
    evidence: Object.freeze([{ label: 'Existing liver assessment implementation', path: 'src/lib/liverFibrosis.js', verified: true }]),
  }),
  Object.freeze({
    id: ARTIFACTS.GENETIC_REVIEW,
    name: 'CURA MIND genetic record review',
    shortName: 'Genetic record review',
    version: 'unversioned-source',
    status: ENTRY_STATUS.DEMO_ONLY,
    clinicalUse: CLINICAL_USE.PROHIBITED,
    governance: governanceMetadata({
      modelType: 'deterministic-record-review',
      sourceReference: 'src/lib/healthAggregation.js',
      intendedPopulation: 'Research annotations already present in the active profile; no population inference.',
      inputSchema: { type: 'object', properties: { geneticRecords: { type: 'array' } } },
      outputSchema: { type: 'object', properties: { variants: { type: 'array' }, carried: { type: 'array' } } },
    }),
    task: 'Summarize stored variant rows and reported zygosity without inferring pathogenicity.',
    intendedUse: 'Display and organization of user-supplied or imported genetic records for research review.',
    prohibitedUse: 'Not variant interpretation, diagnosis, treatment selection, or genetic counseling.',
    dataset: null,
    split: null,
    model: Object.freeze({ family: 'Deterministic record summarizer', label: 'Genetic record review', hyperparameters: Object.freeze({}) }),
    metrics: Object.freeze({}),
    validation: Object.freeze({
      level: 'none',
      externalValidation: false,
      prospectiveValidation: false,
      fairnessAudit: false,
      temporalSplit: false,
      statement: 'No variant interpretation or clinical validity evaluation is performed by this review engine.',
    }),
    artifacts: Object.freeze([
      Object.freeze({ kind: 'implementation', path: 'src/lib/healthAggregation.js', tracked: true }),
      Object.freeze({ kind: 'interface', path: 'src/pages/GeneticExplorer.jsx', tracked: true }),
    ]),
    limitations: Object.freeze([
      'No pathogenicity, inheritance, penetrance, or drug-response interpretation is generated.',
      'Displayed records retain the source classification and may be incomplete or unverified.',
      'No performance evaluation is applicable or recorded.',
    ]),
    provenance: Object.freeze({ source: 'src/lib/healthAggregation.js', method: 'deterministic-record-review' }),
    evidence: Object.freeze([{ label: 'Existing genetic record review', path: 'src/lib/healthAggregation.js', verified: true }]),
  }),
  Object.freeze({
    id: ARTIFACTS.INFECTION_EXPOSURE,
    name: 'CURA MIND infection exposure classifier',
    shortName: 'Infection exposure rules',
    version: 'unversioned-source',
    status: ENTRY_STATUS.DEMO_ONLY,
    clinicalUse: CLINICAL_USE.PROHIBITED,
    governance: governanceMetadata({
      modelType: 'deterministic-rule-classifier',
      sourceReference: 'src/lib/exposureProphylaxis.js',
      intendedPopulation: 'Rule demonstration only; local epidemiology and guidance are not modeled.',
      inputSchema: {
        type: 'object',
        required: ['animalId', 'exposureIds'],
        properties: {
          animalId: { type: 'string', enum: ANIMALS.map((item) => item.id) },
          exposureIds: {
            type: 'array',
            items: { type: 'string', enum: EXPOSURES.map((item) => item.id) },
          },
          previouslyVaccinated: { type: 'boolean' },
          immunocompromised: { type: 'boolean' },
          daysSinceExposure: { type: 'number', minimum: 0, maximum: 365 },
          woundTypeId: { type: 'string', enum: WOUND_TYPES.map((item) => item.id) },
          completedPrimarySeries: { type: 'boolean' },
          yearsSinceLastDose: { type: 'number', minimum: 0, maximum: 30, nullable: true },
          tdapAvailable: { type: 'boolean' },
        },
      },
      outputSchema: { type: 'object', properties: { category: { type: 'number' }, schedule: { type: 'array' } } },
    }),
    task: 'Classify selected exposure categories and construct the existing rule-based prophylaxis schedule.',
    intendedUse: 'Research and workflow demonstration of the local deterministic exposure rules.',
    prohibitedUse: 'Not triage, a treatment order, or a substitute for urgent local clinical assessment.',
    dataset: null,
    split: null,
    model: Object.freeze({ family: 'Deterministic rules', label: 'Exposure classification and schedule', hyperparameters: Object.freeze({}) }),
    metrics: Object.freeze({}),
    validation: Object.freeze({
      level: 'none',
      externalValidation: false,
      prospectiveValidation: false,
      fairnessAudit: false,
      temporalSplit: false,
      statement: 'No local or external performance evaluation is recorded; local guidance and epidemiology may differ.',
    }),
    artifacts: Object.freeze([
      Object.freeze({ kind: 'implementation', path: 'src/lib/exposureProphylaxis.js', tracked: true }),
      Object.freeze({ kind: 'interface', path: 'src/pages/InfectionRiskPage.jsx', tracked: true }),
    ]),
    limitations: Object.freeze([
      'The output does not account for local epidemiology, current vaccine availability, or jurisdiction-specific guidance.',
      'No performance, external, prospective, or fairness evaluation is recorded.',
      'The tool does not execute real-world medical actions.',
    ]),
    provenance: Object.freeze({ source: 'src/lib/exposureProphylaxis.js', method: 'deterministic-rules' }),
    evidence: Object.freeze([{ label: 'Existing exposure rules', path: 'src/lib/exposureProphylaxis.js', verified: true }]),
  }),
]);

const byId = new Map(REGISTRY_ENTRIES.map((entry) => [entry.id, entry]));

export function listRegistryEntries() {
  return REGISTRY_ENTRIES.slice();
}

export function getRegistryEntry(id) {
  return byId.get(id) || null;
}

export function registrySummary() {
  const summary = { total: REGISTRY_ENTRIES.length, byStatus: {}, clinicalUseProhibited: 0 };
  for (const entry of REGISTRY_ENTRIES) {
    summary.byStatus[entry.status] = (summary.byStatus[entry.status] || 0) + 1;
    if (entry.clinicalUse === CLINICAL_USE.PROHIBITED) summary.clinicalUseProhibited += 1;
  }
  return summary;
}

/**
 * Claims hygiene.
 *
 * These patterns flag language that implies clinical validation, diagnostic
 * authority, or an unsupported quantitative effect. The scanner is advisory:
 * it returns matches for review, and is intentionally not a grammar checker.
 */
export const CLAIM_POLICY = Object.freeze({
  forbiddenPatterns: Object.freeze([
    Object.freeze({
      id: 'clinical-validation',
      pattern: /\b(validated|clinically proven|clinically validated)\b/i,
      reason: 'Requires external/prospective validation, which no CURA MIND model currently has.',
    }),
    Object.freeze({
      id: 'diagnostic-authority',
      pattern: /\b(diagnoses|diagnostic accuracy|detects? [a-z]+ with)\b/i,
      reason: 'No regulated diagnostic engine exists in this repository.',
    }),
    Object.freeze({
      id: 'unsupported-effect-size',
      pattern: /\b(reduces?|decreases?|improves?)\b[^.]{0,40}\b\d+(\.\d+)?\s*%/i,
      reason: 'Quantitative effect claims need a cited study and an applicable population.',
    }),
    Object.freeze({
      id: 'autonomous-action',
      pattern: /\b(autonomously (treats|orders|prescribes)|without clinician review)\b/i,
      reason: 'Clinical actions require human review and authorization.',
    }),
  ]),
});

export function scanClaims(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  return CLAIM_POLICY.forbiddenPatterns
    .filter((rule) => rule.pattern.test(text))
    .map((rule) => ({ id: rule.id, reason: rule.reason }));
}

export function isResearchUse(use) {
  return RESEARCH_USES.includes(use);
}

export function isClinicalUse(use) {
  return CLINICAL_USES.includes(use);
}

/**
 * Local-mode mirror of the server authorization policy.
 *
 * The server remains authoritative. This function exists so the offline build
 * and unit tests enforce the same research-versus-clinical boundary instead of
 * relying on a UI badge.
 */
export function authorizeLocalUse(artifactId, use, { version = null } = {}) {
  const entry = getRegistryEntry(artifactId);
  if (!isResearchUse(use) && !isClinicalUse(use)) {
    throw new Error(`Unknown registry use: ${use}`);
  }
  if (!entry) {
    return {
      allowed: false,
      reason: 'No registry entry exists for this artifact.',
      disclosureRequired: false,
      entry: null,
      source: 'local',
    };
  }
  if (entry.isStale) {
    return {
      allowed: false,
      reason: 'Registry entry is stale and must be re-verified.',
      disclosureRequired: false,
      entry,
      source: 'local',
    };
  }
  if (version && version !== entry.version) {
    return {
      allowed: false,
      reason: `Requested version ${version} does not match registered version ${entry.version}.`,
      disclosureRequired: false,
      entry,
      source: 'local',
    };
  }
  if (entry.status === ENTRY_STATUS.RETIRED) {
    return {
      allowed: false,
      reason: 'This artifact is retired and cannot be executed.',
      disclosureRequired: false,
      entry,
      source: 'local',
    };
  }
  if (entry.status === ENTRY_STATUS.DEPRECATED && use !== 'display') {
    return {
      allowed: false,
      reason: 'This artifact is deprecated and cannot be used for execution or reporting.',
      disclosureRequired: false,
      entry,
      source: 'local',
    };
  }
  if (isClinicalUse(use) && entry.clinicalUse !== CLINICAL_USE.CLEARED) {
    return {
      allowed: false,
      reason: `This artifact is not cleared for clinical use. Its registered clinical use is ${entry.clinicalUse}.`,
      disclosureRequired: false,
      entry,
      source: 'local',
    };
  }
  if (isClinicalUse(use) && ![ENTRY_STATUS.VALIDATED, ENTRY_STATUS.CLEARED].includes(entry.status)) {
    return {
      allowed: false,
      reason: 'This artifact has no validated or cleared status for clinical use.',
      disclosureRequired: false,
      entry,
      source: 'local',
    };
  }
  return {
    allowed: true,
    reason: 'Allowed under the registered research-use boundary.',
    disclosureRequired: entry.clinicalUse !== CLINICAL_USE.CLEARED,
    entry,
    source: 'local',
  };
}
