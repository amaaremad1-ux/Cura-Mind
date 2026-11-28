'use strict';

// OMNI Universal File & Image Intelligence - Evidence Tracking
'use strict';

const { validateFile, detectFileType } = require('./file_intelligence');

// Track evidence for each extracted claim from uploaded files
function trackEvidence(file, extractionResult, agentContext = {}) {
  const baseEvidence = {
    claimID: 'claim_' + Date.now().toString(),
    fileID: file ? Date.now().toString() : '',
    originalFilename: file ? file.name : '',
    fileType: file ? detectFileType(file.name) : 'unknown',
    extractionMethod: extractionResult ? extractionResult.status : 'unknown',
    sourceContentReference: extractionResult ? 'extracted_content_' + Date.now().toString() : '',
    processingTimestamp: new Date().toISOString(),
    associatedAnalysis: agentContext.agentName || 'unknown',
    verificationStatus: 'pending_review',
    limitations: extractLimitations(extractionResult),
    distinction: distinguishInformationTypes(extractionResult)
  };
  
  return baseEvidence;
}

function distinguishInformationTypes(extractionResult) {
  if (!extractionResult) return ['unknown'];
  
  const types = [];
  
  // Directly extracted information
  if (extractionResult.extractedContent) {
    types.push('directly_extracted');
  }
  
  // Calculated information
  if (extractionResult.calculatedMetrics) {
    types.push('calculated');
  }
  
  // AI-generated interpretations
  if (extractionResult.aiInterpretation) {
    types.push('ai_generated');
  }
  
  // Rule-based interpretations
  if (extractionResult.ruleBased) {
    types.push('rule_based');
  }
  
  // Simulated or demonstration outputs
  if (extractionResult.simulated) {
    types.push('simulated');
  }
  
  return types.length > 0 ? types : ['mixed'];
}

function extractLimitations(extractionResult) {
  if (!extractionResult) return ['No extraction result available'];
  
  const limitations = [];
  
  if (extractionResult.limitations) {
    limitations.push(...extractionResult.limitations);
  }
  
  if (extractionResult.extraction_scope && extractionResult.extraction_scope !== 'full') {
    limitations.push('Extraction scope limited: ' + extractionResult.extraction_scope);
  }
  
  if (extractionResult.type === 'image' && extractionResult.status === 'metadata_only') {
    limitations.push('Image metadata only; no OCR or clinical interpretation claimed');
  }
  
  if (extractionResult.type === 'pdf' && extractionResult.status === 'partially_supported') {
    limitations.push('PDF extraction partially supported; may require OCR for scanned documents');
  }
  
  return limitations.length > 0 ? limitations : ['No specific limitations documented'];
}

module.exports = { trackEvidence, distinguishInformationTypes, extractLimitations };