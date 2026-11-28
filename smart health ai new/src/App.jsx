import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { AppDataProvider } from './context/AppDataContext.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import GlobalMedicalCanvas from './components/GlobalMedicalCanvas.jsx';
import LiveVitalsTicker from './components/LiveVitalsTicker.jsx';
import Sidebar from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import PrototypeNotice from './components/PrototypeNotice.jsx';
import DataSyncBanner from './components/DataSyncBanner.jsx';
import LoginPage from './pages/LoginPage.jsx';
import { routeAccess } from './lib/routePolicy.js';
import UnifiedDashboard from './pages/UnifiedDashboard.jsx';
import CelineDashboard from './components/celine/CelineDashboard.jsx';
import PatientDashboard from './pages/PatientDashboard.jsx';
import ResearchDashboard from './pages/ResearchDashboard.jsx';
import HealthProfile from './pages/HealthProfile.jsx';
import DeviceInterface from './pages/DeviceInterface.jsx';
import LongitudinalAnalysis from './pages/LongitudinalAnalysis.jsx';
import RiskIntelligence from './pages/RiskIntelligence.jsx';
import BiomarkerMap from './pages/BiomarkerMap.jsx';
import Counterfactual from './pages/Counterfactual.jsx';
import WhatIfLab from './pages/WhatIfLab.jsx';
import Experiments from './pages/Experiments.jsx';
import ModelRegistry from './pages/ModelRegistry.jsx';
import ValidationStudy from './pages/ValidationStudy.jsx';
import FairnessResearch from './pages/FairnessResearch.jsx';
import FederatedResearch from './pages/FederatedResearch.jsx';
import DiseaseModules from './pages/DiseaseModules.jsx';
import PrivacyData from './pages/PrivacyData.jsx';
import AuditTrail from './pages/AuditTrail.jsx';
import Settings from './pages/Settings.jsx';
import ResearchCases from './pages/ResearchCases.jsx';
import ResearchCaseDetail from './pages/ResearchCaseDetail.jsx';
import ResearchCompare from './pages/ResearchCompare.jsx';
import ResearchAnalytics from './pages/ResearchAnalytics.jsx';
import ResearchMethodology from './pages/ResearchMethodology.jsx';
import MedicalRecords from './pages/MedicalRecords.jsx';
import BloodLabData from './pages/BloodLabData.jsx';
import GeneticProfile from './pages/GeneticProfile.jsx';
import AIAssistant from './pages/AIAssistant.jsx';
import ResearchDataHub from './pages/ResearchDataHub.jsx';
import BioSignalLibrary from './pages/BioSignalLibrary.jsx';
import SignalIntelligence from './pages/SignalIntelligence.jsx';
import SignalEventReplay from './pages/SignalEventReplay.jsx';
import CrossDomainAnalysis from './pages/CrossDomainAnalysis.jsx';
import GeneticExplorer from './pages/GeneticExplorer.jsx';
import DatasetEvidence from './pages/DatasetEvidence.jsx';
import ResearchReportsPage from './pages/ResearchReportsPage.jsx';
import FamilyGenome from './pages/FamilyGenome.jsx';
import LabResearch from './pages/LabResearch.jsx';
import ResearchLab from './pages/ResearchLab.jsx';
import PatientsRiskBoard from './pages/PatientsRiskBoard.jsx';
import ReadmissionForecast from './pages/ReadmissionForecast.jsx';
import PatientTimeline from './pages/PatientTimeline.jsx';
import SmartPharmacy from './pages/SmartPharmacy.jsx';
import ClinicalNotesSOAP from './pages/ClinicalNotesSOAP.jsx';
import ClinicalReportPDF from './pages/ClinicalReportPDF.jsx';
import CelineOSShell from './components/celine/CelineOSShell.jsx';
import CommandCenterPage from './pages/celineos/CommandCenterPage.jsx';
import ModulesPage from './pages/celineos/ModulesPage.jsx';
import OmniPage from './pages/celineos/OmniPage.jsx';
import GenomePage from './pages/celineos/GenomePage.jsx';
import LabsPage from './pages/celineos/LabsPage.jsx';
import SimulatePage from './pages/celineos/SimulatePage.jsx';

