'use strict';

// TXT and Markdown File Reading for OMNI AI
// Reads plain text and markdown files with content extraction

async function extractTXT(file) {
  const text = await file.text();
  
  // Determine if markdown by checking for common markdown patterns
  const markdownPatterns = [
    /^#+\s/.test(text),       // Headers
    /\[.*\]\(.*\)/.test(text), // Links
    /\*\*.*\*\*/.test(text),   // Bold
    /\*.*\*/.test(text),       // Italic
    /^---+$/.test(text),       // Horizontal rule
    /^\|\s+.+\s+\|/.test(text) // Table-like structure
  ];
  const isMarkdown = markdownPatterns.some(p => p);
  
  return {
    status: 'completed',
    type: isMarkdown ? 'markdown' : 'txt',
    message: isMarkdown 
      ? 'Markdown content extracted with structure detection'
      : 'TXT file content extracted successfully',
    extraction_scope: 'full',
    content: text,
    wordCount: text ? text.split(/\s+/).filter(w => w.trim().length > 0).length : 0,
    limitations: [
      'Encoding issues may affect character display for non-UTF-8 files',
      'Very large files may require chunked reading for memory efficiency',
      'Markdown structure detection is pattern-based and may miss nested formats'
    ]
  };
}

module.exports = { extractTXT };