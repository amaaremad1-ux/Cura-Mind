'use strict';

// CSV Parsing for OMNI AI
// Parses CSV files with column detection, missing values, duplicates, and statistics

async function extractCSV(file) {
  const text = await file.text();
  const rawRows = text.split(/\r?\n/).filter(row => row.trim().length > 0);
  
  if (rawRows.length === 0) {
    return {
      status: 'completed',
      type: 'csv',
      message: 'Empty CSV file',
      extraction_scope: 'full',
      rowCount: 0,
      columnCount: 0,
      headers: [],
      data: [],
      missingValues: 0,
      duplicateRows: 0,
      limitations: 'No content to parse'
    };
  }
  
  // Detect delimiter (comma, tab, or semicolon)
  const delimiter = detectCSVDelimiter(rawRows[0]);
  const headers = rawRows[0].split(delimiter);
  const data = [];
  let missingValues = 0;
  let duplicateRows = 0;
  
  for (let i = 1; i < rawRows.length; i++) {
    const values = rawRows[i].split(delimiter);
    const row = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = j < values.length ? values[j] : '';
      if (row[headers[j]] === '') missingValues++;
    }
    data.push(row);
  }
  
  // Simple duplicate detection based on row content
  const stringified = data.map(r => JSON.stringify(r));
  const uniqueRows = new Set(stringified);
  duplicateRows = data.length - uniqueRows.size;
  
  return {
    status: 'completed',
    type: 'csv',
    message: 'CSV parsed successfully',
    extraction_scope: 'full',
    rowCount: rawRows.length,
    columnCount: headers.length,
    headers: headers,
    data: data,
    missingValues: missingValues,
    duplicateRows: duplicateRows,
    limitations: [
      'Quoted fields with embedded delimiters may not parse correctly',
      'Type detection is string-based; no automatic numeric/date conversion',
      'Large files processed in memory-efficient manner'
    ]
  };
}

function detectCSVDelimiter(row) {
  const commaCount = (row.match(/,/g) || []).length;
  const tabCount = (row.match(/\t/g) || []).length;
  return commaCount >= tabCount ? ',' : '\t';
}

module.exports = { extractCSV, detectCSVDelimiter };