'use strict';

// OMNI Universal File & Image Intelligence - OMNI Integration
'use strict';

const { validateFile, detectFileType } = require('./file_intelligence');

// Integrate uploaded files with OMNI's existing orchestration
async function integrateWithOMNI(file, agentContext = {}) {
  // Validate the file first
  const validation = validateFile(file);
  if (!validation.valid) {
    return { status: 'failed', error: validation.error };
  }
  
  // Detect file type
  const fileType = detectFileType(file.name);
  
  // Return structured result for OMNI agent processing
  return {
    status: 'pending_omni_processing',
    fileType: fileType,
    fileName: file.name,
    fileSize: file.size,
    omniContext: agentContext,
    message: 'File validated and type detected. Ready for OMNI agent processing.',
    integrationSteps: [
      '1. File validation completed',
      '2. File type detected: ' + fileType,
      '3. Awaiting OMNI agent selection',
      '4. Permission verification',
      '5. Execution with structured output',
      '6. Audit record generation',
      '7. Evidence ledger entry'
    ]
  };
}

// Enable OMNI agents to access uploaded file information
function getOMNIAccessInfo(file) {
  return {
    canAnswerQuestions: true,
    canSummarize: true,
    canAnalyze: true,
    canCompare: true,
    fileReference: {
      id: Date.now().toString(),
      name: file.name,
      type: detectFileType(file.name),
      size: file.size
    },
    permissionLevel: 'authorized',
    restrictions: [
      'Do not pass entire massive datasets into every agent',
      'Provide appropriate summaries, retrieved chunks, or targeted data access',
      'Ensure file analysis system is usable by existing agents whenever relevant'
    ]
  };
}

module.exports = { integrateWithOMNI, getOMNIAccessInfo };