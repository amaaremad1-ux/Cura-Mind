export const TRANSITION_PACKET_SCHEMA_VERSION = '1.0.0';
export const PACKET_STATUS = Object.freeze({ DRAFT: 'draft', READY_FOR_REVIEW: 'ready_for_review', IN_REVIEW: 'in_review', APPROVED: 'approved', REJECTED: 'rejected', SUPERSEDED: 'superseded' });
export const INFORMATION_TYPE = Object.freeze({ OBSERVED: 'observed', CALCULATED: 'calculated', PREDICTED: 'predicted', AI_GENERATED: 'ai_generated', SIMULATED: 'simulated', UNVERIFIED: 'unverified' });
export const REVIEW_STATUS = Object.freeze({ NOT_REQUESTED: 'not_requested', REQUESTED: 'requested', IN_PROGRESS: 'in_progress', APPROVED: 'approved', REJECTED: 'rejected', NEEDS_CLARIFICATION: 'needs_clarification' });


function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}
function requireFields(input, fields) {
  const missing = [];
  for (const field of fields) {
    if (input[field] == null || input[field] === '') missing.push(field);
  }
  return missing;
}

export function createTransitionPacket(input = {}) {
  const errors = [];
  const required = ['packetId', 'systemId', 'patientReference', 'purpose'];
  const missing = requireFields(input, required);
  if (missing.length) errors.push(`Missing required fields: ${missing.join(', ')}`);
  if (!text(input.packetId)) errors.push('Packet ID is required');
  if (!text(input.systemId)) errors.push('System ID is required');
  if (!text(input.patientReference)) errors.push('Patient reference is required');
  if (!text(input.purpose)) errors.push('Purpose is required');
  const status = Object.values(PACKET_STATUS).includes(input.status) ? input.status : PACKET_STATUS.DRAFT;
  if (errors.length) return { valid: false, errors, packet: null };
  return {
    valid: true, errors: [],
    packet: {
      schemaVersion: TRANSITION_PACKET_SCHEMA_VERSION,
      packetId: text(input.packetId), systemId: text(input.systemId),
      patientReference: text(input.patientReference), purpose: text(input.purpose),
      createdAt: input.createdAt || new Date().toISOString(),
      updatedAt: input.updatedAt || new Date().toISOString(), status,
      informationTypes: Array.isArray(input.informationTypes) ? [...new Set(input.informationTypes)] : [INFORMATION_TYPE.OBSERVED],
      sections: Array.isArray(input.sections) ? [...input.sections] : [],
      missingInformation: Array.isArray(input.missingInformation) ? [...input.missingInformation] : [],
      conflicts: Array.isArray(input.conflicts) ? [...input.conflicts] : [],
      aiContent: input.aiContent && typeof input.aiContent === 'object' ? { ...input.aiContent, disclosed: true } : { present: false, disclosed: false, items: [] },
      review: input.review && typeof input.review === 'object' ? { status: Object.values(REVIEW_STATUS).includes(input.review.status) ? input.review.status : REVIEW_STATUS.NOT_REQUESTED, reviewerId: text(input.review.reviewerId), reviewerName: text(input.review.reviewerName), decision: text(input.review.decision), decisionAt: text(input.review.decisionAt), notes: text(input.review.notes), requestedAt: text(input.review.requestedAt) } : { status: REVIEW_STATUS.NOT_REQUESTED, reviewerId: null, reviewerName: null, decision: null, decisionAt: null, notes: null, requestedAt: null },
      provenance: input.provenance && typeof input.provenance === 'object' ? { sourceSystem: text(input.provenance.sourceSystem) || 'cura-mind', sourceRecords: Array.isArray(input.provenance.sourceRecords) ? [...input.provenance.sourceRecords] : [], extractedAt: text(input.provenance.extractedAt), extractionMethod: text(input.provenance.extractionMethod), dataSnapshotHash: text(input.provenance.dataSnapshotHash) } : { sourceSystem: 'cura-mind', sourceRecords: [], extractedAt: null, extractionMethod: null, dataSnapshotHash: null },
      disclosures: { containsAiGeneratedContent: Boolean(input.aiContent && input.aiContent.present === true), containsSimulatedData: Boolean(input.informationTypes && input.informationTypes.includes(INFORMATION_TYPE.SIMULATED)), containsPredictions: Boolean(input.informationTypes && input.informationTypes.includes(INFORMATION_TYPE.PREDICTED)), researchUseOnly: input.researchUseOnly !== false, notForClinicalDecision: true },
      auditTrail: Array.isArray(input.auditTrail) ? [...input.auditTrail] : [],
    },
  };
}


