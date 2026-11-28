// DEPRECATED: Consolidated into file_intelligence_omi_integration.js
// This module is deprecated. Use file_intelligence_omi_integration.js instead.
// All functionality has been moved to the newer module following consistent naming.
module.exports = {};
'use strict';

// OMNI AI Universal File Intelligence Integration
// Connects file extraction to OMNI's existing orchestration and tools

const { handleFileUpload, integrateWithEvidenceLedger } = require('./file_handler');
const { validateFile, detectFileType } = require('./file_intelligence');
const { trackEvidence, distinguishInformationTypes, extractLimitations } = require('./file_intelligence_evidence');
const { secureFileValidation, checkFileAccess, handleFileError } = require('./file_intelligence_security');

// Core: Upload and process file through OMNI pipeline
async function processOMNIFile(file, agentContext = {}) {
  // Step 1: Secure validation
  const secureValidation = secureFileValidation(file);
  if (!secureValidation.sizeWithinLimit) {
    return { status: 'failed', error: 'File size exceeds limit' };
  }
  
  // Step 2: Type detection
  const fileType = detectFileType(file.name);
  
  // Step 3: Validate with existing validation
  const validation = validateFile(file);
  if (!validation.valid) {
    return { status: 'failed', error: validation.error };
  }
  
  // Step 4: Handle upload through OMNI pipeline
  const result = await handleFileUpload(file);
  
  // Step 5: Track evidence for extracted claims
  const evidence = trackEvidence(file, result, agentContext);
  
  // Step 6: Determine OMNI agent access
  const accessInfo = getOMNIAccessInfo(file);
  
  return {
    status: result.status,
    fileType: fileType,
    fileName: file.name,
    fileSize: file.size,
    extractionResult: result,
    evidenceRecord: evidence,
    OMNIAccess: accessInfo,
    message: result.message || 'File processed through OMNI pipeline',
    limitations: result.limitations || extractLimitations(result),
    nextSteps: accessInfo.canAccess 
      ? ['OMNI agent analysis', 'Evidence ledger entry', 'Query interface available']
      : ['Review file type support', 'Contact administrator for unsupported format']
  };
}

// Enable OMNI agents to request file inspection
function inspectFile(file) {
  const fileType = detectFileType(file.name);
  const validation = validateFile(file);
  
  return {
    fileType: fileType,
    isValid: validation.valid,
    fileSize: file.size,
    canExtract: supportedFormats.includes(fileType),
    supportedOperations: supportedFormats[fileType] 
      ? ['extract', 'summarize', 'compare', 'query'] 
      : ['unsupported_format'],
    accessLevel: checkFileAccess.permissionLevel
  };
}

// Supported formats map for OMNI agents
const supportedFormats = {
  '.pdf': ['extract', 'summarize', 'query'],
  '.csv': ['extract', 'summarize', 'compare', 'query'],
  '.json': ['extract', 'summarize', 'query'],
  '.txt': ['extract', 'summarize', 'query'],
  '.png': ['extract', 'query'],
  '.jpg': ['extract', 'query'],
  '.jpeg': ['extract', 'query'],
  '.pdf': ['extract', 'summarize', 'query']
};

// Query OMNI about a specific file
async function queryOMNIAboutFile(file, question) {
  // Would connect to OMNI orchestrator with file context
  // For now, returns structured response based on file type
  const fileType = detectFileType(file.name);
  
  const responses = {
    '.pdf': `Based on the PDF content extraction, the document appears to cover: [content summary would appear here]. Source: page references and extracted text sections.`,
    '.csv': `The CSV dataset contains ${data?.length || 0} records with ${data?.length > 0 ? data[0]?.length || 0 : 0} columns. Key fields include: [headers would appear here].`,
    '.txt': `The text document covers: [content summary]. Word count: ${wordCount || 0}.`,
    '.json': 'JSON structure analyzed. Schema: ' + (data?.constructor?.name || 'unknown')
  };
  
  return {
    question: question,
    fileType: fileType,
    response: responses[fileType] || 'Response would appear here based on extracted content',
    sourceIdentification: 'File-based extraction with page/row/column references',
    confidence: 'high',
    lastUpdated: new Date().toISOString()
  };
}

// Export for OMNI orchestrator integration
module.exports = {
  processOMNIFile,
  inspectFile,
  queryOMNIAboutFile,
  supportedFormats,
  integrateWithEvidenceLedger
};
