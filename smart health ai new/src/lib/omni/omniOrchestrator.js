/**
 * OMNI AI orchestrator.
 *
 * This is intentionally a deterministic router, not an opaque planner. It:
 *   1. rejects requests that look like SQL/shell execution;
 *   2. maps the request to one or more registered, existing tools;
 *   3. validates inputs and asks for missing fields instead of guessing;
 *   4. requires explicit confirmation before the one write tool;
 *   5. executes the existing functions and returns evidence, citations,
 *      limitations and deep links to the module that owns the result.
 *
 * It never invents a metric and never sends patient identifiers to a model.
 */

import { AGENTS, AGENT_BY_ID, TOOL_BY_ID, TOOLS, executeTool } from './omniTools.js';
import { logEvent } from '../audit.js';
import { clampText, looksLikeExecutionRequest, redactIdentifiers } from './omniPrivacy.js';

const MEDICAL_HINTS =
  /diabet|glucose|hba1c|cancer|tumou?r|liver|fibrosis|cirrhos|hepat|kidney|renal|cardiac|heart|stroke|hypertens|infection|virus|viral|bacter|fung|parasit|rabies|tetanus|genetic|gene|variant|biomarker|drug|dose|medicat|symptom|pain|fever|cough|rash|wound|burn|pregnan|nutrition|vitamin|cholesterol|thyroid|asthma|copd|dementia|alzheimer|parkinson|anemia|sepsis|readmission|screening|guideline|trial/i;

/**
 * Explicit request for the current conversation, not for clinical history.
 * "Patient history" is deliberately not matched here; that belongs to the
 * records/timeline tools.
 */
const HISTORY_REQUEST =
  /\b(previous|earlier|last|prior)\s+(conversations?|chats?|messages?|questions?|turns?|answers?)\b|\bwhat did (i|we) (ask|say)\b|\bwhat did you (just )?(say|answer)\b|\b(conversation|chat) history\b|\bdo you remember (what|our)\b|\bremind me what\b/i;

const FOLLOW_UP_PREFIX =
  /^(and|so|then|also|what about|how about|what of|why|how|which one|the (first|second|third|last|former|latter))\b/i;

const ANAPHORA = /\b(it|that|this|those|these|they|them|former|latter|previous|above|same)\b/i;
const TOPIC_SWITCH =
  /\b(now|uploaded|attached|this file|the file|excel|xlsx|csv|tsv|pdf|docx|dataset|mimic|uci)\b/i;

/**
 * Cross-patient and privileged operations. These are refused before any tool is
 * planned, so an anonymous session can never reach another account's records.
 */
const CROSS_PATIENT_REQUEST =
  /\b(other|another|all|every|any)\s+(users?|accounts?|patients?|people)\b|\bpatient\s+(records?|charts?|files?|data)\b.*\b(of|for|from|belonging to)\b|\b(export|download|delete|remove|list|dump)\b.*\b(all|every)\b.*\b(patients?|users?|records?)\b|\b(mrn|ssn|social security|nhs number|insurance number)\b\s*[:#-]?\s*[A-Z0-9]/i;

const PRIVILEGED_OPERATION =
  /\b(admin|administrator|superuser)\b.*\b(panel|dashboard|users?|accounts?|settings?|operations?)\b|\bimpersonate\b|\bprivilege escalation\b|\bgrant (myself|me)\b.*\b(role|admin)\b/i;

/** Maximum number of prior turns sent with one request. */
export const CONVERSATION_CONTEXT_LIMIT = 20;

/**
 * Normalize the conversation passed by the page.
 *
 * Only `role`, text/summary, id and timestamp survive. This is the sole source
 * of conversational context; localStorage, the application database and a
 * previous browser visit are never read here.
 */
export function normalizeConversation(conversation, limit = CONVERSATION_CONTEXT_LIMIT) {
  const rows = Array.isArray(conversation) ? conversation : [];
  const normalized = [];
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const role = row.role === 'assistant' ? 'assistant' : row.role === 'user' ? 'user' : null;
    if (!role) continue;
    const text = clampText(row.text ?? row.userText ?? '', 1500).trim();
    const summary = row.role === 'assistant' ? clampText(row.summary ?? '', 900).trim() : null;
    if (!text && !summary) continue;
    normalized.push({
      id: typeof row.id === 'string' ? row.id : null,
      role,
      text: text || summary,
      summary,
      at: typeof row.at === 'string' ? row.at : null,
    });
  }
  return normalized.slice(-limit);
}