export function addSection(packet, section) {
  if (!packet || !packet.packet) return null;
  const errors = [];
  if (!text(section.title)) errors.push('Section title is required');
  if (!Array.isArray(section.items) || section.items.length === 0) errors.push('Section must contain at least one item');
  if (!text(section.sourceAttribution)) errors.push('Source attribution is required');
  if (errors.length) return { valid: false, errors, packet };
  const next = { ...packet, packet: { ...packet.packet, sections: [...(packet.packet.sections || []), { id: section.id || `section-${Date.now().toString(36)}`, title: text(section.title), items: section.items.map((item, idx) => ({ id: item.id || `item-${idx}-${Date.now().toString(36)}`, label: text(item.label) || 'Untitled item', value: item.value ?? null, unit: text(item.unit), informationType: Object.values(INFORMATION_TYPE).includes(item.informationType) ? item.informationType : INFORMATION_TYPE.OBSERVED, sourceAttribution: text(item.sourceAttribution) || text(section.sourceAttribution), verified: Boolean(item.verified), limitation: text(item.limitation), confidence: item.confidence != null ? Number(item.confidence) : null, })), sourceAttribution: text(section.sourceAttribution), generatedAt: section.generatedAt || new Date().toISOString(), }], updatedAt: new Date().toISOString(), } };
  return { valid: true, errors: [], packet: next };
}


export function flagMissingInformation(packet, gap) {
  if (!packet || !packet.packet) return null;
  const errors = [];
  if (!text(gap.field)) errors.push('Missing field name is required');
  if (!text(gap.description)) errors.push('Gap description is required');
  if (errors.length) return { valid: false, errors, packet };
  const next = { ...packet, packet: { ...packet.packet, missingInformation: [...(packet.packet.missingInformation || []), { id: `gap-${Date.now().toString(36)}`, field: text(gap.field), description: text(gap.description), domain: text(gap.domain), severity: gap.severity || 'moderate', impact: text(gap.impact), identifiedAt: new Date().toISOString(), resolved: false }], updatedAt: new Date().toISOString(), } };
  return { valid: true, errors: [], packet: next };
}

export function flagConflict(packet, conflict) {
  if (!packet || !packet.packet) return null;
  const errors = [];
  if (!text(conflict.field)) errors.push('Conflicting field name is required');
  if (!text(conflict.description)) errors.push('Conflict description is required');
  if (errors.length) return { valid: false, errors, packet };
  const next = { ...packet, packet: { ...packet.packet, conflicts: [...(packet.packet.conflicts || []), { id: `conflict-${Date.now().toString(36)}`, field: text(conflict.field), description: text(conflict.description), sources: Array.isArray(conflict.sources) ? [...conflict.sources] : [], values: conflict.values ?? null, severity: conflict.severity || 'moderate', identifiedAt: new Date().toISOString(), resolved: false, resolution: null }], updatedAt: new Date().toISOString(), } };
  return { valid: true, errors: [], packet: next };
}

