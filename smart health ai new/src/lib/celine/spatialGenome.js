/**
 * Spatial genome canvas - deterministic demo variant map.
 * Teaching illustration of SNP highlights linked to sepsis/renal text.
 */
export const GENOME_VARIANTS = [
  { gene: 'TLR4', rs: 'rs4986790', chr: '9', x: 8, y: 22, link: 'Sepsis', note: 'Innate pathogen sensing teaching link.' },
  { gene: 'TNF', rs: 'rs1800629', chr: '6', x: 22, y: 38, link: 'Sepsis', note: 'Cytokine response teaching link.' },
  { gene: 'IL6', rs: 'rs1800795', chr: '7', x: 36, y: 30, link: 'Sepsis', note: 'Inflammatory cascade teaching link.' },
  { gene: 'NOD2', rs: 'rs2066844', chr: '16', x: 50, y: 46, link: 'Sepsis', note: 'Bacterial recognition teaching link.' },
  { gene: 'MYD88', rs: 'rs7744', chr: '3', x: 63, y: 28, link: 'Sepsis', note: 'TLR signalling teaching link.' },
  { gene: 'UMOD', rs: 'rs12917707', chr: '16', x: 74, y: 52, link: 'Renal', note: 'Tubular function teaching link.' },
  { gene: 'APOL1', rs: 'rs73885319', chr: '22', x: 86, y: 36, link: 'Renal', note: 'Glomerular risk teaching link.' },
  { gene: 'ACE', rs: 'rs4340', chr: '17', x: 93, y: 60, link: 'Renal', note: 'Hemodynamic teaching link.' },
];
export const CHROMOSOMES = Array.from({ length: 22 }, (_, i) => ({ n: i + 1, len: 248 - i * 7 }));
export function genomeSummary() { return { sepsis: GENOME_VARIANTS.filter((v) => v.link === 'Sepsis').length, renal: GENOME_VARIANTS.filter((v) => v.link === 'Renal').length, total: GENOME_VARIANTS.length, method: 'Illustrative variant positions - research prototype.' }; }
