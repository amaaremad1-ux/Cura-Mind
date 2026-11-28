/**
 * DICOM volumetric simulation engine.
 * Procedural axial slices + Grad-CAM style heat overlay - demo only.
 */
export function dicomSlicesFor(seed = 7, count = 24) {
  let s = (seed >>> 0) || 7;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const cx = 0.5 + (rnd() - 0.5) * 0.1; const cy = 0.5 + (rnd() - 0.5) * 0.1;
  return Array.from({ length: count }, (_, i) => {
    const t = i / Math.max(1, count - 1);
    const body = 0.34 + Math.sin(t * Math.PI) * 0.1;
    const phantomIntensity = Math.round(Math.exp(-Math.pow((t - 0.52) / 0.09, 2)) * 100);
    const heat = [];
    for (let k = 0; k < 5; k += 1) heat.push({ dx: (rnd() - 0.5) * 0.22, dy: (rnd() - 0.5) * 0.22, r: 0.05 + rnd() * 0.07, a: 0.25 + rnd() * 0.5 });
    return { i, t, cx, cy, bodyR: body, phantomIntensity, heat };
  });
}
export function dicomMethod() { return 'Procedural synthetic phantom only; no patient image, DICOM data, AI analysis, or clinical finding is present.'; }