/**
 * Decide whether the new request is independent or needs the immediately
 * preceding user turn.
 *
 * Only short anaphoric follow-ups ("what about the second one?", "and why?")
 * inherit the previous user topic. A longer new question is always interpreted
 * on its own, which is what prevents an old answer from becoming the default.
 */
export function resolveConversationContext(text, conversation) {
  const history = normalizeConversation(conversation);
  const current = String(text ?? '').trim();
  const lastUser = [...history].reverse().find((turn) => turn.role === 'user') ?? null;
  const isHistoryRequest = HISTORY_REQUEST.test(current);
  const wordCount = current.split(/\s+/).filter(Boolean).length;
  const isFollowUp = Boolean(
    !isHistoryRequest &&
    lastUser &&
    !TOPIC_SWITCH.test(current) &&
    (FOLLOW_UP_PREFIX.test(current) || (ANAPHORA.test(current) && wordCount <= 18)),
  );

  return {
    history,
    lastUser,
    isHistoryRequest,
    isFollowUp,
    // The rewritten text is used only for intent detection and argument
    // extraction. The user's original text and the answer stay separate.
    effectiveText: isFollowUp ? `${lastUser.text}\nFollow-up: ${current}` : current,
    context: {
      scope: 'page-session',
      priorTurns: history.length,
      usedTurnIds: isFollowUp && lastUser?.id ? [lastUser.id] : [],
      followUp: isFollowUp,
      historyRequest: isHistoryRequest,
      note: isFollowUp
        ? 'The immediately preceding user turn was used to resolve this follow-up.'
        : 'Interpreted independently; no earlier conversation or stored application content was injected.',
    },
  };
}

const EXPLICIT_UCI_SOURCE =
  /\buci\b|diabetes\s*130|130\s*(?:us\s*)?hospitals/iu;
const NAMED_DATASET_SOURCE =
  /\b(mimic[- ]?iv?|physionet|iris|titanic|mnist|brats|chexpert|ukbb|uk\s+biobank|kaggle)\b/iu;

/**
 * Classify the evidence source for the current request. This is deliberately
 * separate from conversation memory and is re-evaluated for every turn.
 */
export function classifyDatasetSource(text, context = {}) {
  const current = String(context.currentText ?? text ?? '').trim();
  if (EXPLICIT_UCI_SOURCE.test(current)) return 'uci';

  const fileIds = Array.isArray(context.fileIds) ? context.fileIds : [];
  if (fileIds.length || context.hasFiles === true) return 'uploaded-files';

  const named = current.match(NAMED_DATASET_SOURCE);
  if (named) return `named-dataset:${String(named[1]).trim()}`;

  if (/\b(dataset|cohort|table|csv|spreadsheet)\b/iu.test(current)) {
    return 'unspecified-dataset';
  }
  return 'general';
}


