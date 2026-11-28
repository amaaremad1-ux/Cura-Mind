import { describe, expect, it } from 'vitest';
import { readZip } from './zipReader.js';
import {
  analyzeFile,
  answerFileQuestion,
  compactAnalysis,
  datasetQualityReport,
  describeTable,
  extractDocxFromXml,
  imageDimensions,
  parseDelimited,
  pearson,
  searchAnalysis,
} from './fileIntelligence.js';

function u16(value) {
  return [value & 0xff, (value >> 8) & 0xff];
}
function u32(value) {
  return [value & 0xff, (value >>> 8) & 0xff, (value >>> 16) & 0xff, (value >>> 24) & 0xff];
}
function concat(parts) {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Build a valid uncompressed ZIP archive for parser tests. */
function makeZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = typeof file.data === 'string' ? encoder.encode(file.data) : file.data;
    const local = concat([
      new Uint8Array(u32(0x04034b50)),
      new Uint8Array(u16(20)), new Uint8Array(u16(0)), new Uint8Array(u16(0)),
      new Uint8Array(u16(0)), new Uint8Array(u16(0)),
      new Uint8Array(u32(0)),
      new Uint8Array(u32(data.length)), new Uint8Array(u32(data.length)),
      new Uint8Array(u16(name.length)), new Uint8Array(u16(0)),
      name, data,
    ]);
    localParts.push(local);

    const central = concat([
      new Uint8Array(u32(0x02014b50)),
      new Uint8Array(u16(20)), new Uint8Array(u16(20)),
      new Uint8Array(u16(0)), new Uint8Array(u16(0)),
      new Uint8Array(u16(0)), new Uint8Array(u16(0)),
      new Uint8Array(u32(0)),
      new Uint8Array(u32(data.length)), new Uint8Array(u32(data.length)),
      new Uint8Array(u16(name.length)), new Uint8Array(u16(0)), new Uint8Array(u16(0)),
      new Uint8Array(u16(0)), new Uint8Array(u16(0)),
      new Uint8Array(u32(0)),
      new Uint8Array(u32(offset)),
      name,
    ]);
    centralParts.push(central);
    offset += local.length;
  }

  const centralDirectory = concat(centralParts);
  const eocd = concat([
    new Uint8Array(u32(0x06054b50)),
    new Uint8Array(u16(0)), new Uint8Array(u16(0)),
    new Uint8Array(u16(files.length)), new Uint8Array(u16(files.length)),
    new Uint8Array(u32(centralDirectory.length)),
    new Uint8Array(u32(offset)),
    new Uint8Array(u16(0)),
  ]);
  return concat([...localParts, centralDirectory, eocd]);
}

describe('ZIP reader', () => {
  it('reads stored entries and their bytes', async () => {
    const zip = await readZip(makeZip([
      { name: 'word/document.xml', data: '<w:document>Hello</w:document>' },
      { name: 'xl/workbook.xml', data: '<workbook/>' },
    ]));

    expect(zip.errors).toEqual([]);
    expect(zip.entries).toHaveLength(2);
    expect(new TextDecoder().decode(zip.entries[0].data)).toContain('Hello');
  });

  it('rejects malformed archives instead of returning empty entries', async () => {
    const zip = await readZip(new Uint8Array([1, 2, 3, 4]));
    expect(zip.entries).toEqual([]);
    expect(zip.errors[0]).toMatch(/too small/i);
  });

  it('rejects traversal paths before exposing archive entries', async () => {
    const zip = await readZip(makeZip([
      { name: '../../evil.txt', data: 'unsafe' },
    ]));

    expect(zip.entries).toEqual([]);
    expect(zip.errors.some((error) => /unsafe archive path/i.test(error))).toBe(true);
  });
});

