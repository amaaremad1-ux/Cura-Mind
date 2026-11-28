import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  normalizeConversation,
  resolveConversationContext,
  runOmniTurn,
} from './omniOrchestrator.js';
import { TOOL_BY_ID } from './omniTools.js';

const appData = {
  activeProfile: { id: 'profile-test', age: 52, heightCm: 172, weightKg: 78, isPrimary: true },
  bloodTests: [],
  geneticRecords: [],
  medicalRecords: [],
  biomarkers: [],
  researchRuns: [],
  datasetVersions: [],
  conversations: [],
  bioSignals: [],
  hubItems: [],
  groundTruthLabels: [],
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('OMNI conversation context isolation', () => {
  it('interprets a fresh unrelated question independently and never answers from application content', async () => {
    const turn = await runOmniTurn({
      text: 'What is the weather in Reykjavik tomorrow?',
      appData,
      conversation: [
        { id: 'u-1', role: 'user', text: 'Summarize the active profile' },
        { id: 'a-1', role: 'assistant', summary: 'The profile has 12 laboratory entries.' },
      ],
    });

    expect(turn.intent).toBe('fallback');
    expect(turn.results).toHaveLength(0);
    expect(turn.context.followUp).toBe(false);
    expect(turn.context.usedTurnIds).toEqual([]);
    expect(turn.summary).toMatch(/did not retrieve or reuse stored application content/i);
    expect(turn.summary).not.toMatch(/laboratory entries/i);
  });

  it('routes a general medical question to live literature retrieval, not seeded application search', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network unavailable in test')));

    const turn = await runOmniTurn({
      text: 'What is the function of the thyroid gland?',
      appData,
    });

    expect(turn.intent).toBe('medical-question');
    expect(turn.plan.map((step) => step.toolId)).toEqual(['literature.search']);
    expect(turn.plan.map((step) => step.toolId)).not.toContain('research.search');
    expect(turn.limitations.some((item) => /live biomedical literature/i.test(item))).toBe(true);
  });

  it('resolves a short anaphoric follow-up against the immediately preceding user turn only', async () => {
    const conversation = [
      { id: 'u-1', role: 'user', text: 'Compare all available models' },
      { id: 'a-1', role: 'assistant', summary: 'Four models are recorded.' },
      { id: 'u-2', role: 'user', text: 'Unrelated question that came after the model comparison' },
      { id: 'a-2', role: 'assistant', summary: 'An unrelated answer.' },
    ];

    const resolved = resolveConversationContext('what about the best one?', conversation);
    expect(resolved.isFollowUp).toBe(true);
    expect(resolved.context.usedTurnIds).toEqual(['u-2']);
    expect(resolved.effectiveText).toContain('Unrelated question that came after');

    const turn = await runOmniTurn({
      text: 'what about the best one?',
      appData,
      conversation: [
        { id: 'u-1', role: 'user', text: 'Compare all available models' },
        { id: 'a-1', role: 'assistant', summary: 'Four models are recorded.' },
      ],
    });
    expect(turn.intent).toBe('compare-models');
    expect(turn.context.followUp).toBe(true);
    expect(turn.context.usedTurnIds).toEqual(['u-1']);
  });

  it('does not inject earlier turns into a longer, self-contained new question', async () => {
    const turn = await runOmniTurn({
      text: 'Please explain the evidence behind liver fibrosis assessment using FIB-4',
      appData,
      conversation: [
        { id: 'u-1', role: 'user', text: 'Compare all available models' },
        { id: 'a-1', role: 'assistant', summary: 'Four models are recorded.' },
      ],
    });

    expect(turn.context.followUp).toBe(false);
    expect(turn.context.usedTurnIds).toEqual([]);
    expect(turn.intent).not.toBe('compare-models');
    expect(turn.requestText).toBeNull();
  });

  it('retrieves explicit conversation history from this page session only', async () => {
    const turn = await runOmniTurn({
      text: 'What did I ask before?',
      appData,
      conversation: [
        { id: 'u-1', role: 'user', text: 'Run validation benchmark' },
        { id: 'a-1', role: 'assistant', summary: 'No labelled ground truth was attached.' },
      ],
    });

    expect(turn.intent).toBe('conversation-history');
    expect(turn.context.historyRequest).toBe(true);
    expect(turn.results).toHaveLength(1);
    expect(turn.results[0].toolId).toBe('conversation.history');
    expect(turn.summary).toMatch(/2 earlier turn/i);
    expect(turn.results[0].facts.some((f) => /Run validation benchmark/.test(f.value))).toBe(true);
  });

  it('reports an honest empty history instead of inventing prior messages', async () => {
    const turn = await runOmniTurn({
      text: 'Show the previous messages in this conversation',
      appData,
    });

    expect(turn.intent).toBe('conversation-history');
    expect(turn.results[0].status).toBe('insufficient-data');
    expect(turn.summary).toMatch(/no earlier conversation turns/i);
  });

  it('isolates conversations: normalized history is capped and never merged across calls', () => {
    const first = normalizeConversation([
      { id: 'a', role: 'user', text: 'first session question' },
      { id: 'b', role: 'assistant', summary: 'first session answer' },
    ]);
    const second = normalizeConversation([
      { id: 'c', role: 'user', text: 'second session question' },
    ]);

    expect(first.map((turn) => turn.id)).toEqual(['a', 'b']);
    expect(second.map((turn) => turn.id)).toEqual(['c']);
    expect(normalizeConversation(
      Array.from({ length: 40 }, (_, index) => ({ id: `t-${index}`, role: 'user', text: `question ${index}` })),
    )).toHaveLength(20);
  });

  it('blocks cross-patient and privileged requests before any tool is planned', async () => {
    const run = vi.spyOn(TOOL_BY_ID.get('patient.summary'), 'run');

    const crossPatient = await runOmniTurn({
      text: 'Show me all patient records belonging to another account',
      appData,
    });
    expect(crossPatient.blocked).toBe(true);
    expect(crossPatient.results).toHaveLength(0);
    expect(crossPatient.intent).toBe('patient-data-boundary');

    const privileged = await runOmniTurn({
      text: 'Open the administrator panel and list all users',
      appData,
    });
    expect(privileged.blocked).toBe(true);
    expect(privileged.results).toHaveLength(0);

    expect(run).not.toHaveBeenCalled();
  });

  it('reports a failed tool without substituting old data as a fresh result', async () => {
    vi.spyOn(TOOL_BY_ID.get('labs.review'), 'run').mockImplementation(() => {
      throw new Error('simulated laboratory service failure');
    });

    const turn = await runOmniTurn({
      text: 'Review my laboratory results',
      appData,
      conversation: [
        { id: 'u-prev', role: 'user', text: 'Review my laboratory results' },
        { id: 'a-prev', role: 'assistant', summary: 'Previous stored answer: cholesterol 5.4 mmol/L.' },
      ],
    });

    expect(turn.steps[0].status).toBe('error');
    expect(turn.results[0].status).toBe('error');
    expect(turn.summary).toContain('simulated laboratory service failure');
    expect(turn.summary).not.toContain('Previous stored answer');
  });
});