/* ---------------------------------------------------------------------------
   Advanced clinical-AI pages (restored from the Smart Health AI feature set).
   These live alongside the original console instead of replacing it.
   --------------------------------------------------------------------------- */
import XAIExplainability from './pages/XAIExplainability.jsx';
import CausalInferenceEngine from './pages/CausalInferenceEngine.jsx';
import AdversarialOODGuard from './pages/AdversarialOODGuard.jsx';
import ZeroKnowledgeGenomics from './pages/ZeroKnowledgeGenomics.jsx';
import PatientDigitalTwin from './pages/PatientDigitalTwin.jsx';
import AmbientVoiceSOAP from './pages/AmbientVoiceSOAP.jsx';
import MultiAgentSwarmControl from './pages/MultiAgentSwarmControl.jsx';
import GenerativeTherapeutics from './pages/GenerativeTherapeutics.jsx';
import SyntheticCohortEngine from './pages/SyntheticCohortEngine.jsx';
import ClinicalPdfExportEngine from './pages/ClinicalPdfExportEngine.jsx';
import SurgicalRiskPlanner from './pages/SurgicalRiskPlanner.jsx';
import TeleICUAlertHub from './pages/TeleICUAlertHub.jsx';
import NeuroDegenerativeTracker from './pages/NeuroDegenerativeTracker.jsx';
import PediatricDosageSafety from './pages/PediatricDosageSafety.jsx';
import MicrobiomeAnalytics from './pages/MicrobiomeAnalytics.jsx';
import CardioGenomicCrossMap from './pages/CardioGenomicCrossMap.jsx';
import OncoImmunologyMatch from './pages/OncoImmunologyMatch.jsx';
import MetabolicSyndromeSim from './pages/MetabolicSyndromeSim.jsx';
import EnvironmentalHealthImpact from './pages/EnvironmentalHealthImpact.jsx';
import ClinicalTrialMatcher from './pages/ClinicalTrialMatcher.jsx';
import LiverAssessmentPage from './pages/LiverAssessmentPage.jsx';
import GeneticsPage from './pages/GeneticsPage.jsx';
import InfectionRiskPage from './pages/InfectionRiskPage.jsx';
import ResearchExplorerPage from './pages/ResearchExplorerPage.jsx';
import ExplanationsPage from './pages/ExplanationsPage.jsx';
import ValidationReportsPage from './pages/ValidationReportsPage.jsx';
import RiskAssessmentsPage from './pages/RiskAssessmentsPage.jsx';
import ConsentRecordsPage from './pages/ConsentRecordsPage.jsx';
import ResearchProjectsPage from './pages/ResearchProjectsPage.jsx';
import MedicalRecordManagementPage from './pages/MedicalRecordManagementPage.jsx';
import ClinicalDataExplorer from './pages/ClinicalDataExplorer.jsx';
import GlobalMedicalPlatformsBenchmark from './pages/GlobalMedicalPlatformsBenchmark.jsx';
import FileIntelligenceWorkspace from './pages/FileIntelligenceWorkspace.jsx';
import ValidationCenter from './pages/ValidationCenter.jsx';
import ResearchIntelligenceWorkspace from './pages/ResearchIntelligenceWorkspace.jsx';
import OmniAI from './pages/OmniAI.jsx';
import UciReadmissionEvidence from './pages/UciReadmissionEvidence.jsx';
import SpecialtiesPage from './pages/specialties/SpecialtiesPage.jsx';
import CardiologyModule from './pages/specialties/CardiologyModule.jsx';
import OncologyModule from './pages/specialties/OncologyModule.jsx';
import HepatologyModule from './pages/specialties/HepatologyModule.jsx';
import EndocrinologyModule from './pages/specialties/EndocrinologyModule.jsx';
import GeriatricsModule from './pages/specialties/GeriatricsModule.jsx';
import InfectiousDiseaseModule from './pages/specialties/InfectiousDiseaseModule.jsx';
import NephrologyModule from './pages/specialties/NephrologyModule.jsx';
import NeurologyModule from './pages/specialties/NeurologyModule.jsx';
import PsychiatryModule from './pages/specialties/PsychiatryModule.jsx';
import RheumatologyModule from './pages/specialties/RheumatologyModule.jsx';

