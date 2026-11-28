/**
 * Organ zoom route: whole-body -> organ -> tissue -> helix.
 * Pure view-model: stage ids, camera hints and captions.
 */
export const ORGAN_ZOOM_STAGES = [
  { id: 'body', label: 'Whole body', caption: 'Point-cloud twin: organ anchors tinted by demo rules.' },
  { id: 'organ', label: 'Organ', caption: 'Targeted organ volume: schematic glow, not anatomy.' },
  { id: 'tissue', label: 'Tissue', caption: 'Cellular lattice: illustrative cell field.' },
  { id: 'helix', label: 'DNA helix', caption: 'Somatic helix visualizer: schematic base pairs.' },
];
export const ZOOM_ORGANS = [
  { id: 'kidneys', label: 'Kidney', color: [45, 212, 191] },
  { id: 'liver', label: 'Liver', color: [251, 191, 36] },
  { id: 'heart', label: 'Heart', color: [248, 113, 113] },
];