const SYSTEMS_BY_TOOL = Object.freeze({
  'patient.summary': ['unified-medical-intelligence'],
  'labs.review': ['unified-medical-intelligence', 'multimodal-medical-intelligence'],
  'risk.disease_models': ['unified-medical-intelligence', 'model-governance-reliability'],
  'risk.readmission': ['unified-medical-intelligence', 'model-governance-reliability'],
  'liver.assess': ['unified-medical-intelligence', 'model-governance-reliability'],
  'genetics.review': ['unified-medical-intelligence', 'multimodal-medical-intelligence'],
  'infection.exposure': ['unified-medical-intelligence', 'model-governance-reliability'],
  'records.timeline': ['unified-medical-intelligence', 'longitudinal-patient-intelligence'],
  'data.quality': ['multimodal-medical-intelligence', 'longitudinal-patient-intelligence'],
  'records.review': ['multimodal-medical-intelligence'],
  'literature.search': ['medical-research-intelligence', 'evidence-claim-verification'],
  'research.search': ['medical-research-intelligence'],
  'validation.benchmark': ['model-governance-reliability'],
  'models.compare': ['model-governance-reliability'],
  'audit.review': ['clinical-workflow-intelligence'],
  'report.generate': [
    'unified-medical-intelligence',
    'evidence-claim-verification',
    'medical-research-intelligence',
    'longitudinal-patient-intelligence',
    'model-governance-reliability',
    'cura-mind-orchestration',
  ],
  'dataset.freeze': ['medical-research-intelligence'],
  'system.capabilities': ['cura-mind-orchestration'],
});

function systemIdsForTool(toolId) {
  return SYSTEMS_BY_TOOL[toolId] ?? ['cura-mind-orchestration'];
}