describe('DOCX extraction', () => {
  it('extracts paragraphs and table cells from document.xml', async () => {
    const documentXml = `
      <w:document><w:body>
        <w:p><w:r><w:t>Discharge summary</w:t></w:r></w:p>
        <w:p><w:r><w:t>Patient improved.</w:t></w:r></w:p>
        <w:tbl>
          <w:tr><w:tc><w:p><w:r><w:t>Analyte</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Value</w:t></w:r></w:p></w:tc></w:tr>
          <w:tr><w:tc><w:p><w:r><w:t>Glucose</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>112</w:t></w:r></w:p></w:tc></w:tr>
          <w:tr><w:tc><w:p><w:r><w:t>Creatinine</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>1.1</w:t></w:r></w:p></w:tc></w:tr>
        </w:tbl>
      </w:body></w:document>`;
    const docx = extractDocxFromXml(documentXml);

    expect(docx.paragraphs).toContain('Discharge summary');
    expect(docx.text).toContain('Patient improved.');
    expect(docx.tables).toHaveLength(1);
    expect(docx.tables[0].columns.map((column) => column.name)).toEqual(['Analyte', 'Value']);
    expect(docx.tables[0].columns[1].type).toBe('number');
    expect(docx.tables[0].rowCount).toBe(2);

    const file = new File([makeZip([{ name: 'word/document.xml', data: documentXml }])], 'summary.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const analysis = await analyzeFile(file);
    expect(analysis.status).toBe('processed');
    expect(analysis.category).toBe('document');
    expect(analysis.tables[0].rows[0]).toMatchObject({ Analyte: 'Glucose', Value: '112' });
  });
});

describe('XLSX extraction', () => {
  it('reads shared strings, sheet names and cell types', async () => {
    const zip = makeZip([
      {
        name: 'xl/workbook.xml',
        data: '<workbook><sheets><sheet name="Labs" sheetId="1" r:id="rId1"/></sheets></workbook>',
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        data: '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
      },
      {
        name: 'xl/sharedStrings.xml',
        data: '<sst><si><t>Analyte</t></si><si><t>Value</t></si><si><t>Glucose</t></si><si><t>Creatinine</t></si></sst>',
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        data: `<worksheet><sheetData>
          <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>
          <row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="n"><v>112</v></c></row>
          <row r="3"><c r="A3" t="s"><v>3</v></c><c r="B3" t="n"><v>1.1</v></c></row>
        </sheetData></worksheet>`,
      },
    ]);
    const file = new File([zip], 'labs.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const analysis = await analyzeFile(file);

    expect(analysis.status).toBe('processed');
    expect(analysis.structure.sheets).toEqual(['Labs']);
    expect(analysis.tables[0].name).toBe('Labs');
    expect(analysis.tables[0].rowCount).toBe(2);
    expect(analysis.tables[0].columns.map((column) => column.name)).toEqual(['Analyte', 'Value']);
    expect(analysis.tables[0].columns[1].mean).toBe(56.55);
  });
});

describe('delimited text and table description', () => {
  it('parses quoted fields and detects the delimiter', () => {
    const parsed = parseDelimited('name,value,note\n"Glucose, fasting",96,"patient said ""ok"""');
    expect(parsed.delimiter).toBe(',');
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[1]).toEqual(['Glucose, fasting', '96', 'patient said "ok"']);
  });

  it('computes missing counts, duplicates and numeric summaries without imputing', () => {
    const table = describeTable([
      ['Analyte', 'Value', 'Unit'],
      ['Glucose', '90', 'mg/dL'],
      ['Glucose', '90', 'mg/dL'],
      ['Creatinine', '', 'mg/dL'],
      ['Sodium', '140', 'mmol/L'],
    ], { name: 'Labs' });

    expect(table.rowCount).toBe(4);
    expect(table.duplicates).toBe(1);
    expect(table.columns[1]).toMatchObject({
      name: 'Value',
      type: 'number',
      missing: 1,
      min: 90,
      max: 140,
      mean: 106.6667,
    });
    expect(table.rows[2]).toEqual({ Analyte: 'Creatinine', Value: '', Unit: 'mg/dL' });
  });

  it('computes Pearson r only with at least three complete pairs', () => {
    expect(pearson([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 6);
    expect(pearson([1, 2], [2, 4])).toBeNull();
  });
});

describe('file analysis', () => {
  it('analyzes a CSV into a described table', async () => {
    const csv = new File([
      'Analyte,Value,Unit\nGlucose,90,mg/dL\nCreatinine,1.1,mg/dL\nSodium,140,mmol/L\n',
    ], 'labs.csv', { type: 'text/csv' });
    const analysis = await analyzeFile(csv);

    expect(analysis.status).toBe('processed');
    expect(analysis.category).toBe('tabular');
    expect(analysis.tables[0].rowCount).toBe(3);
    expect(analysis.tables[0].columns[1].mean).toBe(77.0333);
    expect(analysis.digest).toMatch(/^[a-f0-9]{64}$/);
    expect(analysis.datasetQuality.status).toBe('computed');
  });

  it('reports real target and leakage risks without training or imputation', () => {
    const report = datasetQualityReport([
      ['patient_id', 'admission_date', 'readmission', 'value'],
      ['p1', '2026-01-01', '1', '10'],
      ['p1', '2026-01-02', '0', '12'],
      ['p2', '2026-01-03', '1', '11'],
    ], { name: 'cohort.csv' });

    expect(report.status).toBe('computed');
    expect(report.targetCandidates.map((column) => column.name)).toContain('readmission');
    expect(report.duplicates).toBe(0);
    expect(report.leakageWarnings.join(' ')).toMatch(/patient-level grouping/i);
    expect(report.leakageWarnings.join(' ')).toMatch(/chronological/i);
  });

  it('inspects JSON structure and text', async () => {
    const file = new File([
      JSON.stringify({ patient: { age: 54 }, labs: [{ name: 'Glucose', value: 90 }] }),
    ], 'record.json', { type: 'application/json' });
    const analysis = await analyzeFile(file);

    expect(analysis.status).toBe('processed');
    expect(analysis.category).toBe('structured');
    expect(analysis.structure.kind).toBe('object');
    expect(analysis.structure.fields.map((field) => field.key)).toEqual(['patient', 'labs']);
    expect(analysis.text).toContain('"Glucose"');
  });

  it('extracts XML elements and rejects invalid JSON', async () => {
    const xml = await analyzeFile(new File(['<root><item id="1">A</item><item>B</item></root>'], 'data.xml', { type: 'application/xml' }));
    expect(xml.structure.root).toBe('root');
    expect(xml.structure.elementCounts[0]).toMatchObject({ tag: 'item', count: 2 });
    expect(xml.structure.textPreview).toContain('A');

    const bad = await analyzeFile(new File(['{bad json'], 'broken.json', { type: 'application/json' }));
    expect(bad.status).toBe('error');
    expect(bad.error).toMatch(/not valid/i);
  });

  it('reads image dimensions but never claims OCR', async () => {
    const png = new Uint8Array(33);
    png.set([0x89, 0x50, 0x4e, 0x47], 0);
    new DataView(png.buffer).setUint32(16, 800);
    new DataView(png.buffer).setUint32(20, 600);
    const analysis = await analyzeFile(new File([png], 'scan.png', { type: 'image/png' }));

    expect(analysis.status).toBe('metadata-only');
    expect(analysis.image).toMatchObject({ format: 'PNG', width: 800, height: 600 });
    expect(analysis.warnings.join(' ')).toMatch(/No OCR engine is installed/i);
    expect(analysis.text).toBe('');

    expect(imageDimensions(new Uint8Array([1, 2, 3]))).toMatchObject({ width: null, height: null });
  });

  it('compacts persisted analyses without dropping table statistics', async () => {
    const csv = new File([
      `id,value\n${Array.from({ length: 300 }, (_, index) => `${index},${index * 2}`).join('\n')}`,
    ], 'many.csv', { type: 'text/csv' });
    const analysis = await analyzeFile(csv);
    const compact = compactAnalysis(analysis, { maxRows: 10 });

    expect(compact.tables[0].rowCount).toBe(300);
    expect(compact.tables[0].rows).toHaveLength(10);
    expect(compact.tables[0].columns[1].mean).toBe(299);
  });
});

describe('grounded file question answering', () => {
  const record = {
    id: 'file-1',
    name: 'labs.csv',
    analysis: {
      fileName: 'labs.csv',
      format: 'CSV',
      status: 'processed',
      extraction: 'table-and-statistics',
      extractedAt: '2026-11-23T10:00:00.000Z',
      text: 'Analyte,Value\nGlucose,90\nCreatinine,1.1',
      pages: [],
      tables: [describeTable([
        ['Analyte', 'Value'],
        ['Glucose', '90'],
        ['Glucose', '90'],
        ['Creatinine', '1.1'],
      ], { name: 'labs.csv' })],
      structure: null,
      image: null,
    },
  };

  it('returns table statistics with a citation to the file', () => {
    const answer = answerFileQuestion([record], 'What is the mean of the value column?');

    expect(answer.status).toBe('ok');
    expect(answer.summary).toMatch(/descriptive statistics/i);
    expect(answer.facts.some((fact) => /mean 60\.3667/i.test(fact.value))).toBe(true);
    expect(answer.citations[0].title).toMatch(/labs\.csv/);
    expect(answer.limitations.join(' ')).toMatch(/no generative model/i);
  });

  it('reports duplicates and missing cells without fixing them', () => {
    const answer = answerFileQuestion([record], 'Are there duplicates or missing values?');

    expect(answer.status).toBe('ok');
    expect(answer.facts.some((fact) => /1 duplicate row/i.test(fact.value))).toBe(true);
    expect(answer.limitations.join(' ')).toMatch(/no value is imputed/i);
  });

  it('finds a term and cites its locator', () => {
    const answer = answerFileQuestion([record], 'Where is creatinine mentioned?');

    expect(answer.status).toBe('ok');
    expect(answer.facts.some((fact) => /Creatinine/i.test(fact.value))).toBe(true);
    expect(answer.citations.length).toBeGreaterThan(0);
  });

  it('refuses to answer when no grounded match exists', () => {
    const answer = answerFileQuestion([record], 'What is the patient genotype for CYP2D6?');

    expect(answer.status).toBe('insufficient-data');
    expect(answer.summary).toMatch(/No answer was invented/i);
  });

  it('compares multiple selected files without asserting which is correct', () => {
    const other = {
      id: 'file-2',
      name: 'notes.docx',
      analysis: {
        fileName: 'notes.docx',
        format: 'Word document',
        status: 'processed',
        extraction: 'paragraphs-and-tables',
        text: 'Follow-up visit. Blood pressure improved.',
        pages: [{ page: 1, text: 'Follow-up visit. Blood pressure improved.', label: 'document body' }],
        tables: [],
      },
    };
    const answer = answerFileQuestion([record, other], 'Compare these two files');

    expect(answer.status).toBe('ok');
    expect(answer.summary).toMatch(/Compared 2 files/i);
    expect(answer.data.files).toBe(2);
    expect(answer.explain.join(' ')).toMatch(/does not infer that one file is more accurate/i);
  });

  it('returns an explicit empty state when no file is selected', () => {
    const answer = answerFileQuestion([], 'Summarize the document');
    expect(answer.status).toBe('insufficient-data');
    expect(answer.summary).toMatch(/No analyzed files are selected/i);
  });
});

describe('analysis search', () => {
  it('returns page and row locators', () => {
    const record = {
      id: 'f',
      name: 'doc',
      analysis: {
        pages: [{ page: 2, text: 'The discharge plan includes metformin.', label: 'page 2' }],
        tables: [],
        text: '',
      },
    };
    const matches = searchAnalysis(record, 'metformin');
    expect(matches[0]).toMatchObject({ locator: 'page 2', page: 2 });
    expect(matches[0].snippet).toContain('metformin');
  });
});
