/**
 * Application navigation for the clinical console.
 * Existing sections are preserved. New RESEARCH / GENETICS / SIGNALS / LABS /
 * ANALYSIS groups surface the bio-signal intelligence platform without
 * removing prior sidebar items, and the CLINICAL SUITE group hosts the patient
 * risk, pharmacy, notes and report modules.
 */

export const navSections = [
  {
    section: 'Overview',
    items: [{ to: '/', label: 'Research Dashboard', icon: 'dashboard', end: true }],
  },
  {
    section: 'Clinical Suite',
    items: [
      { to: '/celine', label: 'Clinical Suite · 13 Modules', icon: 'sparkles' },
      { to: '/patients', label: 'Patients & FAB Risk', icon: 'users' },
      { to: '/readmission', label: 'Readmission Forecast', icon: 'trending' },
      { to: '/timeline', label: 'Timeline & Analytics', icon: 'activity' },
      { to: '/pharmacy', label: 'Smart Pharmacy & Symptoms', icon: 'pills' },
      { to: '/notes', label: 'Clinical Notes (SOAP)', icon: 'clipboard' },
      { to: '/clinical-report', label: 'Clinical Report (PDF)', icon: 'printer' },
    ],
  },
  {
    section: 'Trust & Explainability',
    items: [
      { to: '/xai-explainer', label: 'XAI Explainability', icon: 'eye' },
      { to: '/causal-analysis', label: 'Causal Inference Engine', icon: 'trending' },
      { to: '/ood-guard', label: 'Adversarial & OOD Guard', icon: 'shield' },
      { to: '/zkp-genomics', label: 'Zero-Knowledge Genomics', icon: 'lock' },
    ],
  },
  {
    section: 'Generative Clinical AI',
    items: [
      { to: '/digital-twin-sim', label: 'Patient Digital Twin', icon: 'network' },
      { to: '/ambient-soap', label: 'Ambient Voice → SOAP', icon: 'mic' },
      { to: '/agent-swarm-live', label: 'Multi-Agent Swarm Control', icon: 'cpu' },
      { to: '/generative-pathways', label: 'Generative Therapeutics', icon: 'flask' },
      { to: '/synthetic-cohort', label: 'Synthetic Cohort Engine', icon: 'users' },
      { to: '/export-clinical-pdf', label: 'Clinical PDF Export', icon: 'printer' },
    ],
  },
  {
    section: 'Specialty Care',
    items: [
      { to: '/surgical-risk', label: 'Surgical Risk Planner', icon: 'calculator' },
      { to: '/tele-icu', label: 'Tele-ICU Alert Hub', icon: 'siren' },
      { to: '/neuro-tracker', label: 'Neurodegenerative Tracker', icon: 'activity' },
      { to: '/pediatric-dosing', label: 'Paediatric Dosing Safety', icon: 'pills' },
      { to: '/microbiome-lab', label: 'Microbiome Analytics', icon: 'droplet' },
    ],
  },
  {
    section: 'Genomic & Population Medicine',
    items: [
      { to: '/cardio-genomics', label: 'Cardio–Genomic Cross-Map', icon: 'dna' },
      { to: '/onco-immune', label: 'Tumour–Immune Matchmaker', icon: 'shield' },
      { to: '/metabolic-sim', label: 'Metabolic Syndrome Simulator', icon: 'trending' },
      { to: '/eco-health', label: 'Environmental Health Impact', icon: 'globe' },
      { to: '/trial-matcher', label: 'Clinical Trial Matcher', icon: 'clipboard' },
    ],
  },
  {
    section: 'Specialty Modules',
    items: [
      { to: '/specialties', label: 'All Specialties Registry', icon: 'stethoscope' },
      { to: '/modules/cardiology', label: '01 · Cardiology', icon: 'heart' },
      { to: '/modules/oncology', label: '02 · Oncology', icon: 'shield' },
      { to: '/modules/hepatology', label: '03 · Hepatology', icon: 'utensils' },
      { to: '/modules/endocrinology', label: '04 · Endocrinology', icon: 'droplet' },
      { to: '/modules/geriatrics', label: '05 · Geriatrics', icon: 'users' },
      { to: '/modules/infectious-disease', label: '06 · Infectious Disease', icon: 'shield' },
      { to: '/modules/nephrology', label: '07 · Nephrology', icon: 'droplet' },
      { to: '/modules/neurology', label: '08 · Neurology', icon: 'activity' },
      { to: '/modules/psychiatry', label: '09 · Psychiatry', icon: 'message' },
      { to: '/modules/rheumatology', label: '10 · Rheumatology', icon: 'activity' },
    ],
  },
  {
    section: 'Clinical Assessments',
    items: [
      { to: '/liver-cirrhosis-lab', label: 'Liver Cirrhosis Lab', icon: 'utensils' },
      { to: '/genomic-matchmaker', label: 'Genomic Matchmaker', icon: 'dna' },
      { to: '/infection-risk', label: 'Infection Risk', icon: 'shield' },
      { to: '/knowledge-search', label: 'Knowledge Search', icon: 'search' },
      { to: '/medical-records', label: 'Record Management', icon: 'file' },
      { to: '/clinical-data-explorer', label: 'Clinical Data Explorer', icon: 'database' },
      { to: '/explanations', label: 'Model Explanations', icon: 'eye' },
      { to: '/validation-reports', label: 'Validation Reports', icon: 'check' },
      { to: '/risk-assessments', label: 'Risk Assessments', icon: 'gauge' },
      { to: '/consent-records', label: 'Consent Records', icon: 'clipboard' },
      { to: '/research-projects', label: 'Research Projects', icon: 'database' },
    ],
  },
  {
    section: 'Celine OS',
    items: [
      { to: '/celine-os', label: 'OS · Command Center', icon: 'gauge', end: true },
      { to: '/celine-os/modules', label: 'OS · Modules Matrix', icon: 'activity' },
      { to: '/celine-os/omni', label: 'OS · Omni-Diagnostic', icon: 'cpu' },
      { to: '/celine-os/genome', label: 'OS · Spatial Genomics', icon: 'dna' },
      { to: '/celine-os/labs', label: 'OS · Hematology & Labs', icon: 'droplet' },
      { to: '/celine-os/simulate', label: 'OS · Simulation & Imaging', icon: 'scan' },
    ],
  },
  {
    section: 'Patient',
    items: [
      { to: '/unified-dashboard', label: 'Unified Health & Risk', icon: 'shield' },
      { to: '/patient', label: 'Patient Dashboard', icon: 'user' },
      { to: '/profile', label: 'Health Profile', icon: 'clipboard' },
    ],
  },
  {
    section: 'Device & Data',
    items: [{ to: '/device', label: 'Device Interface', icon: 'bluetooth' }],
  },
  {
    section: 'Data',
    items: [
      { to: '/records', label: 'Medical Records', icon: 'file' },
      { to: '/blood-lab', label: 'Blood & Laboratory Data', icon: 'droplet' },
      { to: '/genetic', label: 'Genetic & DNA Profile', icon: 'dna' },
    ],
  },
  {
    section: 'Research',
    items: [
      { to: '/research-hub', label: 'Research Data Hub', icon: 'database' },
      { to: '/dataset-builder', label: 'Dataset Builder & Evidence', icon: 'clipboard' },
      { to: '/research-lab', label: 'Research Lab', icon: 'flask' },
      { to: '/research-reports', label: 'Discovery Reports', icon: 'file' },
      { to: '/platforms-benchmark', label: 'Platforms Benchmark', icon: 'globe' },
      { to: '/file-intelligence', label: 'Universal File Intelligence', icon: 'upload' },
      { to: '/validation-center', label: 'OMNI Performance & Validation Center', icon: 'check' },
    ],
  },
  {
    section: 'Genetics',
    items: [
      { to: '/genetic', label: 'Genetic & DNA Profile', icon: 'dna' },
      { to: '/genetic-explorer', label: 'Genetic Research Explorer', icon: 'search' },
    ],
  },
  {
    section: 'Signals',
    items: [
      { to: '/signals', label: 'Bio-Signal Library', icon: 'pulse' },
      { to: '/signal-intelligence', label: 'Baseline · Fingerprint · Fusion', icon: 'gauge' },
      { to: '/signal-replay', label: 'Signal Event Replay', icon: 'activity' },
    ],
  },
  {
    section: 'Labs',
    items: [
      { to: '/blood-lab', label: 'Blood & Laboratory Data', icon: 'droplet' },
      { to: '/lab-research', label: 'Laboratory Research View', icon: 'flask' },
    ],
  },
  {
    section: 'Analysis',
    items: [
      { to: '/longitudinal', label: 'Longitudinal AI', icon: 'trending' },
      { to: '/risk', label: 'Risk Intelligence', icon: 'shield' },
      { to: '/biomarker-map', label: 'Biomarker Map', icon: 'network' },
      { to: '/cross-domain', label: 'Cross-Domain Correlation', icon: 'network' },
      { to: '/family-genome', label: 'Family & Genome Layer', icon: 'users' },
      { to: '/assistant', label: 'AI Health Assistant', icon: 'message' },
      { to: '/omni-ai', label: 'OMNI AI Console', icon: 'cpu' },
    ],
  },
  {
    section: 'Simulation',
    items: [
      { to: '/counterfactual', label: 'Counterfactual', icon: 'sliders' },
      { to: '/whatif', label: 'What-If Lab', icon: 'flask' },
    ],
  },
  {
    section: 'Research Lab',
    items: [
      { to: '/lab', label: 'Experiments', icon: 'flask' },
      { to: '/models', label: 'Model Registry', icon: 'cpu' },
      { to: '/validation', label: 'Validation Study', icon: 'check' },
      { to: '/fairness', label: 'Fairness Research', icon: 'users' },
      { to: '/federated', label: 'Federated Research', icon: 'network' },
    ],
  },
  {
    section: 'Real Research Cases',
    items: [
      { to: '/research-cases', label: 'Case Library', icon: 'heart' },
      { to: '/research-compare', label: 'Real vs Synthetic', icon: 'gauge' },
      { to: '/research-analytics', label: 'Dataset Analytics', icon: 'activity' },
      { to: '/research-methodology', label: 'Data & Methodology', icon: 'file' },
      { to: '/uci-readmission-evidence', label: 'UCI Readmission Evidence', icon: 'flask' },
    ],
  },
  {
    section: 'System',
    items: [
      { to: '/modules', label: 'Disease Modules', icon: 'pulse' },
      { to: '/privacy', label: 'Privacy & Data', icon: 'lock' },
      { to: '/audit', label: 'Audit Trail', icon: 'clock' },
      { to: '/settings', label: 'Settings', icon: 'sliders' },
    ],
  },
];

export const routeTitles = navSections.flatMap((s) =>
  s.items.map((i) => ({ to: i.to, label: i.label })),
);
