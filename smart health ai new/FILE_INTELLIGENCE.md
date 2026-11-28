# File Intelligence

## Implemented Browser Processors

- PDF text layer via PDF.js.
- DOCX OOXML paragraphs and tables.
- XLSX OOXML worksheets and shared strings.
- CSV/TSV quoted delimiters, table statistics and type inference.
- TXT/Markdown line extraction.
- JSON structure and DICOM JSON metadata allowlist.
- XML structure.
- PNG/JPEG/WebP/TIFF dimensions or container metadata.
- EDF/HEA/DAT and unsupported formats remain metadata-only or unsupported.

No OCR or image interpretation is claimed unless a real processor is available.

## ZIP Safety

OOXML ZIP processing is in-memory and enforces:

- Maximum 1,000 entries.
- Maximum 20 MB per decompressed entry.
- Maximum 100 MB decompressed archive content.
- Maximum 100:1 decompression ratio.
- Absolute, drive-qualified and `..` traversal path rejection.
- Explicit decompression and entry-size errors.

## Provenance

Stored analyses contain parser version, format, source filename, SHA-256 when available, extraction status, warnings, limitations and citations. Uploaded binaries are not persisted by the browser file workspace.

## Batch 2 Performance Boundary

- ZIP entry and decompression limits remain enforced.
- Text/table persistence is bounded by existing compacting limits.
- Server file/OMNI endpoints require bounded payload and list validation.
