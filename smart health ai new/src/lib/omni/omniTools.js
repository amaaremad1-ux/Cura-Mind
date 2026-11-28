/**
 * OMNI AI tool registry.
 *
 * Every tool is an adapter over a capability that already exists in CURA MIND.
 * No clinical calculation is re-implemented here:
 *
 *   - laboratory review          -> appDataSelectors
 *   - liver fibrosis scores      -> liverFibrosis
 *   - genetic variant review     -> healthAggregation + geneticModel
 *   - rabies / tetanus exposure  -> exposureProphylaxis
 *   - 30-day readmission score   -> readmissionRisk
 *   - multi-disease risk models  -> unifiedRiskEngine.assessHealthRisks
 *   - validation metrics         -> benchmark.runBenchmark
 *   - datasets / runs / evidence  -> researchOps + AppDataContext
 *   - medical evidence           -> curated official sources + Europe PMC
 *
 * Read-only by default. The only write tool (`dataset.freeze`) is marked
 * `consequential` and must be confirmed by the user before it runs.
 */

import { buildSnapshot } from '../grounding.js';
import {
  completenessReport,
  outOfRangeEntries,
} from '../appDataSelectors.js';
import { assessLiverFibrosis } from '../liverFibrosis.js';
import { calculateReadmissionRisk, COMORBIDITY_WEIGHTS } from '../readmissionRisk.js';
import { assessHealthRisks } from '../unifiedRiskEngine.js';
import { buildProfileHealthSnapshot, variantOverview } from '../healthAggregation.js';
import { assessSignalQuality } from '../signalQuality.js';
import { classifyRabiesExposure, rabiesPepPlan, ANIMALS, EXPOSURES } from '../exposureProphylaxis.js';
import { searchKnowledgeBase } from '../../data/medicalKnowledgeBase.js';
import { runBenchmark } from '../benchmark.js';
import { getEvents } from '../audit.js';
import { nextVersion } from '../researchOps.js';
import { searchAuthoritativeSources, searchEuropePmc } from './omniEvidence.js';
import {
  clampText,
  redactIdentifiers,
  safeLiteratureQuery,
  validateString,
} from './omniPrivacy.js';
import uciEvidence from '../../data/uciReadmissionEvidence.json';
import { ARTIFACTS, getRegistryEntry } from '../registry.js';
import { authorizeArtifactUse } from '../registryGate.js';
import { createEvidenceClaim, createEvidenceSource, evaluateEvidenceClaim } from '../evidenceLedger.js';
import { createReportEnvelope, REPORT_STATUS } from '../unifiedReportEnvelope.js';
import { validateModelInput } from '../modelGovernance.js';
import { answerFileQuestion } from '../fileIntelligence.js';

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const pct = (v, dp = 1) => (v == null ? 'not available' : `${(v * 100).toFixed(dp)}%`);
const round = (v, dp = 2) => (v == null ? null : Number(v.toFixed(dp)));

function result(partial) {
  return {
    status: 'ok',
    summary: '',
    facts: [],
    evidence: [],
    limitations: [],
    citations: [],
    explain: [],
    data: null,
    ...partial,
  };
}

function needsInput(message, fields = [], extra = {}) {
  return result({ status: 'needs-input', summary: message, data: { fields }, ...extra });
}

function toolError(message) {
  return result({ status: 'error', summary: message });
}

function getSnapshot(ctx) {
  if (!ctx._snapshot) ctx._snapshot = buildSnapshot(ctx.appData);
  return ctx._snapshot;
}

function latestLab(labs, pattern) {
  const match = (labs ?? [])
    .filter((l) => pattern.test(String(l?.name ?? '')) && num(l?.value) != null)
    .sort((a, b) => String(b?.date ?? '').localeCompare(String(a?.date ?? '')));
  return match[0] ?? null;
}

function labInput(label, entry) {
  if (!entry) return null;
  return { label, value: entry.value, unit: entry.unit ?? '', date: entry.date ?? null, name: entry.name };
}

function formatLab(entry) {
  if (!entry) return 'not recorded';
  return `${entry.value}${entry.unit ? ` ${entry.unit}` : ''}${entry.date ? ` (${entry.date})` : ''}`;
}

function riskAssessment(ctx) {
  const app = ctx.appData;
  const profile = app.activeProfile ?? app.profile ?? {};
  const snapshot = buildProfileHealthSnapshot({
    profile: {
      id: profile.id,
      name: profile.name,
      age: profile.age,
      sex: profile.sex,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      flags: profile.flags,
      isPrimary: profile.isPrimary,
    },
    records: app.activeProfileRecords,
    appStore: {
      bloodTests: app.bloodTests,
      geneticRecords: app.geneticRecords,
      conversations: app.conversations,
      bioSignals: app.bioSignals,
    },
  });
  return assessHealthRisks(snapshot);
}

function metricFromModel(model, key) {
  const metrics = model?.test?.metrics ?? model?.testMetrics ?? {};
  return num(metrics[key]);
}

