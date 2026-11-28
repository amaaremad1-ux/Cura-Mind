export const CAPABILITY_STATUS = Object.freeze({
  IMPLEMENTED_NATIVE: 'implemented-natively',
  VERIFIED_EXTERNAL: 'connected-to-verified-external-service',
  LOCAL_RESEARCH: 'research-backed-local-implementation',
  SIMULATION_DEMO: 'simulation-demo',
  NOT_IMPLEMENTED: 'not-implemented',
});

const matrix = [
  ['Tempus AI / Tempus Lens', 'Precision-medicine and molecular context', 'GeneticExplorer, BiomarkerMap, UnifiedDashboard', 'EHR and molecular fusion remains partial', 'Unified Medical Intelligence', CAPABILITY_STATUS.LOCAL_RESEARCH, 'Public product capabilities; no proprietary APIs copied', 'Gene, biomarker, profile, and local registry data', 'GeneticExplorer, UnifiedDashboard'],
  ['Flatiron Health', 'Oncology longitudinal RWE', 'PatientTimeline, oncology modules', 'No oncology RWE warehouse', 'Longitudinal Patient Intelligence', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'Longitudinal synthetic records', 'PatientTimeline, OncologyModule'],
  ['Truveta', 'Multi-source RWD and population analytics', 'Research Data Hub, cohort engine', 'No real population warehouse', 'Cohort Builder and Data Quality', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'Local/synthetic datasets', 'ResearchDataHub, SyntheticCohortEngine'],
  ['TriNetX', 'Cohort discovery and feasibility', 'Cohort explorer', 'Limited criterion engine', 'Cohort Builder', CAPABILITY_STATUS.LOCAL_RESEARCH, 'Public industry capability description', 'Synthetic or explicitly supplied datasets', 'ResearchExplorerPage'],
  ['ConcertAI', 'Oncology analytics and patient journeys', 'Oncology and longitudinal modules', 'No oncology evidence warehouse', 'Unified Medical Intelligence', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'Synthetic oncology records', 'OncologyModule'],
  ['Aetion Evidence Platform', 'Transparent RWE analysis', 'Research methodology, validation', 'No causal design suite', 'Research and Evidence systems', CAPABILITY_STATUS.LOCAL_RESEARCH, 'Public industry capability description', 'Supplied datasets', 'ValidationStudy, ResearchMethodology'],
  ['SOPHiA GENETICS', 'Genomic molecular interpretation', 'GeneticExplorer, family genome', 'No clinical variant engine', 'Genomic data adapter', CAPABILITY_STATUS.LOCAL_RESEARCH, 'Public industry capability description', 'User-entered variants', 'GeneticExplorer, FamilyGenome'],
  ['Owkin', 'Multimodal and federated concepts', 'FederatedResearch, multimodal signal modules', 'No live federation', 'Federated/multimodal adapters', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'Synthetic partitioned datasets', 'FederatedResearch'],
  ['Unlearn', 'Digital-twin trajectories', 'PatientDigitalTwin', 'No prospective twin validation', 'Longitudinal simulation', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'Synthetic patient records', 'PatientDigitalTwin'],
  ['nference', 'Biomedical entity and knowledge discovery', 'Local knowledge base, OMNI literature search', 'No production knowledge graph yet', 'Research Knowledge Graph', CAPABILITY_STATUS.LOCAL_RESEARCH, 'Public industry capability description', 'Local entities and Europe PMC results', 'ResearchExplorerPage, OMNI'],
  ['Google Gemini for Healthcare', 'Medical multimodal synthesis', 'OMNI, AI Assistant', 'No hosted model integration', 'CURA AI orchestration', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Capability benchmark only', 'Explicitly unavailable external credentials', 'OMNI, AI Assistant'],
  ['Microsoft Dragon Copilot', 'Ambient clinical voice', 'AmbientVoiceSOAP', 'No speech provider', 'Multimodal voice adapter', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'Browser/manual text only', 'AmbientVoiceSOAP'],
  ['Oracle Health Clinical AI Agent', 'Contextual workflow agents', 'OMNI workflow routing', 'No EHR integration', 'AI Orchestration and Workflow', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Capability benchmark only', 'No approved EHR service', 'OMNI'],
  ['Epic AI', 'EHR context and care coordination', 'Medical records module', 'No Epic API connection', 'Canonical record ingestion', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Capability benchmark only', 'No approved EHR credentials', 'MedicalRecords'],
  ['Abridge', 'Conversation summarization', 'ClinicalNotesSOAP, AI Assistant', 'No live speech/NLP provider', 'Conversation documentation adapter', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'Text supplied by user', 'ClinicalNotesSOAP'],
  ['Ambience Healthcare', 'Ambient documentation', 'AmbientVoiceSOAP', 'No transcription service', 'Documentation workflow', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'Manual/demo text', 'AmbientVoiceSOAP'],
  ['Nabla Copilot', 'Medical conversation assistance', 'ClinicalNotesSOAP', 'No live medical transcription', 'Documentation workflow', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'Manual text', 'ClinicalNotesSOAP'],
  ['Suki Assistant', 'Voice workflow assistance', 'Voice placeholders', 'No live speech service', 'Voice adapter', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Public industry capability description', 'Unavailable external service', 'AmbientVoiceSOAP'],
  ['OpenEvidence', 'Evidence-grounded literature retrieval', 'OMNI live Europe PMC search and curated sources', 'Ranking and appraisal are limited', 'Evidence & Literature Adapter', CAPABILITY_STATUS.LOCAL_RESEARCH, 'Europe PMC public API + curated public sources', 'No patient identifiers', 'KnowledgeSearch, OMNI'],
  ['Regard', 'Chart synthesis and finding extraction', 'Medical records extraction', 'No production clinical NLP', 'Unified Medical Intelligence', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'User documents/manual fields', 'MedicalRecords'],
  ['Aidoc', 'Radiology prioritization', 'No imaging inference implementation', 'No imaging model', 'Imaging adapter', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Public industry capability description', 'No imaging dataset/model', 'Not connected'],
  ['Viz.ai', 'Time-sensitive imaging workflows', 'TeleICU alert hub', 'No imaging integration', 'Workflow notification adapter', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Public industry capability description', 'No approved imaging source', 'TeleICUAlertHub'],
  ['Qure.ai', 'Chest imaging AI', 'No chest imaging engine', 'No model or API', 'Imaging adapter', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Public industry capability description', 'No approved model', 'Not connected'],
  ['PathAI', 'Digital pathology', 'No pathology implementation', 'No slide engine', 'Pathology adapter', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Public industry capability description', 'No pathology data', 'Not connected'],
  ['Paige', 'Cancer pathology AI', 'No pathology implementation', 'No slide engine', 'Pathology adapter', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Public industry capability description', 'No pathology data', 'Not connected'],
  ['Cleerly', 'Cardiac quantitative imaging', 'Cardiology module', 'No imaging model', 'Imaging/risk adapter', CAPABILITY_STATUS.SIMULATION_DEMO, 'Public industry capability description', 'Structured cardiovascular demo data', 'CardiologyModule'],
  ['GE HealthCare Edison', 'Imaging AI ecosystem', 'No vendor-neutral imaging pipeline', 'No production adapter', 'Multimodal Imaging Infrastructure', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Public industry capability description', 'No external system', 'Not connected'],
  ['Siemens Healthineers AI-Rad Companion', 'Radiology quantification', 'No imaging implementation', 'No model/API', 'Imaging adapter', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Public industry capability description', 'No imaging data', 'Not connected'],
  ['Philips Healthcare AI', 'Clinical image processing', 'No imaging implementation', 'No model/API', 'Imaging adapter', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Public industry capability description', 'No imaging data', 'Not connected'],
  ['NVIDIA MONAI', 'Reproducible medical imaging pipelines', 'No MONAI runtime integration', 'No imaging pipeline', 'Multimodal pipeline interface', CAPABILITY_STATUS.NOT_IMPLEMENTED, 'Public open-source capability benchmark', 'No imaging dependency', 'Not connected'],
];

const PLATFORM_REFERENCE_URLS = [
  'https://www.tempus.com/',
  'https://flatiron.com/',
  'https://www.truveta.com/',
  'https://trinetx.com/',
  'https://www.concertai.com/',
  'https://www.aetion.com/',
  'https://www.sophiagenetics.com/',
  'https://www.owkin.com/',
  'https://www.unlearn.ai/',
  'https://nference.com/',
  'https://cloud.google.com/healthcare-api',
  'https://www.microsoft.com/en-us/health-solutions/clinical-workflow/dragon-copilot',
  'https://www.oracle.com/health/',
  'https://www.epic.com/',
  'https://www.abridge.com/',
  'https://www.ambiencehealthcare.com/',
  'https://www.nabla.com/',
  'https://www.suki.ai/',
  'https://www.openevidence.com/',
  'https://www.regard.com/',
  'https://www.aidoc.com/',
  'https://www.viz.ai/',
  'https://www.qure.ai/',
  'https://www.pathai.com/',
  'https://paige.ai/',
  'https://cleerlyhealth.com/',
  'https://www.gehealthcare.com/products/edison',
  'https://www.siemens-healthineers.com/digital-health-solutions/ai-rad-companion',
  'https://www.philips.com/healthcare',
  'https://monai.io/',
];

export const PLATFORM_CAPABILITY_MATRIX = Object.freeze(
  matrix.map((row, index) => Object.freeze({
    platform: row[0],
    capability: row[1],
    existing: row[2],
    gap: row[3],
    sharedSystem: row[4],
    status: row[5],
    source: row[6],
    dependencies: row[7],
    connectedModules: row[8],
    referenceUrl: PLATFORM_REFERENCE_URLS[index] || null,
  })),
);

export function summarizeCapabilityMatrix() {
  const counts = Object.values(CAPABILITY_STATUS).reduce((out, status) => {
    out[status] = 0;
    return out;
  }, {});
  for (const row of PLATFORM_CAPABILITY_MATRIX) counts[row.status] = (counts[row.status] ?? 0) + 1;
  return { total: PLATFORM_CAPABILITY_MATRIX.length, counts };
}
