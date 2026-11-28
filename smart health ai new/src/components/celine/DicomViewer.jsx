import { useEffect, useMemo, useRef, useState } from 'react';
import { Panel, Badge } from '../ui/index.js';
import { dicomSlicesFor, dicomMethod } from '../../lib/celine/dicomSim.js';
/** Procedural phantom visualization; it does not display or analyze medical images. */
export default function DicomViewer({ seed = 7 }) {
  const ref = useRef(null); const [slice, setSlice] = useState(12); const [heat, setHeat] = useState(true);
  const slices = useMemo(() => dicomSlicesFor(seed, 24), [seed]);
  const cur = slices[Math.min(slice, slices.length - 1)];
  useEffect(() => {
    const cv = ref.current; if (!cv) return; const ctx = cv.getContext('2d'); if (!ctx) return;
    const S = 220; const d = Math.min(1.5, window.devicePixelRatio || 1);
    cv.width = S * d; cv.height = S * d; cv.style.width = '100%'; cv.style.aspectRatio = '1/1'; ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = '#04070d'; ctx.fillRect(0, 0, S, S);
    ctx.save(); ctx.translate(S / 2, S / 2);
    ctx.strokeStyle = 'rgba(148,163,184,0.5)'; ctx.lineWidth = 1;
    for (let r = cur.bodyR * S; r > 8; r -= 12) { ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.78, 0, 0, 6.283); ctx.stroke(); }
    ctx.fillStyle = 'rgba(34,211,238,0.10)'; ctx.beginPath(); ctx.ellipse(0, 0, cur.bodyR * S, cur.bodyR * S * 0.78, 0, 0, 6.283); ctx.fill();
    if (heat) { cur.heat.forEach((h) => { const g = ctx.createRadialGradient(h.dx * S, h.dy * S, 0, h.dx * S, h.dy * S, h.r * S); const hot = cur.phantomIntensity > 55; g.addColorStop(0, hot ? 'rgba(248,113,113,' + h.a + ')' : 'rgba(251,191,36,' + h.a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.dx * S, h.dy * S, h.r * S, 0, 6.283); ctx.fill(); }); }
    ctx.strokeStyle = 'rgba(34,211,238,0.65)'; ctx.strokeRect(-S / 2 + 4, -S / 2 + 4, S - 8, S - 8);
    ctx.restore();
    ctx.fillStyle = 'rgba(226,232,240,0.85)'; ctx.font = '10px monospace'; ctx.fillText('PHANTOM ' + String(cur.i + 1).padStart(2, '0') + '/24  SYNTHETIC INTENSITY ' + cur.phantomIntensity + '%', 8, S - 8);
  }, [cur, heat]);
  return (
    <Panel title="Synthetic Imaging Phantom (Demo)" subtitle="Procedural slices and illustrative heat overlay; no patient imaging or AI inference" aside={<Badge tone="info">synthetic intensity {cur.phantomIntensity}%</Badge>}>
      <div className="dicom-grid">
        <canvas ref={ref} className="dicom-canvas" role="img" aria-label={'Synthetic phantom slice ' + (cur.i + 1) + ' with illustrative heat; not a medical image'} />
        <div>
          <label className="celine-label">Slice<input type="range" min={0} max={slices.length - 1} value={slice} onChange={(e) => setSlice(Number(e.target.value))} /></label>
          <label className="cf-toggle"><input type="checkbox" checked={heat} onChange={(e) => setHeat(e.target.checked)} /> Illustrative synthetic heat overlay</label>
          <p className="celine-note" style={{ marginTop: 8 }}>{dicomMethod()}</p>
          <p className="celine-note">Procedural phantom: {slices.length} synthetic slices. The displayed intensity is generated for demonstration only. Drag the slider to browse.</p>
        </div>
      </div>
    </Panel>
  );
}