export function addAiContent(packet, aiContent) {
  if (!packet || !packet.packet) return null;
  const errors = [];
  if (!text(aiContent.itemId)) errors.push('AI content item ID is required');
  if (!text(aiContent.content)) errors.push('AI content text is required');
  if (!text(aiContent.modelId)) errors.push('Generating model ID is required');
  if (errors.length) return { valid: false, errors, packet };
  const next = { ...packet, packet: { ...packet.packet, aiContent: { present: true, disclosed: true, items: [...(packet.packet.aiContent?.items || []), { id: text(aiContent.itemId), content: text(aiContent.content), modelId: text(aiContent.modelId), modelVersion: text(aiContent.modelVersion), generatedAt: aiContent.generatedAt || new Date().toISOString(), requiresHumanReview: true, limitation: text(aiContent.limitation) || 'AI-generated content requires human review before clinical use.', }] }, disclosures: { ...packet.packet.disclosures, containsAiGeneratedContent: true }, updatedAt: new Date().toISOString(), } };
  return { valid: true, errors: [], packet: next };
}

export function requestReview(packet, reviewRequest) {
  if (!packet || !packet.packet) return null;
  const errors = [];
  if (!text(reviewRequest.reviewerId)) errors.push('Reviewer ID is required');
  if (errors.length) return { valid: false, errors, packet };
  const next = { ...packet, packet: { ...packet.packet, status: PACKET_STATUS.READY_FOR_REVIEW, review: { ...packet.packet.review, status: REVIEW_STATUS.REQUESTED, reviewerId: text(reviewRequest.reviewerId), reviewerName: text(reviewRequest.reviewerName), requestedAt: new Date().toISOString(), notes: text(reviewRequest.notes), }, updatedAt: new Date().toISOString(), } };
  return { valid: true, errors: [], packet: next };
}

export function recordReviewDecision(packet, decision) {
  if (!packet || !packet.packet) return null;
  const errors = [];
  if (!Object.values(REVIEW_STATUS).includes(decision.status)) errors.push('Invalid review status');
  if (!text(decision.reviewerId)) errors.push('Reviewer ID is required');
  if (errors.length) return { valid: false, errors, packet };
  const statusMap = { [REVIEW_STATUS.APPROVED]: PACKET_STATUS.APPROVED, [REVIEW_STATUS.REJECTED]: PACKET_STATUS.REJECTED, [REVIEW_STATUS.NEEDS_CLARIFICATION]: PACKET_STATUS.DRAFT };
  const next = { ...packet, packet: { ...packet.packet, status: statusMap[decision.status] || PACKET_STATUS.DRAFT, review: { ...packet.packet.review, status: decision.status, reviewerId: text(decision.reviewerId), reviewerName: text(decision.reviewerName), decision: text(decision.decision), decisionAt: new Date().toISOString(), notes: text(decision.notes), }, updatedAt: new Date().toISOString(), auditTrail: [...(packet.packet.auditTrail || []), { action: 'transition_packet.review_decision', timestamp: new Date().toISOString(), reviewerId: text(decision.reviewerId), decision: decision.status, notes: text(decision.notes), }], } };
  return { valid: true, errors: [], packet: next };
}

export function summarizePacket(packet) {
  if (!packet || !packet.packet) return null;
  const p = packet.packet;
  return { packetId: p.packetId, status: p.status, informationTypes: p.informationTypes, sectionCount: p.sections ? p.sections.length : 0, missingInformationCount: p.missingInformation ? p.missingInformation.length : 0, conflictCount: p.conflicts ? p.conflicts.length : 0, containsAiGeneratedContent: p.disclosures?.containsAiGeneratedContent || false, containsSimulatedData: p.disclosures?.containsSimulatedData || false, containsPredictions: p.disclosures?.containsPredictions || false, researchUseOnly: p.disclosures?.researchUseOnly !== false, notForClinicalDecision: p.disclosures?.notForClinicalDecision !== false, review: p.review, createdAt: p.createdAt, updatedAt: p.updatedAt, };
}

export function exportPacket(packet) {
  if (!packet || !packet.packet) return null;
  return { format: 'cura-mind-transition-packet-v1', exportedAt: new Date().toISOString(), packet: packet.packet, summary: summarizePacket(packet), };
}
