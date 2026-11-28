import { afterEach, describe, expect, it, vi } from 'vitest';
import { executeTool } from './omniTools.js';
import { runOmniTurn } from './omniOrchestrator.js';
import { TOOL_BY_ID } from './omniTools.js';
import { getRegistryEntry } from '../registry.js';
import { describeTable } from '../fileIntelligence.js';

const appData = {
  activeProfile: { id: 'profile-test', age: 50, heightCm: 170, weightKg: 70 },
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
});

describe('OMNI model governance boundary', () => {
  it('pins the registered model version and blocks denied execution', async () => {
    const run = vi.spyOn(TOOL_BY_ID.get('risk.readmission'), 'run');
    const authorize = vi.fn(async () => ({ allowed: false, reason: 'research use denied' }));
    const execution = await executeTool(
      'risk.readmission',
      { appData },
      { losDays: 2, admissionType: 'emergent', edVisits6m: 1, comorbidities: [] },
      { authorize },
    );

    expect(authorize).toHaveBeenCalledWith(
      'cura-lace-hospital-readmission',
      'omni',
      { version: getRegistryEntry('cura-lace-hospital-readmission').version },
    );
    expect(execution).toMatchObject({ ok: false, blocked: true, registry: { allowed: false } });
    expect(run).not.toHaveBeenCalled();
  });

  it('blocks invalid model inputs at the execution boundary after registry authorization', async () => {
    const run = vi.spyOn(TOOL_BY_ID.get('risk.readmission'), 'run');
    const execution = await executeTool(
      'risk.readmission',
      { appData },
      { losDays: -1, admissionType: 'emergent', edVisits6m: 1, comorbidities: [] },
      { authorize: async () => ({ allowed: true }) },
    );

    expect(execution).toMatchObject({ ok: false, blocked: true });
    expect(execution.error).toMatch(/input\.losDays must be at least 0/);
    expect(run).not.toHaveBeenCalled();
  });

  it('attaches registered model/version provenance to successful execution results', async () => {
    const run = vi.spyOn(TOOL_BY_ID.get('risk.readmission'), 'run');
    const execution = await executeTool(
      'risk.readmission',
      { appData },
      { losDays: 2, admissionType: 'emergent', edVisits6m: 1, comorbidities: [] },
      { authorize: async () => ({ allowed: true }) },
    );

    expect(execution.ok).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
    expect(execution.modelProvenance).toEqual([
      expect.objectContaining({
        artifactId: 'cura-lace-hospital-readmission',
        version: getRegistryEntry('cura-lace-hospital-readmission').version,
        sourceReference: 'src/lib/readmissionRisk.js',
      }),
    ]);
  });

  it('adds authorization decisions and execution traces to unified OMNI reports', async () => {
    const turn = await runOmniTurn({ text: 'Generate a unified report', appData });
    const report = turn.results[0]?.data?.reportEnvelope;

    expect(turn.steps[0].status).toBe('ok');
    expect(report?.outputStatus).toBe('needs_human_review');
    expect(report?.provenance.registryDecisions.map((decision) => decision.artifactId)).toEqual(
      expect.arrayContaining([
        'uci-readmission-hist-gradient-boosting',
        'cura-multidisease-risk-heuristic',
        'cura-genetic-record-review',
      ]),
    );
    expect(report?.provenance.registeredModelVersions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ artifactId: 'cura-multidisease-risk-heuristic' }),
      ]),
    );
    expect(report?.auditTrail.some((event) => event.action === 'omni.execution_trace_attached')).toBe(true);
    expect(turn.governance.executionTrace[0]).toMatchObject({ toolId: 'report.generate', status: 'ok' });
    expect(turn.systemIds).toEqual(expect.arrayContaining([
      'unified-medical-intelligence',
      'evidence-claim-verification',
      'model-governance-reliability',
      'cura-mind-orchestration',
    ]));
    expect(turn.steps[0].systemIds).toContain('cura-mind-orchestration');
  });

  it('records cancellation before executing the next registered tool', async () => {
    const controller = new AbortController();
    controller.abort();

    const turn = await runOmniTurn({
      text: 'Show the patient timeline',
      appData,
      signal: controller.signal,
    });

    expect(turn.cancelled).toBe(true);
    expect(turn.steps).toEqual([
      expect.objectContaining({ status: 'cancelled', systemIds: ['unified-medical-intelligence', 'longitudinal-patient-intelligence'] }),
    ]);
    expect(turn.results).toEqual([]);
  });
});

