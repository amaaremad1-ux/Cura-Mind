# Private medical document storage

Cura Mind now has an authenticated API for storing original documents in a
private Supabase Storage bucket. The API checks the current Cura Mind session
and patient-profile ownership before every upload, list, download-link, and
delete operation. Storage credentials are server-only.

## Required server environment

Configure these on the **backend deployment only**:

- \`SUPABASE_URL\`: the Supabase project URL (HTTPS).
- \`SUPABASE_SERVICE_ROLE_KEY\`: the server-only service-role/secret key. Never
  put it in Vite variables, frontend code, GitHub, or browser requests.
- \`SUPABASE_DOCUMENTS_BUCKET\`: \`cura-medical-documents\` (default).
- \`MEDICAL_DOCUMENT_MAX_BYTES\`: optional limit; hard-capped at 10 MiB.

Create the bucket in Supabase Dashboard > Storage:

- Name: \`cura-medical-documents\`
- Public: **off** (private bucket)
- File size limit: 10 MiB
- Allowed MIME types: \`application/pdf\`, \`text/plain\`, \`text/csv\`,
  \`text/tab-separated-values\`, \`application/json\`, \`application/xml\`,
  DOCX, XLSX, PNG, and JPEG.

Do not create public read policies. The backend uses its server-only key and
performs the Cura Mind profile-ownership check before generating a 60-second
signed download link. Do not expose or log the service key.

## API

- \`POST /api/v1/medical-documents\` — multipart form: \`patient_profile_id\`,
  optional \`document_type\`, and \`file\`.
- \`GET /api/v1/medical-documents?patient_profile_id=...\` — list owned files.
- \`POST /api/v1/medical-documents/{id}/download-link\` — create a 60-second
  private download link.
- \`DELETE /api/v1/medical-documents/{id}\` — remove the object and soft-delete
  its metadata row.

The original filename is stored as metadata, but is not used in the Storage
object path. The API calculates SHA-256 and checks file extension/content
signatures for supported formats. Guest accounts are not allowed to store
medical documents.

## Explicit limitations

This release stores original bytes only. It does **not** perform malware
scanning, OCR, PDF/DOCX/XLSX extraction, waveform decoding, clinical parsing,
or automatic OMNI ingestion. The document stays in \`pending\` status and
must be reviewed. The File Intelligence workspace includes an explicit opt-in checkbox for storing originals against the active patient profile when the private bucket is reachable. Existing text/table extraction remains browser-local.
Do not upload identifiable patient information until the bucket and backend
secrets are configured, access is verified, and the deployment's privacy and
retention requirements have been reviewed. Use synthetic or de-identified
test files for initial validation.

No production bucket, database migration, secret, or deployment is changed by
this code change.
