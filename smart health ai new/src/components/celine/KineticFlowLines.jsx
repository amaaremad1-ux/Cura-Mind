import { useEffect, useRef, useState } from 'react';
/** KineticFlowLines: glowing particle paths along connector lines. */
export default function KineticFlowLines({ active = true, accent = '34,211,238' }) {
  const ref = useRef(null); const [hot, setHot] = useState(false);
  const hotRef = useRef(false);
  hotRef.current = hot;
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const ctx = el.getContext('2d'); if (!ctx) return undefined;
    let raf = 0; let t = 0; let last = performance.now(); let run = true;
    const resize = () => { const r = el.parentElement.getBoundingClientRect(); const d = Math.min(1.5, window.devicePixelRatio || 1); el.width = Math.max(1, Math.round(r.width * d)); el.height = Math.max(1, Math.round(64 * d)); el.style.width = '100%'; el.style.height = '64px'; ctx.setTransform(d, 0, 0, d, 0, 0); };
    resize(); window.addEventListener('resize', resize);
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) run = false;
    const frame = (ts) => { if (!run) return; const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts; const boosted = hotRef.current; t += dt * (boosted ? 2.2 : 1); const W = el.width / (Math.min(1.5, window.devicePixelRatio || 1)); const H = 64; ctx.clearRect(0, 0, W, H); const lines = [0.3, 0.55, 0.8]; lines.forEach((fy, li) => { const y = H * fy; ctx.strokeStyle = 'rgba(' + accent + ',' + (boosted ? 0.5 : 0.28) + ')'; ctx.lineWidth = boosted ? 1.8 : 1.2; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); for (let k = 0; k < 4; k += 1) { const x = ((t * (90 + li * 30) + k * (W / 4)) % (W + 40)) - 20; const g = ctx.createRadialGradient(x, y, 0, x, y, 10); g.addColorStop(0, 'rgba(' + accent + ',0.95)'); g.addColorStop(1, 'rgba(' + accent + ',0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 10, 0, 6.283); ctx.fill(); } }); raf = window.requestAnimationFrame(frame); };
    raf = window.requestAnimationFrame(frame);
    const vis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; run = false; } else if (!mq.matches) { run = true; last = performance.now(); raf = window.requestAnimationFrame(frame); } };
    document.addEventListener('visibilitychange', vis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', vis); };
  }, [accent, active]);
  if (!active) return null;
  return (<div className="kinetic-flow" onMouseEnter={() => setHot(true)} onMouseLeave={() => setHot(false)}><canvas ref={ref} aria-hidden="true" /><span className="kinetic-cap">{hot ? 'live stream boosted' : 'live data stream - hover to boost'}</span></div>);
}