/**
 * The global "synthetic data" notice is accurate for every synthetic page,
 * but contradicts the labeling on the Real Research Cases section (which shows
 * real de-identified research data). Gate it by route so it never renders
 * on the real-data pages - those carry their own badges and warnings.
 */
function PrototypeNoticeGate() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/research-')) return null;
  if (pathname === '/uci-readmission-evidence') return null;
  return <PrototypeNotice />;
}

function AuthLoading() {
  return (
    <main className="auth-screen">
      <section className="auth-card auth-card-loading" aria-live="polite">
        <span className="auth-mark" aria-hidden="true">CM</span>
        <p className="auth-eyebrow">CURA MIND</p>
        <h1 className="auth-title">Restoring your session</h1>
        <p className="auth-copy">Checking the HttpOnly session cookie and loading your workspace.</p>
      </section>
    </main>
  );
}

function RouteAccessDenied({ access }) {
  return (
    <section className="panel" style={{ maxWidth: 720, margin: '40px auto' }}>
      <h1 className="page-title">Access restricted</h1>
      <p className="page-subtitle">{access.reason}</p>
      <p className="fact-note">
        This is a client-side route policy. Server endpoints enforce roles
        independently; a forbidden API call is rejected even if this screen is
        bypassed.
      </p>
      <a className="auth-submit" href="/" style={{ display: 'inline-block', textAlign: 'center' }}>
        Return to the dashboard
      </a>
    </section>
  );
}

