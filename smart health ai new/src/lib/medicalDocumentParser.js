function toIsoDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

function parseDateText(value) {
  const iso = String(value).match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const date = toIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    return { date, status: date ? 'unambiguous' : 'invalid' };
  }

  const named = String(value).match(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(20\d{2})\b/i);
  if (named) {
    const month = new Date(`${named[1]} 1, 2000`).getMonth() + 1;
    const date = toIsoDate(Number(named[3]), month, Number(named[2]));
    return { date, status: date ? 'unambiguous' : 'invalid' };
  }

  const numeric = String(value).match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (numeric) return { date: null, status: 'ambiguous' };
  return { date: null, status: 'unparsed' };
}

function documentType(filename, category, text) {
  const metadata = `${filename || ''} ${category || ''}`.toLowerCase();
  const content = String(text || '').toLowerCase();
  if (/prescription|medication|pharmacy|\bdrug\b/.test(metadata)) return 'prescription';
  if (/radiology|imaging|mri|ct scan|x[\s-]?ray|ultrasound/.test(metadata)) return 'imaging-report';
  if (/laboratory|lab[\s-]?report|blood[\s-]?test|specimen/.test(metadata)) return 'laboratory-report';
  if (/prescription|medication|pharmacy|\bdrug\b/.test(content)) return 'prescription';
  if (/radiology|imaging|mri|ct scan|x[\s-]?ray|ultrasound/.test(content)) return 'imaging-report';
  if (/laboratory|lab[\s-]?report|blood[\s-]?test|specimen|reference range/.test(content)) return 'laboratory-report';
  if (/discharge summary|clinical note|progress note|medical report/.test(metadata + ' ' + content)) return 'clinical-document';
  return 'unclassified-document';
}

function extractionField(kind, pageNumber, lineNumber, values) {
  return {
    id: `${kind}-p${pageNumber}-l${lineNumber}`,
    ...values,
    validationStatus: 'pending-human-review',
    extractionMethod: 'rule-based-explicit-label',
    extractionConfidence: { level: 'explicit-label-match', calibrated: false },
    provenance: {
      page: pageNumber,
      line: lineNumber,
      section: values.section || null,
      sourceText: values.sourceText,
    },
  };
}

export function extractMedicalDocument(pages, {
  parseLabText,
  filename = '',
  category = '',
} = {}) {
  if (typeof parseLabText !== 'function') {
    throw new TypeError('A laboratory text parser is required.');
  }

  const normalizedPages = Array.isArray(pages) ? pages : [];
  const allText = normalizedPages.map((page) => page.text || '').join('\n');
  const extracted = [];
  const diagnoses = [];
  const medications = [];
  const observations = [];
  const dateCandidates = [];

  for (const page of normalizedPages) {
    const pageNumber = Number.isInteger(page.pageNumber) ? page.pageNumber : 1;
    const pageText = String(page.text || '');
    const labRows = parseLabText(pageText, { pageNumber });
    extracted.push(...labRows);

    let section = null;
    pageText.split(/\r?\n/).forEach((rawLine, index) => {
      const lineNumber = index + 1;
      const line = rawLine.trim();
      if (!line) return;
      const heading = line.match(/^(laboratory results?|test results?|assessment|diagnoses?|medications?|prescriptions?|clinical findings?|observations?)\s*:?\s*$/i);
      if (heading) {
        section = heading[1].toLowerCase();
      }

      const dateLabel = line.match(/\b(collection date|date collected|specimen date|date of service|service date|report date|visit date|encounter date)\b\s*[:=]\s*(.+)$/i);
      if (dateLabel) {
        const parsed = parseDateText(dateLabel[2]);
        dateCandidates.push({
          id: `date-p${pageNumber}-l${lineNumber}`,
          rawText: dateLabel[2].trim(),
          label: dateLabel[1],
          date: parsed.date,
          status: parsed.status,
          validationStatus: 'pending-human-review',
          extractionMethod: 'rule-based-labeled-date',
          extractionConfidence: { level: 'explicit-label-match', calibrated: false },
          provenance: { page: pageNumber, line: lineNumber, sourceText: line },
        });
      }

      const diagnosis = line.match(/^(?:diagnosis|diagnoses|clinical diagnosis)\s*:\s*(.+)$/i);
      if (diagnosis && diagnosis[1].trim()) {
        diagnoses.push(extractionField('diagnosis', pageNumber, lineNumber, {
          name: diagnosis[1].trim(),
          date: null,
          section,
          sourceText: line,
        }));
      }

      const medication = line.match(/^(?:medication|medications|prescription|drug)\s*:\s*(.+)$/i);
      if (medication && medication[1].trim()) {
        const rawValue = medication[1].trim();
        const dose = rawValue.match(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|ml|mL|units?)\b/i)?.[0] || null;
        const name = dose ? rawValue.slice(0, rawValue.indexOf(dose)).trim() : rawValue;
        medications.push(extractionField('medication', pageNumber, lineNumber, {
          name: name || rawValue,
          dose,
          date: null,
          section,
          sourceText: line,
        }));
      }

      const observation = line.match(/^(?:clinical finding|observation|symptom|impression)\s*:\s*(.+)$/i);
      if (observation && observation[1].trim()) {
        observations.push(extractionField('observation', pageNumber, lineNumber, {
          name: observation[1].trim(),
          date: null,
          section,
          sourceText: line,
        }));
      }
    });
  }

  const inferredType = documentType(filename, category, allText);
  const type = inferredType === 'unclassified-document' && extracted.length
    ? 'laboratory-report'
    : inferredType;
  return {
    documentType: type,
    pageCount: normalizedPages.length,
    dateCandidates,
    extracted,
    structuredFields: { diagnoses, medications, observations },
    extractionMethod: 'local text layer plus deterministic rule-based field matching; no generative AI',
    validationStatus: 'pending-human-review',
    extractionNote: allText.trim()
      ? 'Text was extracted locally. Structured matches require human review; scanned pages and image OCR are not supported.'
      : 'The PDF has no extractable text layer. Scanned-page OCR is not implemented; no fields were extracted.',
  };
}
