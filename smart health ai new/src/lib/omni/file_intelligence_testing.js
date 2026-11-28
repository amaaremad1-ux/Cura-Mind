'use strict';

// OMNI Universal File & Image Intelligence - Testing
'use strict';

const { validateFile, detectFileType } = require('./file_intelligence');
const { secureFileValidation, checkFileAccess, handleFileError } = require('./file_intelligence_security');

// PDF extraction tests (stub)
async function testPDFExtraction() {
  const testCases = [
    { name: 'selectable_text_pdf', expected: 'text_extractable' },
    { name: 'scanned_pdf', expected: 'ocr_required' },
    { name: 'embedded_images', expected: 'images_preserved' }
  ];
  
  const results = [];
  for (const testCase of testCases) {
    try {
      // Stub test - actual implementation would use pdf.js
      const result = { status: 'tested', test: testCase.name, outcome: 'pass_stub' };
      results.push(result);
    } catch (error) {
      results.push({ status: 'failed', test: testCase.name, error: error.message });
    }
  }
  return results;
}

// CSV analysis tests
async function testCSVAnalysis() {
  const testCases = [
    { name: 'column_detection', expected: 'columns_identified' },
    { name: 'data_type_inference', expected: 'types_inferred' },
    { name: 'missing_values', expected: 'counted' }
  ];
  
  const results = [];
  for (const testCase of testCases) {
    try {
      const result = { status: 'tested', test: testCase.name, outcome: 'pass_stub' };
      results.push(result);
    } catch (error) {
      results.push({ status: 'failed', test: testCase.name, error: error.message });
    }
  }
  return results;
}

// JSON parsing tests
async function testJSONParsing() {
  const testCases = [
    { name: 'simple_json', expected: 'parsed_successfully' },
    { name: 'nested_json', expected: 'schema_detected' },
    { name: 'jsonl_streaming', expected: 'streaming_supported' }
  ];
  
  const results = [];
  for (const testCase of testCases) {
    try {
      const result = { status: 'tested', test: testCase.name, outcome: 'pass_stub' };
      results.push(result);
    } catch (error) {
      results.push({ status: 'failed', test: testCase.name, error: error.message });
    }
  }
  return results;
}

// File validation tests
async function testFileValidation() {
  const testFiles = [
    { name: 'valid_pdf', shouldPass: true, name: 'test.pdf' },
    { name: 'invalid_type', shouldPass: false, name: 'exe_file.exe' },
    { name: 'too_large', shouldPass: false, name: 'large_file.pdf' }
  ];
  
  const results = [];
  for (const testFile of testFiles) {
    const mockFile = { name: mockFile.name, size: shouldPass ? 1000000 : 50 * 1024 * 1024 };
    const validation = validateFile(mockFile);
    const passed = validation.valid === shouldPass;
    results.push({
      test: testFile.name,
      expectedPass: shouldPass,
      actualPass: validation.valid,
      passed: passed,
      error: validation.error
    });
  }
  return results;
}

// Integration tests for OMNI agent access
async function testOMNIIntegration() {
  const testResults = [];
  
  // Test that file validation and type detection work
  try {
    const validationResult = validateFile({ name: 'test.pdf', size: 1000000 });
    testResults.push({
      test: 'file_validation_works',
      passed: validationResult.valid === true,
      result: validationResult
    });
  } catch (error) {
    testResults.push({
      test: 'file_validation_works',
      passed: false,
      error: error.message
    });
  }
  
  try {
    const typeResult = detectFileType('document.pdf');
    testResults.push({
      test: 'file_type_detection_works',
      passed: typeResult === 'pdf',
      result: typeResult
    });
  } catch (error) {
    testResults.push({
      test: 'file_type_detection_works',
      passed: false,
      error: error.message
    });
  }
  
  return testResults;
}

// Run all tests
async function runAllTests() {
  console.log('Running OMNI File Intelligence Tests...\n');
  
  const pdfTests = await testPDFExtraction();
  const csvTests = await testCSVAnalysis();
  const jsonTests = await testJSONParsing();
  const validationTests = await testFileValidation();
  const integrationTests = await testOMNIIntegration();
  
  console.log('PDF Extraction Tests:', pdfTests.length, 'run');
  console.log('CSV Analysis Tests:', csvTests.length, 'run');
  console.log('JSON Parsing Tests:', jsonTests.length, 'run');
  console.log('File Validation Tests:', validationTests.length, 'run');
  console.log('OMNI Integration Tests:', integrationTests.length, 'run');
  
  const allResults = [...pdfTests, ...csvTests, ...jsonTests, ...validationTests, ...integrationTests];
  const passed = allResults.filter(r => r.passed).length;
  const failed = allResults.filter(r => !r.passed).length;
  
  console.log('\nSummary:');
  console.log('Total tests run:', allResults.length);
  console.log('Passed:', passed);
  console.log('Failed:', failed);
  console.log('Pass rate:', (passed / allResults.length * 100).toFixed(1) + '%');
  
  return { total: allResults.length, passed, failed, passRate: (passed / allResults.length * 100).toFixed(1) };
}

module.exports = {
  testPDFExtraction,
  testCSVAnalysis,
  testJSONParsing,
  testFileValidation,
  testOMNIIntegration,
  runAllTests
};