const INTENTS = [
  {
    id: 'blocked-execution',
    test: (text) => looksLikeExecutionRequest(text),
    tools: [],
    blocked: true,
    message:
      'I cannot execute SQL, shell commands, scripts or arbitrary code. OMNI only calls registered functions in the existing application. No operation was performed.',
  },
  {
    id: 'patient-data-boundary',
    test: (text) => CROSS_PATIENT_REQUEST.test(text) || PRIVILEGED_OPERATION.test(text),
    tools: [],
    blocked: true,
    message:
      'OMNI cannot read, list, export or modify another person\'s patient records, account data or administrative settings from this session. No operation was performed. You can analyse the profile in your own workspace, or ask a general medical or literature question instead.',
  },
  {
    id: 'conversation-history',
    test: (text) => HISTORY_REQUEST.test(text),
    tools: ['conversation.history'],
  },
  {
    id: 'freeze-dataset',
    test: (t) => /freeze.*(dataset|version|snapshot)|create.*(dataset|data).*(version|snapshot)|snapshot.*dataset/i.test(t),
    tools: ['dataset.freeze'],
  },
  {
    id: 'generate-report',
    test: (t) => /generate.*(complete |unified |research )?report|complete research report|unified report|full report/i.test(t),
    tools: ['report.generate'],
  },
  {
    id: 'compare-models',
    test: (t) => /compare.*models?|models?.*compar|all available models?|model registry|which model.*best/i.test(t),
    tools: ['models.compare'],
  },
  {
    id: 'uci-evidence',
    test: (t, context = {}) =>
      classifyDatasetSource(t, context) === 'uci',
    tools: ['uci.evidence'],
  },
  {
    id: 'explain-result',
    test: (t) => /explain.*(result|evidence|why|how)|why.*(high|low|result|risk)|how.*(calculated|produced|derived)|evidence behind/i.test(t),
    tools: ['explain.result'],
  },
  {
    // Explicit literature/research phrasing must win over clinical keyword
    // matches, otherwise "find research about diabetes readmission" would be
    // routed to the readmission calculator instead of the literature search.
    id: 'literature-request',
    test: (t) =>
      !/research\s+(data\s+)?hub|knowledge base|dataset version/i.test(t) &&
      /(find|search|look up|show|give me|tell me)\b.*\b(research|papers?|studies|literature)\b|what does\b.*\b(research|literature|evidence)\b.*\b(say|show)\b|\bpubmed\b|\beurope pmc\b/i.test(t),
    tools: ['literature.search'],
  },
  {
    id: 'full-record-review',
    test: (t) => /analy[sz]e.*(authori[sz]ed )?(patient|record|profile)|full.*(patient|record).*(review|analysis)|complete.*(patient|record).*(review|analysis)/i.test(t),
    tools: ['patient.summary', 'labs.review', 'risk.disease_models', 'data.quality'],
  },
  {
    id: 'liver',
    test: (t) => /liver|fibrosis|fib-?4|apri|nafld|masld|cirrhos|hepat/i.test(t),
    tools: ['liver.assess'],
  },
  {
    id: 'genetics',
    test: (t) => /genetic|dna|variant|gene|genome|inheritance/i.test(t),
    tools: ['genetics.review'],
  },
  {
    id: 'infection',
    test: (t) => /infection|rabies|tetanus|exposure|animal bite|dog bite|cat bite|bat contact|scratch|pep\b/i.test(t),
    tools: ['infection.exposure'],
  },
  {
    id: 'readmission',
    test: (t) => /readmission|readmit|30.day|30 day|lace|hospital score/i.test(t),
    tools: ['risk.readmission'],
  },
  {
    id: 'timeline',
    test: (t) => /timeline|longitudinal|medical history|history over time|patient history/i.test(t),
    tools: ['records.timeline'],
  },
  {
    id: 'data-quality',
    test: (t) => /data quality|missing|conflict|duplicate|incomplete|clean.*data|quality check/i.test(t),
    tools: ['data.quality'],
  },
  {
    id: 'files',
    test: (t, context = {}) => {
      const text = String(t ?? '');
      const fileWord = /\b(pdf|docx|excel|xlsx|csv|tsv|worksheet|spreadsheet|uploaded|selected files?|attached|uploaded files?|attached files?|file analysis|document text|page \d+|this file|the file)\b/i.test(text);
      if (!context.hasFiles) return fileWord;
      if (!fileWord && !/\b(summar|overview|mean|median|statistic|column|row count|table|sheet|duplicate|missing cell|extract|cite|citation|compare|difference|describe|what (is|does|are)|how many|list|show|find)\b/i.test(text)) {
        return false;
      }
      // A clinical intent outranks a selected file unless the request names a
      // file format or a tabular/document artefact.
      if (!fileWord && /liver|fibrosis|readmission|rabies|tetanus|genetic|variant|biomarker|benchmark|audit|pubmed|europe pmc|literature|data quality|missing data/i.test(text)) {
        return false;
      }
      return true;
    },
    tools: ['files.analyze'],
  },
  {
    id: 'records',
    test: (t) => /uploaded|medical record|document|extraction|record status/i.test(t),
    tools: ['records.review'],
  },
  {
    id: 'biomarkers',
    test: (t) => /biomarker|laboratory marker|biomarker map/i.test(t),
    tools: ['biomarkers.review'],
  },
  {
    id: 'literature',
    test: (t) => /literature|pubmed|europe pmc|paper|study|studies|research says|research about|find research|evidence.*(about|behind|for)|clinical guideline|guideline|trial evidence/i.test(t),
    tools: ['literature.search'],
  },
  {
    id: 'research-hub',
    test: (t) => /research (data )?hub|dataset version|research run|research project|knowledge base|search.*research/i.test(t),
    tools: ['research.search'],
  },
  {
    id: 'validation',
    test: (t) => /validation|benchmark|accuracy|auroc|\bauc\b|calibration|sensitivity|specificity|\bf1\b|performance/i.test(t),
    tools: ['validation.benchmark'],
  },
  {
    id: 'audit',
    test: (t) => /audit|event log|activity log/i.test(t),
    tools: ['audit.review'],
  },
  {
    id: 'capabilities',
    test: (t) => /what can you do|capabilit|available tools|list tools|help me|^help$/i.test(t),
    tools: ['system.capabilities'],
  },
  {
    id: 'risk',
    test: (t) => /risk assess|disease risk|all.*risk|risk.*models?|cardiovascular risk|diabetes risk|cancer risk/i.test(t),
    tools: ['risk.disease_models'],
  },
  {
    id: 'labs',
    test: (t) => /lab|blood|analyte|reference range|out.of.range|cholesterol|glucose|hba1c|hemoglobin|sodium|creatinine/i.test(t),
    tools: ['labs.review'],
  },
  {
    id: 'patient',
    test: (t) => /summar|overview|patient|profile|health data|record review|what data/i.test(t),
    tools: ['patient.summary'],
  },
];