function AppShell() {
  const auth = useAuth();
  const { pathname } = useLocation();
  const access = routeAccess(auth.role, pathname, { authEnabled: auth.authEnabled });

  return (
    <>
      {/* One living background for every module. It is fixed behind the
          whole shell, so the particle mesh, glass glyphs, mosaic and ECG
          line never restart while the user navigates. It is purely
          decorative, so if it ever fails to draw the boundary renders
          nothing instead of an error box behind the whole interface. */}
      <ErrorBoundary label="The living background" variant="silent">
        <GlobalMedicalCanvas />
      </ErrorBoundary>

      <div className="app-shell">
        <ErrorBoundary label="The navigation sidebar">
          <Sidebar />
        </ErrorBoundary>

        <div className="app-main">
          <ErrorBoundary label="The live vitals ticker" variant="silent">
            <LiveVitalsTicker />
          </ErrorBoundary>
          <ErrorBoundary label="The top bar">
            <Topbar />
          </ErrorBoundary>

          <main className="dashboard">
            <DataSyncBanner />
            <PrototypeNoticeGate />

            {access.allowed ? (
              <ErrorBoundary label="This page">
                <Routes>
                  <Route path="/" element={<ResearchDashboard />} />
                  <Route path="/celine" element={<CelineDashboard />} />
                  <Route path="/celine-os" element={<CelineOSShell />}>
                    <Route index element={<CommandCenterPage />} />
                    <Route path="modules" element={<ModulesPage />} />
                    <Route path="omni" element={<OmniPage />} />
                    <Route path="genome" element={<GenomePage />} />
                    <Route path="labs" element={<LabsPage />} />
                    <Route path="simulate" element={<SimulatePage />} />
                  </Route>
                  <Route path="/unified-dashboard" element={<UnifiedDashboard />} />
                  <Route path="/patient" element={<PatientDashboard />} />
                  <Route path="/profile" element={<HealthProfile />} />
                  <Route path="/device" element={<DeviceInterface />} />
                  <Route path="/records" element={<MedicalRecords />} />
                  <Route path="/blood-lab" element={<BloodLabData />} />
                  <Route path="/lab-research" element={<LabResearch />} />
                  <Route path="/genetic" element={<GeneticProfile />} />
                  <Route path="/genetic-explorer" element={<GeneticExplorer />} />
                  <Route path="/assistant" element={<AIAssistant />} />
                  <Route path="/omni-ai" element={<OmniAI />} />
                  <Route path="/uci-readmission-evidence" element={<UciReadmissionEvidence />} />
                  <Route path="/longitudinal" element={<LongitudinalAnalysis />} />
                  <Route path="/risk" element={<RiskIntelligence />} />
                  <Route path="/biomarker-map" element={<BiomarkerMap />} />
                  <Route path="/counterfactual" element={<Counterfactual />} />
                  <Route path="/whatif" element={<WhatIfLab />} />
                  <Route path="/lab" element={<Experiments />} />
                  <Route path="/models" element={<ModelRegistry />} />
                  <Route path="/validation" element={<ValidationStudy />} />
                  <Route path="/fairness" element={<FairnessResearch />} />
                  <Route path="/federated" element={<FederatedResearch />} />
                  <Route path="/modules" element={<DiseaseModules />} />
                  <Route path="/privacy" element={<PrivacyData />} />
                  <Route path="/audit" element={<AuditTrail />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/research-hub" element={<ResearchDataHub />} />
                  <Route path="/signals" element={<BioSignalLibrary />} />
                  <Route path="/signal-intelligence" element={<SignalIntelligence />} />
                  <Route path="/signal-replay" element={<SignalEventReplay />} />
                  <Route path="/cross-domain" element={<CrossDomainAnalysis />} />
                  <Route path="/dataset-builder" element={<DatasetEvidence />} />
                  <Route path="/research-reports" element={<ResearchReportsPage />} />
                  <Route path="/research-lab" element={<ResearchLab />} />
                  <Route path="/family-genome" element={<FamilyGenome />} />
                  <Route path="/research-cases" element={<ResearchCases />} />
                  <Route path="/research-cases/:id" element={<ResearchCaseDetail />} />
                  <Route path="/research-compare" element={<ResearchCompare />} />
                  <Route path="/research-analytics" element={<ResearchAnalytics />} />
                  <Route path="/research-methodology" element={<ResearchMethodology />} />
                  <Route path="/clinical-report" element={<ClinicalReportPDF />} />
                  <Route path="/patients" element={<PatientsRiskBoard />} />
                  <Route path="/readmission" element={<ReadmissionForecast />} />
                  <Route path="/timeline" element={<PatientTimeline />} />
                  <Route path="/pharmacy" element={<SmartPharmacy />} />
                  <Route path="/notes" element={<ClinicalNotesSOAP />} />

                  {/* Advanced clinical AI: explainability, causality, privacy,
                      generative simulation and specialist workflows. */}
                  <Route path="/xai-explainer" element={<XAIExplainability />} />
                  <Route path="/causal-analysis" element={<CausalInferenceEngine />} />
                  <Route path="/ood-guard" element={<AdversarialOODGuard />} />
                  <Route path="/zkp-genomics" element={<ZeroKnowledgeGenomics />} />
                  <Route path="/digital-twin-sim" element={<PatientDigitalTwin />} />
                  <Route path="/ambient-soap" element={<AmbientVoiceSOAP />} />
                  <Route path="/agent-swarm-live" element={<MultiAgentSwarmControl />} />
                  <Route path="/generative-pathways" element={<GenerativeTherapeutics />} />
                  <Route path="/synthetic-cohort" element={<SyntheticCohortEngine />} />
                  <Route path="/export-clinical-pdf" element={<ClinicalPdfExportEngine />} />
                  <Route path="/surgical-risk" element={<SurgicalRiskPlanner />} />
                  <Route path="/tele-icu" element={<TeleICUAlertHub />} />
                  <Route path="/neuro-tracker" element={<NeuroDegenerativeTracker />} />
                  <Route path="/pediatric-dosing" element={<PediatricDosageSafety />} />
                  <Route path="/microbiome-lab" element={<MicrobiomeAnalytics />} />
                  <Route path="/cardio-genomics" element={<CardioGenomicCrossMap />} />
                  <Route path="/onco-immune" element={<OncoImmunologyMatch />} />
                  <Route path="/metabolic-sim" element={<MetabolicSyndromeSim />} />
                  <Route path="/eco-health" element={<EnvironmentalHealthImpact />} />
                  <Route path="/trial-matcher" element={<ClinicalTrialMatcher />} />

                  {/* Dedicated clinical assessment pages. */}
                  <Route path="/liver-cirrhosis-lab" element={<LiverAssessmentPage />} />
                  <Route path="/genomic-matchmaker" element={<GeneticsPage />} />
                  <Route path="/infection-risk" element={<InfectionRiskPage />} />
                  <Route path="/knowledge-search" element={<ResearchExplorerPage />} />
                  <Route path="/medical-records" element={<MedicalRecordManagementPage />} />
                  <Route path="/explanations" element={<ExplanationsPage />} />
                  <Route path="/validation-reports" element={<ValidationReportsPage />} />
                  <Route path="/risk-assessments" element={<RiskAssessmentsPage />} />
                  <Route path="/consent-records" element={<ConsentRecordsPage />} />
                  <Route path="/research-projects" element={<ResearchProjectsPage />} />
                  <Route path="/clinical-data-explorer" element={<ClinicalDataExplorer />} />
                  <Route path="/platforms-benchmark" element={<GlobalMedicalPlatformsBenchmark />} />
                  <Route path="/file-intelligence" element={<FileIntelligenceWorkspace />} />
                  <Route path="/validation-center" element={<ValidationCenter />} />
                  <Route path="/research-intelligence" element={<ResearchIntelligenceWorkspace />} />

                  {/* Specialty registry and the ten standalone specialty modules. */}
                  <Route path="/specialties" element={<SpecialtiesPage />} />
                  <Route path="/modules/cardiology" element={<CardiologyModule />} />
                  <Route path="/modules/oncology" element={<OncologyModule />} />
                  <Route path="/modules/hepatology" element={<HepatologyModule />} />
                  <Route path="/modules/endocrinology" element={<EndocrinologyModule />} />
                  <Route path="/modules/geriatrics" element={<GeriatricsModule />} />
                  <Route path="/modules/infectious-disease" element={<InfectiousDiseaseModule />} />
                  <Route path="/modules/nephrology" element={<NephrologyModule />} />
                  <Route path="/modules/neurology" element={<NeurologyModule />} />
                  <Route path="/modules/psychiatry" element={<PsychiatryModule />} />
                  <Route path="/modules/rheumatology" element={<RheumatologyModule />} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </ErrorBoundary>
            ) : (
              <RouteAccessDenied access={access} />
            )}
          </main>
        </div>
      </div>
    </>
  );
}

/**
 * Session gate. Local mode renders the existing offline workspace. Server mode
 * restores the HttpOnly session, redirects anonymous visitors to `/login`, and
 * keys the data provider by user id so one account's in-memory workspace cannot
 * leak into another account's session.
 */
function AppFrame() {
  const auth = useAuth();
  const location = useLocation();

  if (auth.authEnabled && auth.status === 'loading') {
    return <AuthLoading />;
  }

  if (auth.authEnabled && !auth.isAuthenticated) {
    return location.pathname === '/login' ? (
      <LoginPage />
    ) : (
      <Navigate to="/login" state={{ from: location }} replace />
    );
  }

  if (location.pathname === '/login') {
    return <Navigate to="/" replace />;
  }

  return (
    <AppDataProvider key={auth.user?.user_id ?? 'local'}>
      <AppShell />
    </AppDataProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <AppFrame />
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}

