import { useEffect, useRef, useState } from 'react';
import { ORGAN_ZOOM_STAGES, ZOOM_ORGANS } from '../../lib/celine/organZoom.js';
/** OrganZoom: body -> organ -> tissue -> helix camera journey (Canvas 2D). */
export default function OrganZoom({ live }) {
  const ref = useRef(null);
  const [organ, setOrgan] = useState(ZOOM_ORGANS[0]);
  const [stage, setStage] = useState(0);
  const [depth, setDepth] = useState(0);
  useEffect(() => { setDepth(stage); }, [stage]);
  useEffect(() => {
    const cv = ref.current; if (!cv) return; const ctx = cv.getContext('2d'); if (!ctx) return;
    let raf = 0; let t = 0; let last = 0; const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    const size = () => { const w = cv.parentElement.getBoundingClientRect().width || 300; cv.width = w * d; cv.height = 240 * d; cv.style.width = '100%'; cv.style.height = '240px'; ctx.setTransform(d, 0, 0, d, 0, 0); };
    size(); window.addEventListener('resize', size);
    const hr = Number.isFinite(live?.hr) ? live.hr : 72;
    const frame = (ts) => {
      const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts; t += dt;
      const W = cv.width / d; const H = 240;
      ctx.clearRect(0, 0, W, H);
      const pulse = 0.6 + 0.4 * Math.sin((t * Math.PI * 2 * hr) / 60);
      if (depth < 1) {
        ctx.fillStyle = 'rgba(148,163,184,0.9)'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
        ctx.beginPath(); ctx.arc(W / 2, 84, 20, 0, 6.283); ctx.stroke();
        ctx.strokeRect(W / 2 - 34, 104, 68, 76);
        ctx.fillStyle = 'rgb(' + organ.color[0] + ',' + organ.color[1] + ',' + organ.color[2] + ')';
        ctx.globalAlpha = 0.35 + pulse * 0.5; ctx.beginPath(); ctx.arc(W / 2, 140, 10 + pulse * 4, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(226,232,240,0.8)'; ctx.fillText(organ.label + ' highlighted in body map', W / 2, 200);
      } else if (depth < 2) {
        for (let i = 0; i < 40; i += 1) { const x = (i * 53) % W; const y = 30 + ((i * 37) % 170); const r = 6 + 4 * Math.sin(t * 2 + i); ctx.strokeStyle = 'rgba(' + organ.color.join(',') + ',0.7)'; ctx.beginPath(); ctx.arc(x, y, Math.abs(r), 0, 6.283); ctx.stroke(); }
        ctx.fillStyle = 'rgba(226,232,240,0.85)'; ctx.textAlign = 'center'; ctx.fillText(organ.label + ' tissue lattice (schematic)', W / 2, 224);
      } else {
        ctx.strokeStyle = 'rgba(34,211,238,0.8)'; ctx.lineWidth = 2;
        [-1, 1].forEach((s) => { ctx.beginPath(); for (let y = 10; y < 230; y += 4) { const x = W / 2 + s * 44 + Math.sin(y * 0.09 + t * 1.4 + (s > 0 ? Math.PI : 0)) * 22; if (y === 10) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); });
        ctx.strokeStyle = 'rgba(251,191,36,0.5)'; ctx.lineWidth = 1;
        for (let y = 16; y < 224; y += 12) { const x1 = W / 2 - 44 + Math.sin(y * 0.09 + t * 1.4 + Math.PI) * 22; const x2 = W / 2 + 44 + Math.sin(y * 0.09 + t * 1.4) * 22; ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); }
        ctx.fillStyle = 'rgba(226,232,240,0.85)'; ctx.textAlign = 'center'; ctx.fillText('Somatic DNA helix (schematic base pairs)', W / 2, 224);
      }
      if (!mq.matches) raf = window.requestAnimationFrame(frame);
    };
    if (mq.matches) { last = 0; const fake = { }; frame(16); }
    else { last = performance.now(); raf = window.requestAnimationFrame(frame); }
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', size); };
  }, [depth, organ, live?.hr]);
  return (
    <div className="zoom-stack">
      <canvas ref={ref} className="zoom-canvas" role="img" aria-label={'Organ zoom stage ' + ORGAN_ZOOM_STAGES[Math.round(depth)].label + ' for ' + organ.label} />
      <div className="chip-row" style={{ marginTop: 8 }}>
        {ZOOM_ORGANS.map((o) => (<button key={o.id} type="button" className={'chip' + (o.id === organ.id ? ' chip-on' : '')} onClick={() => { setOrgan(o); setStage(0); }}>{o.label}</button>))}
      </div>
      <label className="celine-label" style={{ marginTop: 8 }}>Micro-zoom<input type="range" min={0} max={2} step={1} value={stage} onChange={(e) => setStage(Number(e.target.value))} aria-label="Organ to genome zoom" /></label>
      <div className="zoom-stages">{ORGAN_ZOOM_STAGES.map((s, i) => (<span key={s.id} className={'zoom-stage' + (i === stage ? ' on' : '')}>{s.label}</span>))}</div>
      <p className="celine-note">{ORGAN_ZOOM_STAGES[stage].caption} Live HR {Math.round(live?.hr ?? 72)} bpm modulates the glow.</p>
    </div>
  );
}
