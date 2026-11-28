import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OmniAI from './OmniAI.jsx';
import { AppDataProvider, useAppData } from '../context/AppDataContext.jsx';

const mocks = vi.hoisted(() => ({
  runOmniTurn: vi.fn(),
  recordOmniExecution: vi.fn(),
  auth: null,
}));

vi.mock('../lib/omni/omniOrchestrator.js', () => ({
  runOmniTurn: mocks.runOmniTurn,
  omniDirectory: () => ({ agents: [], tools: [] }),
  displayUserText: (text) => text,
}));

vi.mock('../context/AuthContext.jsx', () => ({
  useOptionalAuth: () => mocks.auth,
}));

vi.mock('../lib/workflowClient.js', () => ({
  recordOmniExecution: mocks.recordOmniExecution,
  cancelWorkflow: vi.fn(),
  createWorkflow: vi.fn(),
  createWorkflowTask: vi.fn(),
  getWorkflowContext: vi.fn(),
  getWorkflowHistory: vi.fn(),
  listOmniExecutions: vi.fn(),
  listWorkflows: vi.fn(),
  updateWorkflow: vi.fn(),
  updateWorkflowTask: vi.fn(),
}));

function ResearchWorkspaceCounts() {
  const { researchWorkspace, dataSync } = useAppData();
  return (
    <>
      <output>
        Reports {researchWorkspace.reports.length}; sources {researchWorkspace.evidenceSources.length}; claims {researchWorkspace.evidenceClaims.length}
      </output>
      <output>Data sync {dataSync.status}</output>
    </>
  );
}

function reportTurn() {
  return {
    id: 'omni-report-run-1',
    at: '2026-01-01T00:00:00Z',
    intent: 'generate-report',
    summary: 'Unified research report generated.',
    plan: [{ toolId: 'report.generate', label: 'Unified report', mode: 'read' }],
    systemIds: ['cura-mind-orchestration', 'evidence-claim-verification'],
    steps: [{
      toolId: 'report.generate',
      label: 'Unified report',
      status: 'ok',
      ms: 10,
      systemIds: ['cura-mind-orchestration', 'evidence-claim-verification'],
    }],
    results: [{
      toolId: 'report.generate',
      label: 'Unified report',
      status: 'ok',
      summary: 'Generated from existing tools.',
      facts: [],
      evidence: [],
      limitations: ['Research review required.'],
      citations: [],
      explain: [],
      data: {
        reportMarkdown: '# Research report',
        reportEnvelope: {
          reportId: 'report-1',
          reportType: 'omni-unified-research-report',
          systemId: 'cura-mind-orchestration',
          timestamp: '2026-01-01T00:00:00Z',
          evidenceReferences: ['source-1'],
          claims: [],
          limitations: ['Research review required.'],
          outputStatus: 'needs_human_review',
          validationStatus: 'unvalidated-prototype',
          humanReview: { status: 'required_before_use' },
        },
        evidenceLedger: {
          sources: [{ sourceId: 'source-1', title: 'Source', sourceType: 'research' }],
          claims: [{
            claimId: 'claim-1',
            claimText: 'A source-backed research claim.',
            supportingEvidenceIds: ['source-1'],
            verificationStatus: 'verified',
          }],
        },
      },
    }],
    reportMarkdown: '# Research report',
    governance: { registry: [], executionTrace: [] },
    blocked: false,
  };
}

describe('OMNI research workspace integration', () => {
  it('persists report envelopes and their evidence ledger using the shared workspace store', async () => {
    mocks.auth = null;
    mocks.recordOmniExecution.mockReset();
    const values = new Map();
    const store = {
      mode: 'local',
      loadSnapshot: () => {
        const saved = values.get('snapshot');
        return saved ? JSON.parse(saved) : null;
      },
      saveSnapshot: (snapshot) => {
        values.set('snapshot', JSON.stringify(snapshot));
        return true;
      },
    };
    mocks.runOmniTurn.mockResolvedValue(reportTurn());

    render(
      <AppDataProvider store={store} authStatus="disabled">
        <MemoryRouter>
          <OmniAI />
          <ResearchWorkspaceCounts />
        </MemoryRouter>
      </AppDataProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Generate a complete research report' }));
    expect(await screen.findByText('Report Envelope · report-1')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('Reports 1; sources 1; claims 1')).toBeInTheDocument();
      const saved = JSON.parse(values.get('snapshot')).researchWorkspace;
      expect(saved.reports[0]).toMatchObject({
        id: 'report-1',
        reportType: 'omni-unified-research-report',
        markdown: '# Research report',
      });
      expect(saved.evidenceSources[0]).toMatchObject({ id: 'source-1', linkedReportId: 'report-1' });
      expect(saved.evidenceClaims[0]).toMatchObject({ id: 'claim-1', linkedReportId: 'report-1' });
    });
  });

  it('records a privacy-minimized OMNI trace after its report and evidence sync to the server', async () => {
    mocks.auth = {
      authEnabled: true,
      isAuthenticated: true,
      status: 'authenticated',
      role: 'researcher',
      user: { user_id: 'researcher-1' },
    };
    mocks.runOmniTurn.mockResolvedValue({
      ...reportTurn(),
      governance: {
        registry: [{
          toolId: 'report.generate',
          artifactId: 'uci-readmission-hist-gradient-boosting',
          use: 'report',
          version: '1.0.0',
          allowed: true,
        }],
        executionTrace: [],
      },
    });
    mocks.recordOmniExecution.mockResolvedValue({ run_id: 'omni-report-run-1' });
    const store = {
      mode: 'server',
      loadRemoteSnapshot: vi.fn().mockResolvedValue({
        data: null,
        etag: '"0"',
        revision: 0,
      }),
      saveRemoteSnapshot: vi.fn().mockImplementation(async (_snapshot, etag) => {
        const revision = Number(String(etag).replaceAll('"', '')) + 1;
        return { etag: `"${revision}"`, revision, updatedAt: '2026-01-01T00:00:00Z' };
      }),
    };

    render(
      <AppDataProvider store={store} authStatus="authenticated">
        <MemoryRouter>
          <OmniAI />
          <ResearchWorkspaceCounts />
        </MemoryRouter>
      </AppDataProvider>,
    );
    await screen.findByText('Data sync synced');
    fireEvent.click(screen.getByRole('button', { name: 'Generate a complete research report' }));

    await waitFor(() => expect(mocks.recordOmniExecution).toHaveBeenCalledTimes(1));
    const [trace] = mocks.recordOmniExecution.mock.calls[0];
    expect(trace).toMatchObject({
      run_id: 'omni-report-run-1',
      report_id: 'report-1',
      status: 'completed',
      evidence_refs: [
        { kind: 'evidence_source', id: 'source-1' },
        { kind: 'evidence_claim', id: 'claim-1' },
      ],
      authorization_decisions: [{
        artifact_id: 'uci-readmission-hist-gradient-boosting',
        use: 'report',
        version: '1.0.0',
        allowed: true,
      }],
    });
    expect(trace).not.toHaveProperty('prompt');
    expect(trace).not.toHaveProperty('patient_values');
    expect(await screen.findByText(/Privacy-minimized execution trace saved/)).toBeInTheDocument();
  });
});