export function bestUciModel(ctx = {}) {
  if (ctx?.source && ctx.source !== 'uci') return null;
  const entries = Object.entries(uciEvidence?.models ?? {});
  const scored = entries
    .map(([id, m]) => ({ id, model: m, auroc: metricFromModel(m, 'auroc') }))
    .filter((x) => x.auroc != null && x.id !== 'prevalence');
  scored.sort((a, b) => b.auroc - a.auroc);
  return scored[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Read-only clinical/data tools                                       */
/* ------------------------------------------------------------------ */

/**
 * Conversation history (page memory only).
 *
 * This is the ONLY tool that may read prior turns. It exists so an explicit
 * request such as "what did I ask before?" has a real, traceable source instead
 * of the router silently reusing old text. The conversation is held in page
 * memory; it is never read from localStorage, the application database, or
 * another user's session.
 */
const conversationHistory = {
  id: 'conversation.history',
  agent: 'governance',
  label: 'Current conversation history',
  description: 'Lists prior turns from this page session only. Used when the user explicitly asks about earlier messages.',
  module: { label: 'OMNI AI', route: '/omni-ai' },
  mode: 'read',
  examples: ['What did I ask before?', 'Show the previous messages in this conversation'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const turns = Array.isArray(ctx.conversation) ? ctx.conversation : [];
    const recent = turns.slice(-12);
    if (!recent.length) {
      return result({
        status: 'insufficient-data',
        summary: 'This page session has no earlier conversation turns. OMNI does not load history from another session, the browser store, or the application database.',
        limitations: ['Conversation memory exists only for the turns sent with this request.'],
        explain: ['No persisted conversation store is read by this tool.'],
      });
    }
    const facts = recent.map((turn, index) => ({
      label: `Turn ${index + 1} - ${turn.role === 'user' ? 'you asked' : 'OMNI answered'}`,
      value: clampText(turn.role === 'user' ? turn.text : turn.summary ?? turn.text, 320),
      note: turn.at ? String(turn.at).slice(0, 19).replace('T', ' ') : null,
    }));
    return result({
      summary: `This page session contains ${recent.length} earlier turn(s). They are conversation context, not verified evidence, and they are not shared with other sessions.`,
      facts,
      evidence: [
        { label: 'Source', detail: 'Session-scoped conversation messages sent by this browser tab.' },
        { label: 'Isolation', detail: 'Other anonymous sessions, signed-in accounts and past visits are not accessible here.' },
      ],
      limitations: [
        'Conversation history is unverified user-provided or generated text; it is not a clinical record.',
        'Reloading the page or leaving OMNI ends this page-session history.',
      ],
      explain: ['The orchestrator passes only the current tab conversation; this tool performs no database or storage query.'],
    });
  },
};

const patientSummary = {
  id: 'patient.summary',
  agent: 'clinical-data',
  label: 'Patient data overview',
  description: 'Counts, availability and completeness across the active profile. No name or record identifier is returned.',
  module: { label: 'Unified Health & Risk', route: '/unified-dashboard' },
  mode: 'read',
  examples: ['Analyze this authorized patient record', 'Summarize the active profile'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const s = getSnapshot(ctx);
    const comp = completenessReport({
      medicalRecords: ctx.appData.medicalRecords,
      bloodTests: ctx.appData.bloodTests,
      geneticRecords: ctx.appData.geneticRecords,
      bioSignals: ctx.appData.bioSignals,
      hubItems: ctx.appData.hubItems,
    });
    const profile = ctx.appData.activeProfile;
    const facts = [
      { label: 'Profile scope', value: profile?.isPrimary ? 'Primary synthetic/demo profile' : `Family profile (${profile?.relation ?? 'relation not stated'})` },
      { label: 'Age / sex', value: profile?.age != null ? `${profile.age} y / ${profile.sex ?? 'not stated'}` : 'not recorded' },
      { label: 'Laboratory entries', value: s.bloodTests.count },
      { label: 'Uploaded records', value: s.medicalRecords.count },
      { label: 'Genetic variants', value: s.genetic.count },
      { label: 'Bio-signal recordings', value: s.signals?.count ?? 0 },
      { label: 'Research runs', value: ctx.appData.researchRuns?.length ?? 0 },
      { label: 'Dataset versions', value: ctx.appData.datasetVersions?.length ?? 0 },
      { label: 'Field completeness', value: comp.overall.pct == null ? 'not computable' : `${comp.overall.pct}%` },
    ];
    return result({
      summary: `Available data: ${s.available.join('; ') || 'none'}. Missing: ${s.missing.join('; ') || 'none declared'}.`,
      facts,
      evidence: [
        ...(s.available.length ? [{ label: 'Available evidence', detail: s.available.join('; ') }] : []),
        ...(s.missing.length ? [{ label: 'Missing evidence', detail: s.missing.join('; '), tone: 'warn' }] : []),
        {
          label: 'Privacy',
          detail: 'OMNI returns aggregate counts and clinical values only. Names and record identifiers are withheld.',
        },
      ],
      limitations: [
        'The active profile is synthetic demo data unless records were explicitly uploaded in this browser.',
        'Counts describe what is stored, not whether the data is clinically complete or verified.',
      ],
      explain: [
        'The overview is a direct count of the in-browser application stores; nothing is imputed.',
        `Completeness is field-level across ${comp.scoredDomains} scored domain(s), weighted by record count.`,
      ],
    });
  },
};

const labsReview = {
  id: 'labs.review',
  agent: 'clinical-data',
  label: 'Laboratory review',
  description: 'Latest values, laboratory ranges, out-of-range findings, trends and completeness.',
  module: { label: 'Blood & Laboratory Data', route: '/blood-lab' },
  mode: 'read',
  examples: ['Explain my latest blood test', 'Which laboratory values are out of range?'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const s = getSnapshot(ctx);
    const latest = s.bloodTests.latest ?? [];
    if (!latest.length) {
      return result({
        status: 'insufficient-data',
        summary: 'No laboratory entries are stored for the active profile.',
        limitations: ['No value is estimated when no laboratory record exists.'],
      });
    }
    const outOfRange = outOfRangeEntries(ctx.appData.bloodTests);
    const latestOut = latest.filter((entry) =>
      outOfRange.some((o) => o.id === entry.id || (o.name === entry.name && o.date === entry.date && o.value === entry.value)),
    );
    const facts = [
      { label: 'Analytes on record', value: s.bloodTests.analytes.length },
      { label: 'Laboratory entries', value: s.bloodTests.count },
      { label: 'Out-of-range (latest per analyte)', value: latestOut.length, tone: latestOut.length ? 'warn' : 'good' },
      { label: 'Completeness (value + unit + date)', value: pct(s.bloodTests.completeness) },
    ];
    const evidence = latest.slice(0, 18).map((entry) => {
      const trend = s.bloodTests.trends?.[entry.name];
      return {
        label: entry.name,
        detail: `${formatLab(entry)}; range ${entry.referenceRange ?? 'not supplied'}; ${trend?.direction && trend.direction !== 'insufficient' ? `trend ${trend.direction}` : 'trend not computable'}`,
        tone: latestOut.includes(entry) ? 'warn' : undefined,
      };
    });
    return result({
      summary: `${latest.length} analyte(s) with a latest value. ${latestOut.length} latest value(s) fall outside a laboratory-supplied range. Out-of-range does not equal disease.`,
      facts,
      evidence,
      limitations: [
        'A reference range is only applied when the laboratory supplied one; missing ranges are not replaced.',
        'Trends need at least two numeric values and are described as direction only, without statistical significance.',
        'Synthetic demo values are labelled in the source record; uploaded values are not independently verified.',
      ],
      explain: [
        'Latest values come from latestPerAnalyte(); out-of-range calls come from evaluateAgainstRange() only when a range exists.',
        'No missing value is imputed and no result is labelled as a diagnosis.',
      ],
    });
  },
};

const liverAssess = {
  id: 'liver.assess',
  agent: 'liver',
  label: 'Liver fibrosis assessment',
  description: 'Runs the existing FIB-4, APRI and NAFLD Fibrosis Score formulae on recorded inputs and reports concordance.',
  module: { label: 'Liver Cirrhosis Lab', route: '/liver-cirrhosis-lab' },
  mode: 'read',
  registry: [{ artifactId: ARTIFACTS.LIVER_FIBROSIS, use: 'omni', inputSource: 'appData' }],
  examples: ['Run liver assessment', 'Calculate FIB-4 and APRI from the record'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const app = ctx.appData;
    const profile = app.activeProfile ?? {};
    const labs = app.bloodTests ?? [];
    const ast = latestLab(labs, /^ast\b|aspartate/i);
    const alt = latestLab(labs, /^alt\b|alanine/i);
    const platelets = latestLab(labs, /platelet/i);
    const albumin = latestLab(labs, /albumin/i);
    const bilirubin = latestLab(labs, /bilirubin/i);
    const glucose = latestLab(labs, /glucose|fbg/i);
    const hba1c = latestLab(labs, /hba1c|a1c|glycated/i);

    const heightCm = num(profile.heightCm);
    const weightKg = num(profile.weightKg);
    const bmi = heightCm && weightKg ? weightKg / (heightCm / 100) ** 2 : num(profile.bmi);
    const hba1cVal = num(hba1c?.value);
    const glucoseVal = num(glucose?.value);
    const impaired =
      hba1cVal != null || glucoseVal != null
        ? (hba1cVal != null && hba1cVal >= 6.5) || (glucoseVal != null && glucoseVal >= 100)
        : null;

    const assessment = assessLiverFibrosis({
      age: num(profile.age),
      bmi: bmi == null ? null : round(bmi, 1),
      impairedGlucoseOrDiabetes: impaired,
      ast: num(ast?.value),
      alt: num(alt?.value),
      platelets: num(platelets?.value),
      albumin: num(albumin?.value),
      bilirubin: num(bilirubin?.value),
    });

    const inputs = [
      labInput('AST', ast),
      labInput('ALT', alt),
      labInput('Platelets', platelets),
      labInput('Albumin', albumin),
      labInput('Bilirubin', bilirubin),
    ].filter(Boolean);

    const facts = assessment.results.map((r) => ({
      label: r.score,
      value: r.value == null ? 'cannot compute' : `${r.value}`,
      note: r.band,
      tone: r.tone,
    }));
    facts.push({ label: 'BMI used', value: bmi == null ? 'not recorded' : bmi.toFixed(1) });
    facts.push({ label: 'Glucose / diabetes flag', value: impaired == null ? 'not recorded' : impaired ? 'impaired glucose or diabetes' : 'not in the impaired/diabetes range' });

    const missing = [...new Set(assessment.results.flatMap((r) => r.missing ?? []))];
    return result({
      status: assessment.results.some((r) => r.value != null) ? 'ok' : 'insufficient-data',
      summary: `${assessment.concordance}. ${assessment.nextStep}`,
      facts,
      evidence: inputs.map((i) => ({
        label: i.label,
        detail: `${i.value}${i.unit ? ` ${i.unit}` : ''}${i.date ? ` on ${i.date}` : ''} (${i.name ?? i.label})`,
      })),
      limitations: [
        ...assessment.results.filter((r) => r.value != null).map((r) => r.caveat),
        missing.length ? `Inputs not available: ${missing.join(', ')}. Those scores are not computed.` : null,
        'These are arithmetic reproductions of published formulae, not a diagnosis or a biopsy substitute.',
      ].filter(Boolean),
      explain: assessment.results
        .filter((r) => r.value != null)
        .map((r) => `${r.score}: ${r.formula} = ${r.value}; ${r.reference}.`),
    });
  },
};

const geneticsReview = {
  id: 'genetics.review',
  agent: 'genetics',
  label: 'Genetic variant review',
  description: 'Reviews recorded variants, zygosity and declared evidence level without inferring pathogenicity.',
  module: { label: 'Genetic Research Explorer', route: '/genetic-explorer' },
  mode: 'read',
  registry: [{ artifactId: ARTIFACTS.GENETIC_REVIEW, use: 'omni', inputSource: 'appData' }],
  examples: ['Review genetic information', 'What variants are recorded?'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const genes = ctx.appData.geneticRecords ?? [];
    if (!genes.length) {
      return result({
        status: 'insufficient-data',
        summary: 'No genetic variant records are stored for the active profile.',
        limitations: ['No variant or risk is inferred from absent data.'],
      });
    }
    const variants = variantOverview(genes);
    const carried = variants.filter((v) => v.carried);
    const facts = [
      { label: 'Variant rows', value: variants.length },
      { label: 'Carried (alternate allele reported)', value: carried.length },
      { label: 'Distinct genes carried', value: [...new Set(carried.map((v) => v.gene))].join(', ') || 'none' },
      { label: 'Evidence level stated', value: variants.filter((v) => v.classification && v.classification !== 'Research-only variant').length },
    ];
    return result({
      summary: `${variants.length} variant row(s); ${carried.length} report an alternate allele. These are research annotations, not a genetic diagnosis.`,
      facts,
      evidence: variants.slice(0, 15).map((v) => ({
        label: `${v.gene} ${v.variant}`,
        detail: `${v.zygosity}; ${v.classification}; source ${v.source}; ${v.carried ? 'alternate allele reported' : 'no alternate allele reported'}`,
        tone: v.carried ? 'warn' : undefined,
      })),
      limitations: [
        'Carrying a variant is not the same as having, or developing, a condition.',
        'No pathogenicity classification or inheritance pattern is inferred by OMNI.',
        'Clinical genetic interpretation requires confirmatory testing and genetic counselling.',
      ],
      explain: [
        'carriesVariant() requires a reported alternate allele; homozygous-reference rows are not counted as carriers.',
        'Variant rows are displayed as recorded. No population frequency or penetrance is invented.',
      ],
    });
  },
};

const infectionExposure = {
  id: 'infection.exposure',
  agent: 'infection',
  label: 'Rabies / tetanus exposure assessment',
  description: 'Runs the existing exposure classifier and PEP planner for an explicitly described exposure.',
  module: { label: 'Infection Risk', route: '/infection-risk' },
  mode: 'read',
  registry: [{ artifactId: ARTIFACTS.INFECTION_EXPOSURE, use: 'omni', inputSource: 'arguments' }],
  examples: ['Analyze infection risk for a dog bite', 'Rabies exposure: bat, category III wound'],
  validate: (args = {}) => {
    if (!args.animalId) {
      return {
        ok: true,
        needsInput: true,
        fields: [
          { id: 'animalId', label: 'Animal', options: ANIMALS.map((a) => ({ value: a.id, label: a.label })) },
          { id: 'exposureIds', label: 'Exposure type', options: EXPOSURES.map((e) => ({ value: e.id, label: `${e.label} (Category ${e.category})` })), multiple: true },
        ],
      };
    }
    return { ok: true, value: args };
  },
  run: (ctx, args = {}) => {
    const animalId = String(args.animalId ?? 'unknown');
    const exposureIds = Array.isArray(args.exposureIds) ? args.exposureIds : [];
    if (!exposureIds.length) {
      return needsInput('Select at least one exposure type. A PEP plan cannot be produced from no exposure input.', [
        { id: 'exposureIds', label: 'Exposure type', options: EXPOSURES.map((e) => ({ value: e.id, label: `${e.label} (Category ${e.category})` })), multiple: true },
      ]);
    }
    const exposure = classifyRabiesExposure({ exposureIds, animalId });
    const plan = rabiesPepPlan({
      category: exposure.category,
      previouslyVaccinated: Boolean(args.previouslyVaccinated),
      immunocompromised: Boolean(args.immunocompromised),
      daysSinceExposure: num(args.daysSinceExposure) ?? 0,
      lowRiskAnimal: exposure.lowRiskAnimal,
      noExposureSelected: exposure.noExposureSelected,
    });
    return result({
      summary: `${plan.headline}. ${plan.actions[0] ?? ''}`,
      facts: [
        { label: 'WHO exposure category', value: `Category ${plan.category}`, tone: plan.tone },
        { label: 'Animal', value: exposure.animal?.label ?? animalId },
        { label: 'Bat override applied', value: exposure.batOverride ? 'yes' : 'no' },
        { label: 'Days since exposure', value: plan.daysSinceExposure },
      ],
      evidence: [
        ...plan.actions.map((a) => ({ label: 'Action', detail: a })),
        ...plan.schedule.map((s) => ({ label: `Day ${s.day}`, detail: s.action })),
        { label: 'Animal observation', detail: plan.animalObservation },
      ],
      limitations: [
        'This is an exposure-classification aid, not a substitute for urgent clinical assessment.',
        'Local rabies epidemiology, vaccine availability and national guidance change the plan.',
        plan.tone === 'bad' ? 'Category III exposure is time-critical. Seek emergency clinical care now.' : null,
      ].filter(Boolean),
      explain: [
        'Category is the highest category among the selected exposure types; bat contact escalates to Category III unless already higher.',
        'The PEP schedule is generated by the existing rabiesPepPlan() function from the selected category and vaccination status.',
      ],
    });
  },
};

const readmissionRisk = {
  id: 'risk.readmission',
  agent: 'risk',
  label: '30-day readmission scenario',
  description: 'Runs the existing LACE/HOSPITAL-style readmission calculator for an explicitly supplied discharge scenario.',
  module: { label: 'Readmission Forecast', route: '/readmission' },
  mode: 'read',
  registry: [{ artifactId: ARTIFACTS.LACE_READMISSION, use: 'omni' }],
  examples: ['30-day readmission risk for LOS 5 days, emergent admission, heart failure and diabetes, 2 ED visits'],
  validate: (args = {}) => {
    const text = String(args.text ?? '');
    const los = num(args.losDays ?? text.match(/(?:los|length of stay)\D{0,12}(\d+(?:\.\d+)?)/i)?.[1]);
    const admissionType = args.admissionType ?? text.match(/\b(emergent|emergency|urgent|elective)\b/i)?.[1]?.toLowerCase();
    const edVisits = num(args.edVisits6m ?? text.match(/(\d+)\s*(?:ed|emergency|prior)\s*(?:visit|department)/i)?.[1]);
    const comorbidities = Array.isArray(args.comorbidities)
      ? args.comorbidities
      : Object.keys(COMORBIDITY_WEIGHTS).filter((id) => new RegExp(`\\b${id}\\b`, 'i').test(text) || new RegExp(COMORBIDITY_WEIGHTS[id].label.split(' ')[0], 'i').test(text));
    if (los == null || !admissionType) {
      return {
        ok: true,
        needsInput: true,
        fields: [
          { id: 'losDays', label: 'Length of stay (days)', type: 'number' },
          { id: 'admissionType', label: 'Admission type', options: ['emergent', 'urgent', 'elective'].map((v) => ({ value: v, label: v })) },
          { id: 'edVisits6m', label: 'ED visits in prior 6 months', type: 'number' },
          { id: 'comorbidities', label: 'Comorbidities (optional)', multiple: true, options: Object.entries(COMORBIDITY_WEIGHTS).map(([value, m]) => ({ value, label: m.label })) },
        ],
      };
    }
    return { ok: true, value: { losDays: los, admissionType, edVisits6m: edVisits ?? 0, comorbidities, previouslyVaccinated: false } };
  },
  run: (ctx, args = {}) => {
    const hemoglobin = num(args.hemoglobin) ?? num(latestLab(ctx.appData.bloodTests, /hemoglobin|\bhgb\b/i)?.value);
    const sodium = num(args.sodium) ?? num(latestLab(ctx.appData.bloodTests, /sodium|\bna\b/i)?.value);
    const assessment = calculateReadmissionRisk({
      losDays: num(args.losDays) ?? 0,
      admissionType: args.admissionType ?? 'elective',
      comorbidities: Array.isArray(args.comorbidities) ? args.comorbidities : [],
      edVisits6m: num(args.edVisits6m) ?? 0,
      hemoglobin,
      sodium,
      polypharmacyCount: num(args.polypharmacyCount) ?? 0,
      dischargedOnWeekend: Boolean(args.dischargedOnWeekend),
      livesAlone: Boolean(args.livesAlone),
      followupScheduled: args.followupScheduled !== false,
    });
    return result({
      summary: `${assessment.bandLabel}: ${assessment.pctProbability}% estimated 30-day readmission probability on the prototype's LACE/HOSPITAL-style scale. ${assessment.recommendation}`,
      facts: [
        { label: 'Score', value: `${assessment.score} / 20`, tone: assessment.bandTone },
        { label: 'Estimated probability', value: `${assessment.pctProbability}%`, tone: assessment.bandTone },
        { label: 'Band', value: assessment.bandLabel, tone: assessment.bandTone },
        ...assessment.drivers.slice(0, 6).map((d) => ({ label: d.factor, value: `+${d.points} pt`, note: d.detail })),
      ],
      evidence: [
        { label: 'Components', detail: JSON.stringify(assessment.components) },
        ...assessment.protective.map((p) => ({ label: 'Protective factor', detail: p.detail ?? String(p), tone: 'good' })),
      ],
      limitations: [
        'This is a prototype risk score, not a validated individual prediction.',
        'Missing inputs (for example polypharmacy count) were set to zero rather than guessed; that can understate risk.',
        'It must not be used to deny care, discharge a patient, or replace clinical judgement.',
      ],
      explain: [
        `Score components: ${assessment.drivers.map((d) => `${d.factor} +${d.points}`).join('; ')}.`,
        'The probability shown is the band midpoint from the existing calculator, not a calibrated patient-level probability.',
      ],
    });
  },
};

const riskModels = {
  id: 'risk.disease_models',
  agent: 'risk',
  label: 'Multi-disease risk review',
  description: 'Runs every applicable existing disease model for the active profile and reports coverage and drivers.',
  module: { label: 'Risk Intelligence', route: '/risk' },
  mode: 'read',
  registry: [{ artifactId: ARTIFACTS.MULTIDISEASE_RISK, use: 'omni', inputSource: 'appData' }],
  examples: ['Assess all disease risks', 'Compare all available models'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const assessment = riskAssessment(ctx);
    const ranked = (assessment.ranked ?? []).filter((r) => num(r.risk) != null);
    if (!ranked.length) {
      return result({ status: 'insufficient-data', summary: 'No applicable risk model could be evaluated for this profile.' });
    }
    const top = ranked.slice(0, 6);
    const facts = [
      { label: 'Models evaluated', value: assessment.summary.diseasesModelled },
      { label: 'Inputs present', value: `${assessment.summary.inputsPresent}/${assessment.summary.inputsTotal} (${assessment.summary.coveragePct}%)` },
      { label: 'High estimates (>=60%)', value: assessment.summary.countHigh },
      { label: 'Red-flag findings', value: assessment.summary.redFlagCount },
      ...top.map((r) => ({
        label: r.label,
        value: `${r.risk}%`,
        note: `${r.band?.label ?? ''}; ${r.coverage?.pct ?? 0}% of inputs present`,
        tone: r.band?.tone,
      })),
    ];
    const drivers = top.flatMap((r) =>
      (r.drivers ?? []).slice(0, 2).map((d) => ({
        label: `${r.label}: ${d.label}`,
        detail: `${d.valueText ?? ''} ${d.why ?? ''}`.trim(),
        tone: 'warn',
      })),
    );
    return result({
      summary: `Evaluated ${assessment.summary.diseasesModelled} applicable disease model(s). Highest estimate: ${top[0].label} at ${top[0].risk}% (${top[0].band?.label}); ${assessment.summary.coveragePct}% of all model inputs are present.`,
      facts,
      evidence: [
        ...top.map((r) => ({
          label: r.label,
          detail: `${r.horizon?.label ?? ''} ${r.horizon?.note ?? ''} Coverage: ${r.coverage?.pct ?? 0}%.`,
          tone: r.band?.tone,
        })),
        ...drivers,
        ...(top[0].missingInputs ?? []).slice(0, 5).map((m) => ({ label: 'Missing input', detail: `${top[0].label}: ${m.label} (${m.domain ?? 'domain not stated'})`, tone: 'warn' })),
      ],
      limitations: [
        ...(assessment.notes ?? []),
        'Coverage below 70% means the estimate is substantially driven by baseline age/sex rather than measured inputs.',
      ],
      explain: [
        `Ranked by the existing unified risk engine (${assessment.modelVersion}); the same deterministic model used by the Risk Intelligence page.`,
        'Only factors with a recorded value fire; missing factors stay missing and lower the coverage percentage.',
      ],
      data: {
        modelVersion: assessment.modelVersion,
        summary: assessment.summary,
        top: top.map((r) => ({ id: r.id, label: r.label, risk: r.risk, band: r.band, coverage: r.coverage })),
      },
    });
  },
};

const biomarkersReview = {
  id: 'biomarkers.review',
  agent: 'clinical-data',
  label: 'Biomarker review',
  description: 'Reviews the existing biomarker cards and their recorded trends.',
  module: { label: 'Biomarker Map', route: '/biomarker-map' },
  mode: 'read',
  examples: ['Review biomarkers', 'Show my biomarker trends'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const cards = ctx.appData.biomarkers ?? [];
    if (!cards.length) return result({ status: 'insufficient-data', summary: 'No biomarker cards are available.' });
    return result({
      summary: `${cards.length} biomarker card(s) available. Status values are copied from the card; no new interpretation is added.`,
      facts: cards.map((b) => ({ label: b.name, value: `${b.value}${b.unit ? ` ${b.unit}` : ''}`, note: `${b.reference ?? 'range not stated'} · ${b.status ?? 'status not stated'}`, tone: b.status === 'elevated' ? 'warn' : undefined })),
      evidence: cards.map((b) => ({ label: b.name, detail: b.trendNote ?? 'No trend note recorded.' })),
      limitations: ['Biomarker cards are presentation summaries; the underlying laboratory entry is the primary record.', 'Synthetic demo cards are labelled as such on their source pages.'],
      explain: ['Values are read directly from the existing biomarker card objects used by the Biomarker Map page.'],
    });
  },
};

const timeline = {
  id: 'records.timeline',
  agent: 'clinical-data',
  label: 'Longitudinal timeline',
  description: 'Merges records, laboratory results, variants, signals, research runs and dataset versions into one dated timeline.',
  module: { label: 'Timeline & Analytics', route: '/timeline' },
  mode: 'read',
  examples: ["Show the patient's medical timeline", 'Build a longitudinal timeline'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const app = ctx.appData;
    const events = [];
    const push = (date, domain, label, detail) => {
      if (!date) return;
      events.push({ date: String(date), domain, label, detail });
    };
    for (const r of app.medicalRecords ?? []) push(r.uploadedAt, 'Record', r.category ? `Uploaded ${r.category}` : 'Uploaded record', `${r.status ?? 'status not stated'}; ${r.extracted?.length ?? 0} extracted value(s)`);
    for (const b of app.bloodTests ?? []) push(b.date, 'Laboratory', b.name, `${b.value}${b.unit ? ` ${b.unit}` : ''}${b.referenceRange ? ` (range ${b.referenceRange})` : ''}`);
    for (const g of app.geneticRecords ?? []) push(g.createdAt ?? g.date ?? g.collectedAt, 'Genetics', `${g.gene ?? 'Gene'} ${g.variant ?? ''}`, g.zygosity ?? 'zygosity not stated');
    for (const s of app.bioSignals ?? []) push(s.recordedAt ?? s.createdAt ?? s.startTime ?? s.date, 'Bio-signal', s.typeLabel ?? s.type ?? 'Signal', s.dataClass ?? 'class not stated');
    for (const r of app.researchRuns ?? []) push(r.createdAt, 'Research run', r.title, r.algorithm ?? 'algorithm not stated');
    for (const d of app.datasetVersions ?? []) push(d.createdAt, 'Dataset version', `${d.name ?? 'Dataset'} ${d.version ?? ''}`, `${(d.members?.signalIds ?? []).length + (d.members?.labIds ?? []).length + (d.members?.geneticIds ?? []).length} member(s)`);
    events.sort((a, b) => b.date.localeCompare(a.date));
    if (!events.length) return result({ status: 'insufficient-data', summary: 'No dated events are available to build a timeline.' });
    const recent = events.slice(0, 24);
    return result({
      summary: `${events.length} dated event(s) across ${new Set(events.map((e) => e.domain)).size} domain(s). The most recent ${recent.length} are shown.`,
      facts: [...new Set(events.map((e) => e.domain))].map((domain) => ({ label: domain, value: events.filter((e) => e.domain === domain).length })),
      evidence: recent.map((e) => ({ label: e.date.slice(0, 10), detail: `${e.domain}: ${e.label} — ${e.detail}`, tone: e.domain === 'Laboratory' ? 'info' : undefined })),
      limitations: ['Dates are shown as recorded; missing timestamps are not invented.', 'Events are not causal and ordering does not imply a disease trajectory.'],
      explain: ['The timeline is a merge of existing record timestamps, sorted newest first. No date is inferred.'],
    });
  },
};

const dataQuality = {
  id: 'data.quality',
  agent: 'quality',
  label: 'Data quality & conflicts',
  description: 'Checks missing fields, duplicates, same-day conflicting values and bio-signal quality.',
  module: { label: 'Clinical Data Explorer', route: '/clinical-data-explorer' },
  mode: 'read',
  examples: ['Check missing and conflicting data', 'Run data quality review'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const app = ctx.appData;
    const comp = completenessReport({
      medicalRecords: app.medicalRecords,
      bloodTests: app.bloodTests,
      geneticRecords: app.geneticRecords,
      bioSignals: app.bioSignals,
      hubItems: app.hubItems,
    });
    const labs = app.bloodTests ?? [];
    const byNameDate = new Map();
    for (const b of labs) {
      const key = `${b.name}|${b.date}`;
      if (!byNameDate.has(key)) byNameDate.set(key, []);
      byNameDate.get(key).push(b);
    }
    const conflicts = [];
    for (const [key, rows] of byNameDate) {
      const values = [...new Set(rows.map((r) => Number(r.value)).filter((v) => Number.isFinite(v)))];
      if (values.length > 1) conflicts.push({ key, values });
    }
    const duplicates = [];
    const exact = new Map();
    for (const b of labs) {
      const key = `${b.name}|${b.date}|${b.value}|${b.unit}`;
      exact.set(key, (exact.get(key) ?? 0) + 1);
    }
    for (const [key, count] of exact) if (count > 1) duplicates.push({ key, count });
    const lowQuality = (app.bioSignals ?? [])
      .map((s) => ({ signal: s, quality: assessSignalQuality(s) }))
      .filter(({ quality }) => quality?.grade === 'POOR' || quality?.grade === 'INSUFFICIENT DATA');

    const facts = [
      { label: 'Overall field completeness', value: comp.overall.pct == null ? 'not computable' : `${comp.overall.pct}%`, tone: (comp.overall.pct ?? 0) < 70 ? 'warn' : 'good' },
      { label: 'Same-day conflicts', value: conflicts.length, tone: conflicts.length ? 'bad' : 'good' },
      { label: 'Exact duplicate lab rows', value: duplicates.length, tone: duplicates.length ? 'warn' : 'good' },
      { label: 'Low-quality signals', value: lowQuality.length, tone: lowQuality.length ? 'warn' : 'good' },
    ];
    return result({
      status: conflicts.length || comp.overall.pct == null ? 'warn' : 'ok',
      summary: `Field completeness ${comp.overall.pct ?? 'not computable'}%. ${conflicts.length} same-day conflicting value group(s), ${duplicates.length} exact duplicate group(s), ${lowQuality.length} low-quality signal(s).`,
      facts,
      evidence: [
        ...comp.domains.filter((d) => d.required > 0).map((d) => ({
          label: d.label ?? d.key,
          detail: `${d.present}/${d.required} required fields present (${d.pct}%)${d.gaps?.length ? `; top gap: ${d.gaps[0].field} (${d.gaps[0].count})` : ''}`,
          tone: (d.pct ?? 0) < 70 ? 'warn' : 'good',
        })),
        ...conflicts.slice(0, 6).map((c) => ({ label: 'Conflict', detail: `${c.key}: values ${c.values.join(' vs ')} — resolve against the source record.`, tone: 'bad' })),
        ...duplicates.slice(0, 5).map((d) => ({ label: 'Duplicate', detail: `${d.key} appears ${d.count} times.`, tone: 'warn' })),
        ...lowQuality.slice(0, 5).map(({ signal: s, quality }) => ({ label: 'Signal quality', detail: `${s.typeLabel ?? s.type ?? s.id}: ${quality?.grade ?? 'quality grade unavailable'}`, tone: 'warn' })),
      ],
      limitations: [
        'Completeness is field-level presence, not clinical accuracy.',
        'A same-day difference can be legitimate (repeat draw, different assay); OMNI flags it, it does not decide which value is correct.',
        'No value is corrected or deleted by this review.',
      ],
      explain: [
        'Completeness comes from completenessReport(); conflicts compare numeric values sharing analyte name and date; duplicates compare name, date, value and unit.',
        'Signal quality is the existing assessSignalQuality() summary, not a new score.',
      ],
    });
  },
};

const filesAnalyze = {
  id: 'files.analyze',
  agent: 'file-intelligence',
  label: 'Uploaded file analysis',
  description:
    'Answers a question from the stored Universal File Intelligence analyses, with page, line, sheet, row or document-text citations.',
  module: { label: 'Universal File Intelligence', route: '/file-intelligence' },
  mode: 'read',
  registry: [],
  examples: [
    'Summarize the uploaded PDF',
    'What is the mean of the value column in the uploaded CSV?',
    'Compare the selected files',
  ],
  validate: (args = {}) => {
    const fileIds = Array.isArray(args.fileIds)
      ? args.fileIds.filter((value) => typeof value === 'string' && value.trim()).slice(0, 12)
      : [];
    const raw = args.question ?? args.text;
    const question = raw == null ? '' : String(raw).trim().slice(0, 1200);
    return { ok: true, value: { fileIds, question } };
  },
  run: (ctx, args = {}) => {
    const workspace = ctx.appData.researchWorkspace?.files ?? [];
    const requested = Array.isArray(args.fileIds) ? args.fileIds : [];
    const selected = requested.length
      ? workspace.filter((record) => requested.includes(record.id))
      : workspace;
    const missingFileIds = requested.filter(
      (id) => !workspace.some((record) => record.id === id),
    );

    if (!selected.length) {
      return result({
        status: 'insufficient-data',
        summary: workspace.length
          ? 'None of the requested file records exist in this workspace. Re-select the files in Universal File Intelligence.'
          : 'No file analyses are stored. Upload a supported file in Universal File Intelligence, then ask OMNI about it.',
        limitations: [
          'OMNI does not invent file content; the analysis requires a stored extraction record.',
          'Uploaded binaries are not persisted by the file workspace, only their extracted text, tables and metadata.',
        ],
        explain: ['The tool searched the research workspace `files` collection for the requested ids.'],
        data: { fileCount: 0, missingFileIds },
      });
    }

    const answer = answerFileQuestion(selected, args.question || ctx.userText || '');
    return {
      ...answer,
      facts: [
        ...(answer.facts ?? []),
        ...missingFileIds.map((id) => ({ label: 'Missing file record', value: id, tone: 'warn' })),
      ],
      explain: [
        ...(answer.explain ?? []),
        'Only store-compacted text (40k characters), up to 400 page records and 12 tables are searched; a truncated file states that limitation.',
      ],
      data: {
        ...(answer.data ?? {}),
        fileIds: selected.map((record) => record.id),
        missingFileIds,
      },
    };
  },
};

const recordsReview = {
  id: 'records.review',
  agent: 'clinical-data',
  label: 'Uploaded record review',
  description: 'Reviews upload statuses and extraction counts without returning filenames.',
  module: { label: 'Record Management', route: '/medical-records' },
  mode: 'read',
  examples: ['Review uploaded records', 'Which records failed extraction?'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const records = ctx.appData.medicalRecords ?? [];
    if (!records.length) return result({ status: 'insufficient-data', summary: 'No medical records have been uploaded.' });
    const byStatus = {};
    for (const r of records) byStatus[r.status ?? 'unknown'] = (byStatus[r.status ?? 'unknown'] ?? 0) + 1;
    const failed = records.filter((r) => r.status === 'error');
    return result({
      summary: `${records.length} record(s): ${Object.entries(byStatus).map(([k, v]) => `${k} ${v}`).join(', ')}. ${failed.length} failed extraction.`,
      facts: Object.entries(byStatus).map(([k, v]) => ({ label: k, value: v, tone: k === 'error' ? 'bad' : undefined })),
      evidence: records.slice(0, 12).map((r, i) => ({
        label: `Document ${i + 1}`,
        detail: `${r.category ?? 'category not stated'}; ${r.status ?? 'status not stated'}; ${r.extracted?.length ?? 0} extracted value(s); uploaded ${String(r.uploadedAt ?? '').slice(0, 10) || 'date not stated'}`,
        tone: r.status === 'error' ? 'bad' : undefined,
      })),
      limitations: ['Filenames are withheld because they can contain names or record numbers.', 'Extraction counts do not prove that every value in a document was captured.'],
      explain: ['Statuses and counts are read from the existing medicalRecords store; nothing is re-parsed in this tool.'],
    });
  },
};

/* ------------------------------------------------------------------ */
/* Research and evidence tools                                         */
/* ------------------------------------------------------------------ */

const researchSearch = {
  id: 'research.search',
  agent: 'literature',
  label: 'Local research & knowledge search',
  description: 'Searches the bundled medical knowledge base, the Research Data Hub and dataset versions.',
  module: { label: 'Knowledge Search', route: '/knowledge-search' },
  mode: 'read',
  examples: ['Find research about this disease in the hub', 'Search the local knowledge base for migraine'],
  validate: (args = {}) => {
    const q = validateString(args.query ?? args.text, { label: 'Search topic', min: 2, max: 160 });
    return q.ok ? { ok: true, value: { query: q.value } } : { ok: false, reason: q.reason };
  },
  run: (ctx, args = {}) => {
    const query = String(args.query ?? '').trim();
    const matches = searchKnowledgeBase(query, { limit: 4 });
    const hub = (ctx.appData.hubItems ?? []).filter((h) => `${h.name ?? ''} ${h.category ?? ''} ${h.note ?? ''}`.toLowerCase().includes(query.toLowerCase()));
    const versions = (ctx.appData.datasetVersions ?? []).filter((d) => `${d.name ?? ''} ${d.description ?? ''}`.toLowerCase().includes(query.toLowerCase()));
    const sourcePack = searchAuthoritativeSources(query, { limit: 4 });
    const evidence = [
      ...matches.map((m) => ({
        label: `${m.entry.nameEn ?? m.entry.id} (${m.type})`,
        detail: clampText(m.entry.summaryEn ?? 'No summary in the local entry.', 400),
      })),
      ...hub.map((h) => ({ label: 'Hub dataset', detail: `${h.name ?? 'Unnamed'} — ${h.status ?? 'status not stated'} — ${h.category ?? 'category not stated'}` })),
      ...versions.map((v) => ({ label: 'Dataset version', detail: `${v.name ?? 'Dataset'} ${v.version ?? ''} — ${v.description || 'no description'}` })),
    ];
    return result({
      status: matches.length || hub.length || versions.length ? 'ok' : 'insufficient-data',
      summary: matches.length
        ? `${matches.length} local knowledge match(es), ${hub.length} hub item(s), ${versions.length} dataset version(s). The local knowledge base is general first-aid/education content, not a clinical guideline.`
        : `No local knowledge-base entry matched "${query}". ${hub.length} hub item(s) and ${versions.length} dataset version(s) matched.`,
      evidence,
      citations: sourcePack.sources.map((s) => ({
        title: s.title,
        publisher: s.publisher,
        url: s.url,
        date: s.date,
        quality: s.qualityLabel,
        limitation: s.limitation,
        lastVerified: s.lastVerified,
      })),
      limitations: [
        'Local knowledge-base matches are general education text bundled with the prototype, not patient-specific advice.',
        'Dataset names and statuses are catalogue metadata; they do not establish scientific validity.',
      ],
      explain: ['Matching is deterministic keyword scoring over the existing local knowledge base, hub and dataset manifests.'],
    });
  },
};

const literatureSearch = {
  id: 'literature.search',
  agent: 'literature',
  label: 'Biomedical literature search',
  description: 'Searches Europe PMC (PubMed/MEDLINE index) for a non-identifying medical topic and falls back to curated official sources.',
  module: { label: 'Knowledge Search', route: '/knowledge-search' },
  mode: 'read',
  examples: ['Find research about diabetes readmission', 'What does the literature say about liver fibrosis?'],
  validate: (args = {}) => {
    const q = safeLiteratureQuery(args.query ?? args.text);
    return q.ok ? { ok: true, value: { query: q.query } } : { ok: false, reason: q.reason };
  },
  run: async (ctx, args = {}) => {
    const query = String(args.query ?? '').trim();
    const live = await searchEuropePmc(query, { limit: 6, signal: ctx?.signal });
    const fallback = searchAuthoritativeSources(query, { limit: 4 });
    const citations = live.status === 'live' ? live.citations : fallback.sources.map((s) => ({
      title: s.title,
      publisher: s.publisher,
      url: s.url,
      date: s.date,
      quality: s.qualityLabel,
      limitation: s.limitation,
      lastVerified: s.lastVerified,
    }));
    return result({
      status: live.status === 'live' ? 'ok' : 'warn',
      summary: live.status === 'live'
        ? `Europe PMC returned ${live.citations.length} record(s) for "${query}". Citations are evidence leads, not proof of efficacy or applicability.`
        : `Live literature search was unavailable (${live.error ?? 'no results'}). ${citations.length} curated official source link(s) are shown instead; no citation was invented.`,
      facts: [
        { label: 'Search topic', value: query },
        { label: 'Provider', value: live.status === 'live' ? 'Europe PMC (live)' : 'Curated sources (fallback)' },
        { label: 'Records', value: citations.length },
      ],
      citations,
      limitations: [
        'A literature citation is not a validated answer. Study design, sample size, bias and applicability must be appraised.',
        'No patient identifiers are sent: the query is screened and blocked if it contains an identifier.',
        'OMNI does not replace a systematic review, a guideline, or a clinician.',
      ],
      explain: ['The query is screened for identifiable tokens before any external request.', 'Europe PMC indexes PubMed/MEDLINE; if the request fails, the console falls back to official source links rather than inventing citations.'],
    });
  },
};

const validationBenchmark = {
  id: 'validation.benchmark',
  agent: 'validation',
  label: 'Validation benchmark',
  description: 'Runs the existing benchmark only when labelled ground truth exists; otherwise reports why it cannot.',
  module: { label: 'Validation Study', route: '/validation' },
  mode: 'read',
  examples: ['Run validation benchmark', 'Show model performance on labelled data'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const labels = ctx.appData.groundTruthLabels ?? [];
    if (!labels.length) {
      return result({
        status: 'insufficient-data',
        summary: 'No labelled ground-truth rows are attached, so no accuracy, AUROC or calibration can be computed. The benchmark refuses rather than inventing a score.',
        limitations: ['Attach per-sample labels with boolean `truth` and `predicted` fields (optional numeric `score`) to run the benchmark.'],
        explain: ['benchmarkAvailability() and runBenchmark() are the existing validation path; both refuse when labels are absent.'],
      });
    }
    const bench = runBenchmark({ labels, label: 'OMNI validation benchmark' });
    const classification = bench.results?.classification;
    const auc = bench.results?.auc;
    const facts = [];
    if (classification?.status === 'computed') {
      facts.push(
        { label: 'Samples', value: classification.n },
        { label: 'Accuracy', value: pct(classification.metrics.accuracy) },
        { label: 'Balanced accuracy', value: pct(classification.metrics.balancedAccuracy) },
        { label: 'Precision', value: pct(classification.metrics.precision) },
        { label: 'Recall / sensitivity', value: pct(classification.metrics.recall) },
        { label: 'Specificity', value: pct(classification.metrics.specificity) },
        { label: 'F1', value: pct(classification.metrics.f1) },
      );
    }
    if (auc?.status === 'computed') facts.push({ label: 'AUROC (score ranking)', value: auc.metrics.auc?.toFixed(3) });
    return result({
      status: bench.available ? 'ok' : 'insufficient-data',
      summary: bench.available ? `Benchmark computed on ${classification?.n ?? auc?.n ?? 0} labelled row(s). These metrics describe this labelled sample only.` : bench.message,
      facts,
      evidence: classification?.status === 'computed'
        ? [{ label: 'Confusion matrix', detail: `TP ${classification.confusion.tp}, FP ${classification.confusion.fp}, FN ${classification.confusion.fn}, TN ${classification.confusion.tn}` }]
        : [],
      limitations: [...(classification?.limitations ?? []), ...(auc?.limitations ?? [])].slice(0, 5),
      explain: ['Metrics are computed by the existing benchmark.js functions from boolean labels; missing labels are excluded, never imputed.'],
    });
  },
};

const modelCompare = {
  id: 'models.compare',
  agent: 'validation',
  label: 'Model comparison',
  description: 'Compares the recorded UCI readmission models and lists the existing in-app model families.',
  module: { label: 'Model Registry', route: '/models' },
  mode: 'read',
  registry: [{ artifactId: ARTIFACTS.UCI_READMISSION, use: 'omni' }],
  examples: ['Compare all available models', 'Show model performance comparison'],
  validate: () => ({ ok: true }),
  run: () => {
    const entries = Object.entries(uciEvidence?.models ?? {});
    const facts = [];
    for (const [id, m] of entries) {
      const auroc = metricFromModel(m, 'auroc');
      const f1 = metricFromModel(m, 'f1');
      facts.push({
        label: m.label ?? id,
        value: auroc == null ? 'not evaluated' : `AUROC ${auroc.toFixed(3)}`,
        note: f1 == null ? 'F1 not available' : `F1 ${f1.toFixed(3)}; threshold ${m.test?.threshold ?? '0.5'}`,
      });
    }
    const best = bestUciModel();
    return result({
      status: entries.length ? 'ok' : 'insufficient-data',
      summary: best
        ? `${entries.length} model(s) recorded in the UCI readmission experiment. Best held-out AUROC: ${best.model.label ?? best.id} at ${best.auroc.toFixed(3)}. This ranks one dataset, not clinical utility.`
        : 'No UCI model metrics are available yet. The reproducible pipeline has not produced artifacts.',
      facts,
      evidence: [
        { label: 'Task', detail: uciEvidence.task },
        { label: 'Dataset', detail: `${uciEvidence.dataset?.name ?? 'UCI dataset'} — ${uciEvidence.dataset?.rows ?? '?'} rows, ${uciEvidence.dataset?.patients ?? '?'} patients.` },
        { label: 'Caution', detail: 'Different models were evaluated on the same held-out patient split; no external validation is claimed.' },
      ],
      limitations: [
        'Single-dataset results do not establish transportability to another hospital or country.',
        'AUROC alone is insufficient: calibration, prevalence and the clinical cost of false positives/negatives matter.',
      ],
      explain: ['Metrics are read from the generated experiment artifact, not typed manually into the UI.'],
    });
  },
};

const uciReadmission = {
  id: 'uci.evidence',
  agent: 'validation',
  label: 'UCI 30-day readmission evidence',
  description: 'Summarizes the reproducible UCI experiment: provenance, patient-level split, held-out metrics and calibration.',
  module: { label: 'UCI Readmission Evidence', route: '/uci-readmission-evidence' },
  mode: 'read',
  registry: [{ artifactId: ARTIFACTS.UCI_READMISSION, use: 'omni' }],
  examples: ['Show the UCI readmission experiment', 'What is the real AUROC on the held-out test set?'],
  validate: (args = {}) => {
    const fileIds = Array.isArray(args.fileIds)
      ? args.fileIds.filter((value) => typeof value === 'string' && value.trim()).slice(0, 12)
      : [];
    const text = String(args.question ?? args.text ?? '').trim();
    const explicitUci = /\buci\b|diabetes\s*130|130\s*(?:us\s*)?hospitals/iu.test(text);
    if (fileIds.length && !explicitUci) {
      return {
        ok: false,
        reason: 'UCI evidence cannot be used for an uploaded-file request. Ask about the selected files, or explicitly request UCI evidence.',
      };
    }
    if (args.source && args.source !== 'uci' && !explicitUci) {
      return {
        ok: false,
        reason: 'The requested dataset source is not UCI. UCI evidence was not substituted.',
      };
    }
    return { ok: true, value: { fileIds, text, source: 'uci' } };
  },
  run: (ctx, args = {}) => {
    if (args.source && args.source !== 'uci') {
      return toolError('The requested dataset source is not UCI. No UCI evidence was substituted.');
    }
    if (Array.isArray(args.fileIds) && args.fileIds.length) {
      const explicitUci = /\buci\b|diabetes\s*130|130\s*(?:us\s*)?hospitals/iu.test(
        String(args.question ?? args.text ?? ''),
      );
      if (!explicitUci) {
        return toolError('An uploaded-file request must use the file analysis tool, not UCI evidence.');
      }
    }
    if (uciEvidence.status !== 'complete') {
      return result({
        status: 'insufficient-data',
        summary: 'The UCI experiment artifact is not present yet. No metric is shown and no placeholder score is substituted.',
        limitations: [uciEvidence.limitations?.[0] ?? 'Run research/uci_readmission/run_experiment.py to generate the artifact.'],
      });
    }
    const best = bestUciModel({ source: 'uci' });
    const testN = uciEvidence.split?.test?.encounters ?? null;
    const facts = [
      { label: 'Dataset rows', value: uciEvidence.dataset?.rows ?? 'not recorded' },
      { label: 'Unique patients', value: uciEvidence.dataset?.patients ?? 'not recorded' },
      { label: 'Test encounters (held out)', value: testN ?? 'not recorded' },
      { label: 'Positive class (30-day)', value: uciEvidence.split?.test?.positive_rate == null ? 'not recorded' : pct(uciEvidence.split.test.positive_rate) },
    ];
    if (best) {
      const m = best.model.test?.metrics ?? {};
      facts.push(
        { label: 'Best model', value: best.model.label ?? best.id },
        { label: 'AUROC', value: m.auroc?.toFixed(3) ?? 'not available' },
        { label: 'AUPRC', value: m.auprc?.toFixed(3) ?? 'not available' },
        { label: 'Balanced accuracy', value: pct(m.balanced_accuracy) },
        { label: 'F1', value: pct(m.f1) },
        { label: 'Sensitivity', value: pct(m.sensitivity) },
        { label: 'Specificity', value: pct(m.specificity) },
      );
    }
    const calibr = uciEvidence.calibration?.[best?.id] ?? null;
    return result({
      summary: best
        ? `${best.model.label ?? best.id} achieved held-out AUROC ${best.auroc.toFixed(3)} and AUPRC ${(best.model.test?.metrics?.auprc ?? 0).toFixed(3)} on ${testN ?? 'the'} patient-disjoint test encounters. This is 30-day readmission prediction, not diabetes diagnostic accuracy.`
        : 'The experiment artifact is present but contains no scored model.',
      facts,
      evidence: [
        { label: 'Provenance', detail: `${uciEvidence.dataset?.source ?? 'UCI'} · DOI ${uciEvidence.dataset?.doi ?? 'not recorded'} · licence ${uciEvidence.dataset?.license ?? 'not recorded'} · SHA-256 ${uciEvidence.dataset?.sha256 ? `${uciEvidence.dataset.sha256.slice(0, 16)}…` : 'not recorded'}` },
        { label: 'Split', detail: uciEvidence.split?.method ?? 'Patient-level split method not recorded.' },
        ...Object.entries(uciEvidence.models ?? {}).map(([id, m]) => ({
          label: m.label ?? id,
          detail: `Test AUROC ${metricFromModel(m, 'auroc')?.toFixed(3) ?? 'n/a'}; AUPRC ${metricFromModel(m, 'auprc')?.toFixed(3) ?? 'n/a'}; F1 ${metricFromModel(m, 'f1')?.toFixed(3) ?? 'n/a'}`,
        })),
        ...(calibr ? [{ label: 'Calibration', detail: `Brier ${calibr.brier ?? 'n/a'}; expected calibration error ${calibr.ece ?? 'n/a'}.` }] : []),
      ],
      citations: [
        {
          title: uciEvidence.dataset?.citation ?? 'UCI Diabetes 130-US Hospitals dataset',
          publisher: 'UCI Machine Learning Repository',
          url: uciEvidence.dataset?.url ?? 'https://archive.ics.uci.edu/dataset/296/diabetes+130-us+hospitals+for+years+1999-2008',
          date: '2014',
          quality: 'Public research dataset (CC BY 4.0)',
          limitation: 'De-identified historical encounters from 130 US hospitals, 1999-2008. Transportability to current practice is not established.',
        },
      ],
      limitations: uciEvidence.limitations ?? [],
      explain: [
        'Metrics are read from src/data/uciReadmissionEvidence.json, generated by the Python pipeline and never hand-entered.',
        'Splitting is by patient_nbr so one patient cannot appear in both training and test sets.',
      ],
    });
  },
};

const EXPLAIN_TARGETS = [
  { pattern: /uci|readmission dataset|diabetes 130/, target: 'uci.evidence' },
  { pattern: /readmission|readmit|lace/, target: 'risk.readmission' },
  { pattern: /liver|fibrosis|fib-?4|apri|nafld/, target: 'liver.assess' },
  { pattern: /genetic|variant|gene/, target: 'genetics.review' },
  { pattern: /lab|blood|analyte/, target: 'labs.review' },
  { pattern: /quality|missing|conflict/, target: 'data.quality' },
  { pattern: /risk|model/, target: 'risk.disease_models' },
];

function resolveExplainTarget(topicRaw) {
  const topic = String(topicRaw ?? '').toLowerCase();
  const match = EXPLAIN_TARGETS.find((candidate) => candidate.pattern.test(topic));
  return match?.target ?? null;
}

function registryRequirementsForExplain(args = {}) {
  const targetId = resolveExplainTarget(args.topic);
  const tool = targetId ? TOOL_BY_ID.get(targetId) : null;
  if (!tool) return [];
  return typeof tool.registry === 'function'
    ? tool.registry(args) ?? []
    : tool.registry ?? [];
}

const explainResult = {
  id: 'explain.result',
  agent: 'explainability',
  label: 'Explain a result',
  description: 'Explains how a selected existing result was produced, including inputs, gaps and limitations.',
  module: { label: 'Model Explanations', route: '/explanations' },
  mode: 'read',
  registry: registryRequirementsForExplain,
  examples: ['Explain the evidence behind the liver result', 'Why is the readmission risk high?'],
  validate: (args = {}) => {
    const text = String(args.topic ?? args.text ?? '').trim();
    return text ? { ok: true, value: { topic: text } } : { ok: false, reason: 'Name the result to explain (liver, readmission, risk, labs, genetics, data quality or UCI).' };
  },
  run: (ctx, args = {}) => {
    const target = resolveExplainTarget(args.topic);
    if (!target) {
      return needsInput('Choose which result to explain.', [{ id: 'topic', label: 'Result', options: ['liver', 'readmission', 'risk', 'labs', 'genetics', 'data quality', 'UCI readmission'].map((v) => ({ value: v, label: v })) }]);
    }
    const tool = TOOL_BY_ID.get(target);
    if (!tool) return toolError(`The requested explanation target is not registered: ${target}`);
    const base = tool.run(ctx, {});
    if (base?.then) return toolError('This explanation target is asynchronous; open its module directly.');
    return result({
      status: base.status === 'ok' ? 'ok' : base.status,
      summary: `Explanation of "${tool.label}": ${base.summary}`,
      facts: base.facts,
      evidence: [
        ...(base.explain ?? []).map((x) => ({ label: 'How it was produced', detail: x })),
        ...base.evidence,
      ],
      limitations: base.limitations,
      citations: base.citations,
      explain: [`This explanation re-runs the existing ${tool.id} tool against the same in-browser state; it does not create a second model.`],
    });
  },
};

const reportGenerate = {
  id: 'report.generate',
  agent: 'report',
  label: 'Unified research report',
  description: 'Assembles a Markdown report from read-only existing tools: data overview, labs, genetics, risk, quality and UCI evidence.',
  module: { label: 'Research Reports', route: '/research-reports' },
  mode: 'read',
  registry: [
    { artifactId: ARTIFACTS.UCI_READMISSION, use: 'report' },
    { artifactId: ARTIFACTS.MULTIDISEASE_RISK, use: 'report', inputSource: 'appData' },
    { artifactId: ARTIFACTS.GENETIC_REVIEW, use: 'report', inputSource: 'appData' },
  ],
  examples: ['Generate a complete research report', 'Generate a unified report for this profile'],
  validate: () => ({ ok: true }),
  run: (ctx) => {
    const sections = [];
    const overview = patientSummary.run(ctx);
    const labs = labsReview.run(ctx);
    const genes = geneticsReview.run(ctx);
    const risk = riskModels.run(ctx);
    const quality = dataQuality.run(ctx);
    const evidence = uciReadmission.run(ctx);
    const add = (title, toolResult) => {
      sections.push(`## ${title}`, '', toolResult.summary, '');
      if (toolResult.facts?.length) {
        for (const f of toolResult.facts) sections.push(`- **${f.label}:** ${f.value}${f.note ? ` — ${f.note}` : ''}`);
        sections.push('');
      }
      if (toolResult.limitations?.length) {
        sections.push('Limitations:');
        for (const l of toolResult.limitations.slice(0, 4)) sections.push(`- ${l}`);
        sections.push('');
      }
    };
    add('Data overview', overview);
    add('Laboratory review', labs);
    add('Genetic variant review', genes);
    add('Multi-disease risk review', risk);
    add('Data quality', quality);
    add('UCI 30-day readmission evidence', evidence);
    const provenance = uciEvidence.provenance ?? {};
    const bestModel = uciEvidence.models?.hist_gradient_boosting;
    sections.push(
      '## Provenance',
      '',
      `Generated by OMNI AI on ${new Date().toISOString()} from the in-browser application state.`,
      '',
      `- **UCI dataset:** ${uciEvidence.dataset?.name ?? 'UCI Diabetes 130-US Hospitals'} (${uciEvidence.dataset?.file ?? 'diabetic_data.csv'})`,
      `- **Dataset DOI / licence:** ${uciEvidence.dataset?.doi ?? 'not recorded'} · ${uciEvidence.dataset?.license ?? 'not recorded'}`,
      `- **Dataset SHA-256:** ${uciEvidence.dataset?.sha256 ?? 'not recorded'}`,
      `- **Best model:** ${bestModel?.label ?? 'Histogram gradient boosting'} (${bestModel?.family ?? 'gradient-boosted trees'})`,
      `- **Model hyperparameters:** ${JSON.stringify(bestModel?.hyperparameters ?? {})}`,
      `- **Split:** ${uciEvidence.split?.method ?? 'Patient-level 70/15/15'} · seed ${uciEvidence.split?.seed ?? provenance.random_seed ?? 'not recorded'} · patient-disjoint check ${uciEvidence.split?.patient_disjoint_check === true ? 'passed' : 'not recorded'}`,
      `- **Environment:** Python ${provenance.python ?? 'not recorded'} · scikit-learn ${provenance.scikit_learn ?? 'not recorded'} · pandas ${provenance.pandas ?? 'not recorded'} · numpy ${provenance.numpy ?? 'not recorded'}`,
      `- **Evidence artifact generated:** ${uciEvidence.generatedAt ?? 'not recorded'}`,
      `- **Evidence artifact status:** ${uciEvidence.status ?? 'not recorded'}`,
      '',
    );
    sections.push('## Medical safety', '', 'Research observation only. Not a diagnosis, not a prescription, and not a validated clinical report.', '');
    sections.push(
      '## Registry governance',
      '',
      'The execution boundary checked every embedded artifact against the model registry before this report was assembled:',
      '',
      `- \`${ARTIFACTS.UCI_READMISSION}\` — research/report use only; clinical use prohibited.`,
      `- \`${ARTIFACTS.MULTIDISEASE_RISK}\` — research/report use only; clinical use prohibited.`,
      `- \`${ARTIFACTS.GENETIC_REVIEW}\` — research/report use only; clinical use prohibited.`,
      '',
      'A denial would have blocked generation; the registry decision is attached to the structured tool result.',
      '',
    );
    const reportMarkdown = `# CURA MIND Unified Research Report\n\n${sections.join('\n')}`;
    const evidenceSources = [
      createEvidenceSource({
        sourceId: 'uci-readmission-evidence',
        sourceType: 'tracked-research-artifact',
        origin: 'CURA MIND UCI evidence file',
        reference: uciEvidence.dataset?.doi || uciEvidence.dataset?.sha256 || 'uci-evidence',
        title: uciEvidence.dataset?.name || 'UCI readmission evidence',
        publicationDate: uciEvidence.generatedAt,
        accessedAt: new Date().toISOString(),
        limitations: uciEvidence.limitations ?? [],
      }),
      createEvidenceSource({
        sourceId: 'in-browser-app-state',
        sourceType: 'application-state',
        origin: 'CURA MIND OMNI report assembly',
        reference: 'active profile snapshot',
        accessedAt: new Date().toISOString(),
        limitations: ['The application state may contain demo, synthetic, or unverified user-entered data.'],
      }),
    ].filter((item) => item.valid).map((item) => item.source);
    const ledgerClaims = [
      createEvidenceClaim({
        claimId: 'omni-report-data-source',
        claimText: 'The report sections are assembled from the active in-browser application state and existing read-only tools.',
        modelOrSourceOrigin: 'OMNI report.generate',
        supportingEvidenceIds: ['in-browser-app-state'],
        verificationStatus: 'verified',
      }),
      createEvidenceClaim({
        claimId: 'omni-report-uci-benchmark',
        claimText: 'The UCI 30-day readmission evidence section references the tracked benchmark artifact; it is not a clinical conclusion.',
        modelOrSourceOrigin: 'UCI readmission evidence artifact',
        supportingEvidenceIds: ['uci-readmission-evidence'],
        verificationStatus: 'verified',
      }),
    ].filter((item) => item.valid).map((item) => evaluateEvidenceClaim(item.claim, evidenceSources));
    const envelope = createReportEnvelope({
      reportId: `omni-${Date.now().toString(36)}`,
      systemId: 'cura-mind-orchestration',
      reportType: 'omni-unified-research-report',
      timestamp: new Date().toISOString(),
      subjectReference: 'active-profile-redacted',
      dataSourceReferences: evidenceSources.map((source) => source.sourceId),
      findings: [overview.summary, labs.summary, genes.summary, risk.summary, quality.summary, evidence.summary],
      claims: ledgerClaims,
      evidenceReferences: evidenceSources.map((source) => source.sourceId),
      limitations: ['The report is research-oriented and must be reviewed before use.', 'No external upload or publication occurs.'],
      modelId: 'OMNI report.generate',
      modelVersion: '1.0.0',
      validationStatus: 'unvalidated-prototype',
      authorizationContext: 'local-or-server-registry; research/report use',
      provenance: {
        generatedBy: 'OMNI AI',
        uciEvidenceGeneratedAt: uciEvidence.generatedAt ?? null,
      },
      auditTrail: [{ action: 'report.generated', timestamp: new Date().toISOString() }],
      humanReview: { status: 'required_before_use', reviewerId: null, decision: null },
      status: REPORT_STATUS.NEEDS_REVIEW,
    });
    return result({
      summary: 'Unified report generated from six read-only tools. It contains no patient name or record identifier and no invented metric.',
      facts: [
        { label: 'Sections', value: 6 },
        { label: 'UCI evidence status', value: uciEvidence.status },
        { label: 'Generated at', value: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC' },
      ],
      evidence: [{ label: 'Contents', detail: 'Data overview · Laboratory review · Genetic variant review · Multi-disease risk · Data quality · UCI readmission evidence · Dataset & model provenance · Safety' }],
      limitations: ['The report is assembled from existing prototype estimates and must be reviewed by a qualified researcher before use.', 'No external upload or publication occurs; the report stays in this browser until downloaded.'],
      explain: ['Each section is the output of the corresponding existing read-only tool; report generation adds no new calculation.'],
      data: {
        reportMarkdown,
        reportEnvelope: envelope.report,
        evidenceLedger: { sources: evidenceSources, claims: ledgerClaims },
        envelopeStatus: envelope.valid ? 'validated' : 'invalid',
      },
    });
  },
};

/* ------------------------------------------------------------------ */
/* Governance / write tools                                           */
/* ------------------------------------------------------------------ */

const auditReview = {
  id: 'audit.review',
  agent: 'governance',
  label: 'Audit trail review',
  description: 'Summarizes the local research audit trail. Subject-like identifiers are redacted.',
  module: { label: 'Audit Trail', route: '/audit' },
  mode: 'read',
  examples: ['Review the audit trail', 'Show recent model executions'],
  validate: () => ({ ok: true }),
  run: () => {
    let events = [];
    try {
      events = getEvents();
    } catch {
      return result({ status: 'insufficient-data', summary: 'The local audit trail could not be read in this browser session.' });
    }
    const byType = {};
    for (const e of events) byType[e.type] = (byType[e.type] ?? 0) + 1;
    return result({
      summary: `${events.length} audit event(s) in local storage. ${Object.entries(byType).map(([k, v]) => `${k} ${v}`).join(', ') || 'No events.'}`,
      facts: Object.entries(byType).map(([k, v]) => ({ label: k, value: v })),
      evidence: events.slice(0, 12).map((e) => ({ label: String(e.at ?? '').slice(0, 19).replace('T', ' '), detail: `${e.type}: ${redactIdentifiers(e.message ?? '')}` })),
      limitations: ['The audit trail is local to this browser and is not a tamper-proof server log.', 'Seeded demo events are labelled in the source and are not real clinical activity.'],
      explain: ['Events are read from the existing sha_audit_v1 localStorage store through getEvents().'],
    });
  },
};

const capabilities = {
  id: 'system.capabilities',
  agent: 'governance',
  label: 'OMNI capabilities and safety',
  description: 'Lists the registered tools, their modules and whether they are read-only or require confirmation.',
  module: { label: 'OMNI AI', route: '/omni-ai' },
  mode: 'read',
  examples: ['What can you do?', 'Show available tools and permissions'],
  validate: () => ({ ok: true }),
  run: () => {
    const facts = TOOLS.map((t) => ({
      label: t.label,
      value: t.mode === 'write' ? 'write · confirmation required' : 'read-only',
      note: `${t.agent} · ${t.module.route}`,
      tone: t.mode === 'write' ? 'warn' : 'good',
    }));
    return result({
      summary: `${TOOLS.length} tools registered across ${AGENTS.length} specialist agents. Read-only by default; ${TOOLS.filter((t) => t.mode === 'write').length} consequential tool requires explicit confirmation.`,
      facts,
      evidence: [
        { label: 'Execution boundary', detail: 'Tools call existing JavaScript engines and application state. OMNI never executes SQL, shell or arbitrary code.' },
        { label: 'Privacy boundary', detail: 'No patient name or record identifier is returned. Literature queries are screened and blocked if an identifier is detected.' },
        { label: 'Persistence', detail: 'OMNI conversations are held in page memory only; only tool metadata is written to the local audit trail.' },
      ],
      limitations: ['Capabilities run against in-browser state; the FastAPI service is preserved but is not the source of current UI behavior.'],
      explain: ['The registry is a static declaration; no tool is auto-discovered at runtime.'],
    });
  },
};

const freezeDataset = {
  id: 'dataset.freeze',
  agent: 'governance',
  label: 'Freeze a dataset version',
  description: 'Creates a versioned manifest from current record identifiers. This writes to the application store and requires confirmation.',
  module: { label: 'Dataset Builder & Evidence', route: '/dataset-builder' },
  mode: 'write',
  consequential: true,
  examples: ['Freeze the current dataset as a new version'],
  validate: (args = {}) => {
    const name = validateString(args.name ?? 'OMNI dataset freeze', { label: 'Dataset name', min: 3, max: 80 });
    if (!name.ok) return name;
    return { ok: true, value: { name: name.value, description: clampText(args.description ?? 'Created by OMNI AI after explicit confirmation.', 300) } };
  },
  run: (ctx, args = {}) => {
    const app = ctx.appData;
    if (typeof app.freezeDataset !== 'function' || typeof app.addResearchRun !== 'function') {
      return toolError('The existing dataset-freeze services are not available in this session.');
    }
    const version = nextVersion(app.datasetVersions ?? []);
    const manifest = app.freezeDataset({
      name: args.name,
      description: args.description,
      version,
      signalIds: (app.bioSignals ?? []).map((s) => s.id),
      geneticIds: (app.geneticRecords ?? []).map((g) => g.id),
      labIds: (app.bloodTests ?? []).map((b) => b.id),
      hubIds: (app.hubItems ?? []).map((h) => h.id),
    });
    app.addResearchRun({
      title: `OMNI dataset freeze ${manifest.version}`,
      algorithm: 'Dataset Builder manifest-1.0',
      parameters: { datasetId: manifest.id, version: manifest.version, requestedBy: 'OMNI AI' },
      inputIds: [...(manifest.members?.signalIds ?? []), ...(manifest.members?.geneticIds ?? []), ...(manifest.members?.labIds ?? []), ...(manifest.members?.hubIds ?? [])],
      outputs: [{ nodeId: manifest.id, kind: 'manifest' }],
      limitations: manifest.limitations,
    });
    return result({
      summary: `Dataset version ${manifest.version} frozen as ${manifest.id}. The manifest lists record identifiers only; raw samples are not exported.`,
      facts: [
        { label: 'Version', value: manifest.version },
        { label: 'Manifest ID', value: manifest.id },
        { label: 'Laboratory IDs', value: manifest.counts?.labs ?? 0 },
        { label: 'Signal IDs', value: manifest.counts?.signals ?? 0 },
        { label: 'Genetic IDs', value: manifest.counts?.genetic ?? 0 },
        { label: 'Hub IDs', value: manifest.counts?.hub ?? 0 },
      ],
      evidence: [{ label: 'Provenance', detail: 'Created through the existing Dataset Builder manifest service after explicit user confirmation.' }],
      limitations: ['A manifest is not a re-export of raw data; deleting a member later leaves a dangling identifier.', 'This write remains in this browser profile and is not deployed or synchronized.'],
      explain: ['OMNI called the existing freezeDataset() and addResearchRun() functions; it did not write storage directly.'],
    });
  },
};

/* ------------------------------------------------------------------ */
/* Agent + tool registry                                              */
/* ------------------------------------------------------------------ */

export const AGENTS = [
  { id: 'clinical-data', label: 'Clinical Data Agent', description: 'Profile overview, laboratory results, biomarkers, records and timelines.' },
  { id: 'liver', label: 'Liver Agent', description: 'Published fibrosis formulae and concordance review.' },
  { id: 'genetics', label: 'Genetics Agent', description: 'Variant review without pathogenicity inference.' },
  { id: 'infection', label: 'Infection Research Agent', description: 'Rabies/tetanus exposure classification and PEP planning.' },
  { id: 'risk', label: 'Risk Assessment Agent', description: 'Readmission scenarios and multi-disease risk models.' },
  { id: 'literature', label: 'Literature Research Agent', description: 'Local knowledge, hub search and live biomedical citations.' },
  { id: 'quality', label: 'Data Quality Agent', description: 'Missing fields, duplicates, conflicts and signal quality.' },
  { id: 'validation', label: 'Validation Agent', description: 'Benchmarks and the reproducible UCI experiment.' },
  { id: 'explainability', label: 'Explainability Agent', description: 'Explains how an existing result was produced.' },
  { id: 'report', label: 'Report Generation Agent', description: 'Assembles a unified research report from read-only tools.' },
  { id: 'file-intelligence', label: 'File Intelligence Agent', description: 'Answers grounded questions from uploaded document, dataset and metadata analyses.' },
  { id: 'governance', label: 'Governance Agent', description: 'Audit, capability discovery and confirmed dataset freezes.' },
];

export const TOOLS = [
  conversationHistory,
  patientSummary,
  labsReview,
  biomarkersReview,
  liverAssess,
  geneticsReview,
  infectionExposure,
  readmissionRisk,
  riskModels,
  timeline,
  dataQuality,
  filesAnalyze,
  recordsReview,
  researchSearch,
  literatureSearch,
  validationBenchmark,
  modelCompare,
  uciReadmission,
  explainResult,
  reportGenerate,
  auditReview,
  capabilities,
  freezeDataset,
];

export const TOOL_BY_ID = new Map(TOOLS.map((t) => [t.id, t]));
export const AGENT_BY_ID = new Map(AGENTS.map((a) => [a.id, a]));

export function toolsForAgent(agentId) {
  return TOOLS.filter((t) => t.agent === agentId);
}

function registryDecisionSummary(decisions) {
  return decisions.map(({ requirement, decision }) => ({
    artifactId: requirement.artifactId,
    use: requirement.use,
    version: requirement.version ?? null,
    allowed: decision?.allowed === true,
    reason: decision?.reason ?? null,
    disclosureRequired: decision?.disclosureRequired === true,
    source: decision?.source ?? null,
  }));
}

/**
 * Execute one registered tool after validation and registry authorization.
 *
 * The registry gate is inside the execution boundary, not only in the UI. A
 * denied decision returns `ok: false` and never calls the tool's `run`. Tests can
 * inject `options.authorize` to exercise the gate without a server.
 */
export async function executeTool(toolId, ctx, args = {}, options = {}) {
  const tool = TOOL_BY_ID.get(toolId);
  if (!tool) return { ok: false, error: `Unknown tool: ${toolId}` };
  const validation = tool.validate ? tool.validate(args) : { ok: true };
  if (!validation.ok) return { ok: false, error: validation.reason, tool };
  if (validation.needsInput) {
    return {
      ok: true,
      tool,
      result: needsInput('More input is required before this tool can run.', validation.fields ?? []),
      args: {},
    };
  }
  const finalArgs = validation.value ?? args ?? {};

  const requirements =
    typeof tool.registry === 'function'
      ? tool.registry(finalArgs) ?? []
      : tool.registry ?? [];
  const authorize = options.authorize ?? authorizeArtifactUse;
  const decisions = [];

  for (const requirement of requirements) {
    const entry = getRegistryEntry(requirement.artifactId);
    const pinnedRequirement = {
      ...requirement,
      version: requirement.version ?? entry?.version ?? null,
    };
    const decision = await authorize(requirement.artifactId, requirement.use, {
      version: pinnedRequirement.version,
    });
    decisions.push({ requirement: pinnedRequirement, decision });
    if (!decision?.allowed) {
      const summary = registryDecisionSummary(decisions);
      const denied = toolError(
        `Execution blocked by the model registry: ${
          decision?.reason || 'the artifact is not authorized for this use.'
        }`,
      );
      denied.registry = { allowed: false, decisions: summary };
      return {
        ok: false,
        tool,
        error: denied.summary,
        result: denied,
        args: finalArgs,
        registry: denied.registry,
        blocked: true,
      };
    }
  }

  for (const { requirement } of decisions) {
    const entry = getRegistryEntry(requirement.artifactId);
    const schema = entry?.governance?.inputSchema;
    if (!schema) continue;
    const input = requirement.inputSource === 'appData' ? ctx?.appData : finalArgs;
    const validationResult = validateModelInput(schema, input);
    if (!validationResult.valid) {
      const summary = registryDecisionSummary(decisions);
      const blocked = toolError(`Model input validation failed: ${validationResult.errors.join('; ')}`);
      blocked.registry = {
        allowed: true,
        decisions: summary,
        inputValidation: { valid: false, errors: validationResult.errors },
      };
      return {
        ok: false,
        blocked: true,
        tool,
        error: blocked.summary,
        result: blocked,
        args: finalArgs,
        registry: blocked.registry,
      };
    }
  }

  const modelProvenance = decisions.map(({ requirement }) => {
    const entry = getRegistryEntry(requirement.artifactId);
    return {
      artifactId: requirement.artifactId,
      version: requirement.version,
      sourceReference: entry?.governance?.sourceReference ?? null,
      dataset: entry?.dataset?.name ?? null,
      datasetSha256: entry?.dataset?.sha256 ?? null,
    };
  });

  try {
    const output = await tool.run(ctx, finalArgs);
    if (decisions.length && output && typeof output === 'object') {
      output.registry = {
        allowed: true,
        decisions: registryDecisionSummary(decisions),
      };
      output.modelProvenance = modelProvenance;
    }
    return {
      ok: true,
      tool,
      result: output,
      args: finalArgs,
      registry: decisions.length
        ? { allowed: true, decisions: registryDecisionSummary(decisions) }
        : undefined,
      modelProvenance,
    };
  } catch (error) {
    return {
      ok: false,
      tool,
      error: error?.message || 'The tool failed while reading application state.',
      result: toolError(`The tool failed: ${error?.message || 'unknown error'}`),
      registry: decisions.length
        ? { allowed: true, decisions: registryDecisionSummary(decisions) }
        : undefined,
      modelProvenance,
    };
  }
}