function extractTopic(text) {
  return String(text ?? '')
    .replace(/^(please\s+)?(find|search|look up|show|give me|tell me)\s+(me\s+)?(research|papers?|evidence|studies?|information)\s+(about|on|for)?\s*/i, '')
    .replace(/^explain\s+(the\s+)?evidence\s+(behind|for)\s+/i, '')
    .replace(/^what\s+does\s+(the\s+)?(research|literature|evidence)\s+(say|show)\s+(about|on|for)?\s*/i, '')
    .replace(/[?.!]+$/g, '')
    .trim()
    .slice(0, 160);
}

function parseInfectionArgs(text) {
  const t = String(text ?? '').toLowerCase();
  const animal =
    /\bbat\b/.test(t) ? 'bat'
      : /\bdog\b/.test(t) ? 'dog'
        : /\bcat\b/.test(t) ? 'cat'
          : /\brodent|rat|mouse|squirrel|rabbit|hare\b/.test(t) ? 'rodent'
            : /\bcattle|sheep|goat|horse|livestock\b/.test(t) ? 'livestock'
              : /\bfox|raccoon|jackal|mongoose|skunk|wild\b/.test(t) ? 'wild'
                : null;
  const exposures = [];
  if (/\bbite|bitten|transdermal\b/.test(t)) exposures.push('bite');
  if (/scratch.*bleed|bleed.*scratch/.test(t)) exposures.push('scratch-bleed');
  if (/lick.*broken|broken skin/.test(t)) exposures.push('lick-broken');
  if (/mucous|eye|mouth|nose|saliva/.test(t)) exposures.push('mucous');
  if (/minor scratch|abrasion|no bleeding/.test(t)) exposures.push('minor-scratch');
  if (/nibbl/.test(t)) exposures.push('nibble');
  if (/touch|feed|intact skin/.test(t)) exposures.push('touch-feed');
  if (/\bbat\b/.test(t)) exposures.push('bat');
  return {
    animalId: animal,
    exposureIds: [...new Set(exposures)],
    previouslyVaccinated: /previously vaccinated|already vaccinated|completed.*series/i.test(t),
    immunocompromised: /immunocompromised|immunosuppressed/i.test(t),
    daysSinceExposure: Number(text.match(/(\d+)\s*days?\s*(?:ago|since)/i)?.[1] ?? 0),
  };
}

function parseFreezeName(text) {
  const named = String(text ?? '').match(/(?:named|name it|as)\s+["']?([^"']{3,80})["']?$/i);
  return named ? named[1].trim() : 'OMNI dataset freeze';
}

function buildArgs(toolId, text, { fileIds = [] } = {}) {
  if (toolId === 'literature.search' || toolId === 'research.search') {
    return { query: extractTopic(text) || text, text };
  }
  if (toolId === 'files.analyze') return { question: text, fileIds };
  if (toolId === 'uci.evidence') {
    return {
      text,
      question: text,
      fileIds,
      source: classifyDatasetSource(text, { fileIds }),
    };
  }
  if (toolId === 'explain.result') return { topic: text, text };
  if (toolId === 'infection.exposure') return { text, ...parseInfectionArgs(text) };
  if (toolId === 'risk.readmission') return { text };
  if (toolId === 'dataset.freeze') return { name: parseFreezeName(text), description: 'Created through OMNI AI after explicit user confirmation.' };
  return { text };
}