describe('OMNI uploaded-file tool', () => {
  const fileRecord = {
    id: 'file-labs',
    name: 'labs.csv',
    ownerKey: 'local',
    analysis: {
      fileName: 'labs.csv',
      format: 'CSV',
      category: 'tabular',
      status: 'processed',
      extraction: 'table-and-statistics',
      parserVersion: '1.0.0',
      extractedAt: '2026-11-23T10:00:00.000Z',
      text: 'Analyte,Value\nGlucose,90\nCreatinine,64\nSodium,140',
      pages: [],
      tables: [describeTable([
        ['Analyte', 'Value'],
        ['Glucose', '90'],
        ['Creatinine', '64'],
        ['Sodium', '140'],
      ], { name: 'labs.csv' })],
      structure: { delimiter: ',', detectedRows: 4 },
      warnings: [],
      limitations: [],
      image: null,
    },
  };
  const fileAppData = {
    ...appData,
    researchWorkspace: { files: [fileRecord], evidenceSources: [] },
  };

  it('routes an attached-file question to files.analyze and cites the stored source', async () => {
    const turn = await runOmniTurn({
      text: 'What is the mean of the value column?',
      appData: fileAppData,
      fileIds: ['file-labs'],
    });

    expect(turn.intent).toBe('files');
    expect(turn.results[0]).toMatchObject({ toolId: 'files.analyze', status: 'ok' });
    expect(turn.results[0].summary).toMatch(/descriptive statistics/i);
    expect(turn.results[0].facts.some((fact) => /mean 98/.test(fact.value))).toBe(true);
    expect(turn.citations[0].title).toMatch(/labs\.csv/);
    expect(turn.limitations.join(' ')).toMatch(/no generative model/i);
  });

  it('uses every stored analysis when no explicit file is attached', async () => {
    const execution = await executeTool('files.analyze', { appData: fileAppData }, {
      question: 'Are there duplicate rows?',
      fileIds: [],
    });

    expect(execution.ok).toBe(true);
    expect(execution.result.data.fileIds).toEqual(['file-labs']);
    expect(execution.result.facts.some((fact) => /0 duplicate row/i.test(fact.value))).toBe(true);
  });

  it('reports a missing workspace instead of inventing file content', async () => {
    const turn = await runOmniTurn({ text: 'Summarize the uploaded PDF', appData });
    expect(turn.intent).toBe('files');
    expect(turn.results[0].status).toBe('insufficient-data');
    expect(turn.results[0].summary).toMatch(/No file analyses are stored/i);
  });

  it('keeps explicit UCI evidence possible when files are attached', async () => {
    const turn = await runOmniTurn({
      text: 'Show the UCI Diabetes 130 readmission evidence',
      appData: fileAppData,
      fileIds: ['file-labs'],
    });

    expect(turn.intent).toBe('uci-evidence');
    expect(turn.results[0].toolId).toBe('uci.evidence');
  });

  it('does not substitute UCI evidence for an uploaded CSV question', async () => {
    const turn = await runOmniTurn({
      text: 'What is the mean of the uploaded CSV?',
      appData: fileAppData,
      fileIds: ['file-labs'],
    });

    expect(turn.intent).toBe('files');
    expect(turn.results[0].toolId).toBe('files.analyze');
  });

  it('does not route another named dataset or an unspecified dataset to UCI', async () => {
    const named = await runOmniTurn({
      text: 'Analyze the MIMIC-IV dataset',
      appData,
    });
    const unspecified = await runOmniTurn({
      text: 'Analyze this dataset',
      appData,
    });

    expect(named.results.map((result) => result.toolId)).not.toContain('uci.evidence');
    expect(unspecified.results.map((result) => result.toolId)).not.toContain('uci.evidence');
  });

  it('invalidates UCI routing after a topic switch', async () => {
    const turn = await runOmniTurn({
      text: 'Now summarize this uploaded Excel file',
      appData: fileAppData,
      fileIds: ['file-labs'],
      conversation: [
        { id: 'u-uci', role: 'user', text: 'Show the UCI readmission evidence' },
        { id: 'a-uci', role: 'assistant', summary: 'UCI held-out metrics were shown.' },
      ],
    });

    expect(turn.intent).toBe('files');
    expect(turn.results[0].toolId).toBe('files.analyze');
  });

  it('enforces UCI source validation at the tool boundary', async () => {
    const uploaded = await executeTool(
      'uci.evidence',
      { appData: fileAppData, fileIds: ['file-labs'] },
      { text: 'What is the mean of this uploaded CSV?', fileIds: ['file-labs'], source: 'uploaded-files' },
    );
    expect(uploaded.ok).toBe(false);
    expect(uploaded.error).toMatch(/uploaded-file request/i);

    const malformed = await executeTool(
      'uci.evidence',
      { appData: fileAppData },
      { text: 'Show UCI evidence', fileIds: ['missing-id'], source: 'uci' },
    );
    expect(malformed.ok).toBe(true);
  });
});
