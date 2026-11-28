'use strict';

// JSON Parsing for OMNI AI
// Parses JSON content with schema detection and structure inspection

async function extractJSON(file) {
  const text = await file.text();
  let data;
  
  try {
    data = JSON.parse(text);
  } catch (e) {
    return {
      status: 'failed',
      type: 'json',
      message: 'Invalid JSON: ' + e.message,
      extraction_scope: 'none'
    };
  }
  
  // Detect schema structure
  const schema = detectJSONSchema(data);
  
  return {
    status: 'completed',
    type: 'json',
    message: 'JSON parsed successfully',
    extraction_scope: 'full',
    data: data,
    schema: schema,
    limitations: [
      'Very large JSON files may cause memory issues',
      'Circular references not handled',
      'Nested depth limited by JavaScript engine'
    ]
  };
}

function detectJSONSchema(data) {
  if (Array.isArray(data)) {
    if (data.length === 0) return { type: 'empty_array' };
    if (data.every(item => item && typeof item === 'object')) {
      return { type: 'array_of_objects', keys: Object.keys(data[0]) };
    }
    return { type: 'array_of_primitives' };
  }
  if (data && typeof data === 'object') {
    return { type: 'object', keys: Object.keys(data) };
  }
  if (typeof data === 'string') return { type: 'string' };
  if (typeof data === 'number') return { type: 'number' };
  if (typeof data === 'boolean') return { type: 'boolean' };
  return { type: 'unknown' };
}

module.exports = { extractJSON, detectJSONSchema };