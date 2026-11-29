import { requestJson, requestMultipart } from './httpClient.js';

export function getMedicalDocumentStorageStatus() {
  return requestJson('/api/v1/medical-documents/storage-status');
}

export function uploadMedicalDocument(file, patientProfileId, documentType = 'research_document') {
  if (!(file instanceof File)) throw new TypeError('A File object is required.');
  if (!patientProfileId) throw new Error('Select an active patient profile before storing the original.');
  const body = new FormData();
  body.append('patient_profile_id', String(patientProfileId));
  body.append('document_type', documentType);
  body.append('file', file, file.name);
  return requestMultipart('/api/v1/medical-documents', body);
}