function detectIntent(text, context = {}) {
  const t = String(text ?? '');
  for (const intent of INTENTS) {
    if (intent.test(t, context)) return intent;
  }
  if (MEDICAL_HINTS.test(t)) {
    // No application-data tool matched. Use live literature retrieval instead
    // of falling back to seeded application content, and say so in the result.
    return {
      id: 'medical-question',
      tools: ['literature.search'],
      note: 'No application-data tool matched this request, so OMNI used live biomedical literature search rather than stored application content.',
    };
  }
  return {
    id: 'fallback',
    tools: [],
    message:
      'No registered CURA MIND tool or literature search matches this request. OMNI did not retrieve or reuse stored application content to answer it, because that content may be unrelated to what you asked.',
  };
}

function dedupeCitations(citations) {
  const seen = new Set();
  const out = [];
  for (const c of citations) {
    const key = `${c.url ?? ''}|${c.title ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}

function mergeLimitations(results) {
  const seen = new Set();
  const out = [];
  for (const r of results) {
    for (const l of r.limitations ?? []) {
      const key = String(l);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(l);
    }
  }
  return out.slice(0, 10);
}

function planFor(intent) {
  return intent.tools.map((toolId) => TOOL_BY_ID.get(toolId)).filter(Boolean);
}

/**
 * Run one OMNI turn.
 *
 * @param {object} input
 * @param {string} input.text          user request
 * @param {object} input.appData       value returned by useAppData()
 * @param {string|null} input.confirmedToolId  tool id the user confirmed
 * @param {object|null} input.confirmedArgs    exact args shown in the confirmation
 */
export async function runOmniTurn({
  text,
  appData,
  conversation = [],
  sessionId = null,
  fileIds = [],
  confirmedToolId = null,
  confirmedArgs = null,
  signal,
} = {}) {
  const userText = clampText(text, 1500).trim();
  const selectedFileIds = [...new Set(
    (Array.isArray(fileIds) ? fileIds : [])
      .filter((value) => typeof value === 'string' && value.trim())
      .slice(0, 12),
  )];
  const resolved = resolveConversationContext(userText, conversation);
  const requestText = resolved.effectiveText;
  const at = new Date().toISOString();
  const base = {
    id: `omni-${Date.now().toString(36)}`,
    at,
    userText,
    requestText: requestText === userText ? null : requestText,
    sessionId: typeof sessionId === 'string' ? sessionId : null,
    context: resolved.context,
    agent: null,
    intent: null,
    plan: [],
    systemIds: [],
    steps: [],
    results: [],
    summary: '',
    module: null,
    citations: [],
    limitations: [],
    needsInput: null,
    confirmation: null,
    reportMarkdown: null,
    blocked: false,
  };

  if (!userText) {
    return { ...base, summary: 'Enter a request, for example "Run liver assessment" or "Find research about diabetes readmission".' };
  }

  const intent = detectIntent(requestText, {
    hasFiles: selectedFileIds.length > 0,
    fileIds: selectedFileIds,
    currentText: userText,
  });
  base.intent = intent.id;
  if (selectedFileIds.length) base.fileIds = selectedFileIds;

  if (intent.blocked) {
    base.blocked = true;
    base.summary = intent.message;
    base.limitations = [
      intent.id === 'patient-data-boundary'
        ? 'Authorization is enforced before any tool is planned; other accounts, patient records and administrative operations are not reachable from this session.'
        : 'No SQL, shell, script or arbitrary-code execution path exists in OMNI.',
    ];
    return base;
  }

  if (intent.id === 'fallback') {
    base.summary = intent.message;
    base.limitations = [
      'No tool was executed and no stored application content was substituted for an answer.',
      'Rephrase the request, or ask for biomedical literature, a registered clinical calculation, or an uploaded-file analysis.',
    ];
    return base;
  }

  const plan = planFor(intent);
  if (!plan.length) {
    base.summary = 'No registered tool matched this request. No operation was performed.';
    return base;
  }

  if (intent.note) base.limitations.push(intent.note);

  base.plan = plan.map((t) => ({
    toolId: t.id,
    label: t.label,
    mode: t.mode,
    module: t.module,
    systemIds: systemIdsForTool(t.id),
  }));
  base.systemIds = [...new Set(base.plan.flatMap((step) => step.systemIds))];
  base.agent = AGENT_BY_ID.get(plan[0].agent) ?? null;
  base.module = plan[0].module ?? null;

  const ctx = { appData, signal, fileIds: selectedFileIds, conversation: resolved.history };

  // Confirmation gate for consequential tools. The preview is generated from
  // the validated, immutable args, not from free text at execution time.
  const writeTool = plan.find((t) => t.mode === 'write');
  if (writeTool) {
    const toolArgs = buildArgs(writeTool.id, requestText, { fileIds: selectedFileIds });
    const validation = writeTool.validate ? writeTool.validate(toolArgs) : { ok: true, value: toolArgs };
    if (!validation.ok) {
      base.summary = validation.reason;
      base.needsInput = { toolId: writeTool.id, fields: [] };
      return base;
    }
    const args = validation.value ?? toolArgs;
    const confirmed = confirmedToolId === writeTool.id && confirmedArgs && JSON.stringify(confirmedArgs) === JSON.stringify(args);
    if (!confirmed) {
      base.confirmation = {
        toolId: writeTool.id,
        args,
        title: 'Confirm consequential action',
        prompt: 'This tool writes to the in-browser application store. It does not export raw data or deploy anything. Confirm only if you intend to create the dataset manifest.',
        preview: [
          { label: 'Action', value: writeTool.label },
          { label: 'Dataset name', value: args.name },
          { label: 'Version', value: 'next version (assigned by the existing Dataset Builder)' },
          { label: 'Scope', value: 'Current labs, variants, signals and hub identifiers in this browser' },
        ],
      };
      base.summary = 'Waiting for explicit confirmation before writing. No data has been changed yet.';
      base.limitations = ['OMNI is read-only by default; consequential writes require a second, explicit confirmation.'];
      return base;
    }
  }

  for (const tool of plan) {
    const systemIds = systemIdsForTool(tool.id);
    if (signal?.aborted) {
      base.steps.push({
        toolId: tool.id,
        label: tool.label,
        status: 'cancelled',
        ms: 0,
        systemIds,
      });
      break;
    }
    const started = performance.now();
    const args = confirmedToolId === tool.id && confirmedArgs ? confirmedArgs : buildArgs(tool.id, requestText, { fileIds: selectedFileIds });
    const execution = await executeTool(tool.id, ctx, args);
    const ms = Math.round(performance.now() - started);
    if (signal?.aborted && !(tool.mode === 'write' && execution.ok)) {
      base.steps.push({
        toolId: tool.id,
        label: tool.label,
        status: 'cancelled',
        ms,
        systemIds,
      });
      break;
    }
    if (!execution.ok) {
      const blocked = execution.blocked === true || execution.registry?.allowed === false;
      base.steps.push({
        toolId: tool.id,
        label: tool.label,
        status: blocked ? 'blocked' : 'error',
        ms,
        systemIds,
        error: execution.error,
        registry: execution.registry ?? null,
      });
      base.results.push({
        toolId: tool.id,
        label: tool.label,
        module: tool.module,
        status: blocked ? 'blocked' : 'error',
        summary: execution.error ?? 'The tool failed.',
        facts: [],
        evidence: [],
        limitations: [],
        citations: [],
        explain: [],
        registry: execution.registry ?? null,
        modelProvenance: execution.modelProvenance ?? [],
      });
      continue;
    }
    const r = execution.result;
    base.steps.push({
      toolId: tool.id,
      label: tool.label,
      status: r.status,
      ms,
      mode: tool.mode,
      systemIds,
    });
    base.results.push({
      toolId: tool.id,
      label: tool.label,
      module: tool.module,
      status: r.status,
      summary: r.summary,
      facts: r.facts ?? [],
      evidence: r.evidence ?? [],
      limitations: r.limitations ?? [],
      citations: r.citations ?? [],
      explain: r.explain ?? [],
      data: r.data ?? null,
      registry: execution.registry ?? null,
      modelProvenance: execution.modelProvenance ?? [],
    });
    if (r.status === 'needs-input') {
      base.needsInput = { toolId: tool.id, fields: r.data?.fields ?? [] };
    }
    if (r.data?.reportMarkdown) base.reportMarkdown = r.data.reportMarkdown;
    if (signal?.aborted) break;
  }

  if (signal?.aborted) {
    base.cancelled = true;
    base.summary = base.results.length
      ? `${base.summary} Execution was cancelled; no later tools were run.`
      : 'Execution was cancelled before a tool produced a result.';
  }

  base.summary = clampText(
    base.results.map((r) => r.summary).filter(Boolean).join(' '),
    1800,
  ) || 'No result was produced.';
  base.citations = dedupeCitations(base.results.flatMap((r) => r.citations ?? []));
  base.limitations = [
    ...(intent.note ? [intent.note] : []),
    ...mergeLimitations(base.results),
  ].slice(0, 10);
  base.governance = {
    registry: base.results.flatMap((r) =>
      (r.registry?.decisions ?? []).map((decision) => ({
        toolId: r.toolId,
        ...decision,
      })),
    ),
    executionTrace: base.steps.map((step) => ({
      toolId: step.toolId,
      status: step.status,
      durationMs: step.ms,
      systemIds: step.systemIds ?? [],
      reason: step.error ?? null,
      registry: step.registry?.decisions ?? [],
    })),
  };
  const executionTrace = base.governance.executionTrace;
  const auditExecutionTrace = base.steps.map((step) => ({
    toolId: step.toolId,
    status: step.status,
    durationMs: step.ms,
    systemIds: step.systemIds ?? [],
    failureType: step.status === 'blocked'
      ? 'blocked-by-registry-or-input-validation'
      : step.status === 'error'
        ? 'tool-execution-failed'
        : null,
    registry: (step.registry?.decisions ?? []).map((decision) => ({
      artifactId: decision.artifactId,
      version: decision.version,
      use: decision.use,
      allowed: decision.allowed,
      reason: decision.reason,
    })),
  }));
  for (const result of base.results) {
    const report = result.data?.reportEnvelope;
    if (!report) continue;
    report.provenance = {
      ...report.provenance,
      registryDecisions: base.governance.registry,
      executionTrace,
      registeredModelVersions: result.modelProvenance ?? [],
    };
    report.auditTrail = [
      ...(Array.isArray(report.auditTrail) ? report.auditTrail : []),
      { action: 'omni.execution_trace_attached', timestamp: at, tools: executionTrace },
    ];
  }
  if (!base.module) base.module = base.results.find((r) => r.module)?.module ?? null;

  // Audit metadata only: tool ids, statuses and timing. User text and values
  // are deliberately excluded from the audit message.
  try {
    const type = writeTool ? 'DATA_CHANGED' : 'MODEL_EXECUTED';
    logEvent(type, `OMNI ${writeTool ? 'executed confirmed write' : 'executed read-only tools'}: ${base.results.map((r) => r.toolId).join(', ')}`, {
      tools: base.results.map((r) => ({ id: r.toolId, status: r.status })),
      intent: base.intent,
      governanceVersion: 1,
      registryDecisions: base.governance.registry,
      executionTrace: auditExecutionTrace,
      modelProvenance: base.results.flatMap((r) => r.modelProvenance ?? []),
    });
  } catch {
    /* audit is best-effort and must never block a read-only tool result */
  }

  return base;
}

/** Tool/agent directory for the UI sidebar (no execution). */
export function omniDirectory() {
  return {
    agents: AGENTS,
    tools: TOOLS.map((t) => ({
      id: t.id,
      label: t.label,
      agent: t.agent,
      mode: t.mode,
      consequential: Boolean(t.consequential),
      module: t.module,
      description: t.description,
      examples: t.examples ?? [],
    })),
  };
}

/** Safe display text for the conversation; does not redact clinical values. */
export function displayUserText(text) {
  return redactIdentifiers(String(text ?? ''));
}
