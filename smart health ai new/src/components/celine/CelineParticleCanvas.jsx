import { useEffect, useRef } from 'react';
import { subscribeTraumaMode, isTraumaMode } from '../../lib/traumaModeStore.js';
/**
 * CelineParticleCanvas - auto-moving ambient particle field (z-0).
 * Rapid smooth self-motion: glowing telemetry lines, wave streams,
 * connected neural nodes. No cursor required. Trauma shifts teal to red.
 */
const CLIN = [[34, 211, 238], [45, 212, 191], [96, 165, 250]];
const EMRG = [[248, 113, 113], [251, 191, 36], [249, 115, 22]];
const lerp = (a, b, t) => a + (b - a) * t;
const mixC = (i, t) => { const a = CLIN[i % 3]; const b = EMRG[i % 3]; return [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))]; };
const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
function sprite(color) { const s = document.createElement('canvas'); s.width = 64; s.height = 64; const x = s.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, rgba(color, 0.95)); g.addColorStop(0.35, rgba(color, 0.4)); g.addColorStop(1, rgba(color, 0)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return s; }
export default function CelineParticleCanvas() {
  const wrapRef = useRef(null); const cvRef = useRef(null);
  useEffect(() => {
    const wrap = wrapRef.current; const cv = cvRef.current; if (!wrap || !cv) return undefined;
    const ctx = cv.getContext('2d'); if (!ctx) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = mq.matches; let W = 0; let H = 0; let raf = 0; let run = false;
    let last = 0; let t = 0; let mix = isTraumaMode() ? 1 : 0; let target = mix;
    let sprites = CLIN.map((c) => sprite(c)); let smix = -1;
    let pts = [];
    const sr = (i) => { let h = (i + 1) * 2654435761; h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
    const build = () => { const n = Math.max(30, Math.min(90, Math.round((W * H) / 15000))); pts = Array.from({ length: n }, (_, i) => ({ x: sr(i * 3 + 1) * W, y: sr(i * 3 + 2) * H, vx: (sr(i * 3 + 3) - 0.5) * 64, vy: (sr(i * 3 + 4) - 0.5) * 42, r: 1.1 + sr(i * 3 + 5) * 2.4, c: i % 3, ph: sr(i * 3 + 6) * 6.28 })); };
    const resize = () => { const r = wrap.getBoundingClientRect(); const dpr = Math.min(1.5, window.devicePixelRatio || 1); W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(Math.min(window.innerHeight || 600, r.height))); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); build(); place(); if (reduced) once(); };
    const place = () => { const r = wrap.getBoundingClientRect(); const off = r.top < 0 ? Math.min(-r.top, Math.max(0, r.height - H)) : 0; cv.style.transform = off ? 'translate3d(0,' + Math.round(off) + 'px,0)' : 'none'; };
    const waves = () => { for (let k = 0; k < 3; k += 1) { const c = mixC(k, mix); const by = H * (0.28 + 0.22 * k); const amp = 16 + k * 9; const sp = 0.9 + k * 0.4; ctx.beginPath(); for (let x = 0; x <= W; x += 6) { const y = by + Math.sin(x * 0.008 + t * sp + k * 1.7) * amp + Math.sin(x * 0.021 - t * sp * 0.6) * amp * 0.35; if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.strokeStyle = rgba(c, 0.2); ctx.lineWidth = 1.4; ctx.stroke(); } };
    const links = () => { const md = 120; const c = mixC(0, mix); ctx.lineWidth = 0.7; for (let i = 0; i < pts.length; i += 1) { const p = pts[i]; for (let j = i + 1; j < pts.length; j += 1) { const q = pts[j]; const dx = q.x - p.x; const dy = q.y - p.y; const d2 = dx * dx + dy * dy; if (d2 > md * md) continue; ctx.strokeStyle = rgba(c, (1 - Math.sqrt(d2) / md) * 0.3); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); } } };
    const dots = () => { if (Math.abs(mix - smix) > 0.02) { sprites = [0, 1, 2].map((i) => sprite(mixC(i, mix))); smix = mix; } ctx.globalCompositeOperation = 'lighter'; for (const p of pts) { const pu = 0.75 + 0.25 * Math.sin(t * 2.1 + p.ph); const s = p.r * 9 * pu; ctx.globalAlpha = 0.5 + 0.3 * pu; ctx.drawImage(sprites[p.c], p.x - s / 2, p.y - s / 2, s, s); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
    function once() { ctx.clearRect(0, 0, W, H); waves(); links(); dots(); }
    const frame = (ts) => { if (!run) return; const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; t += dt; mix += (target - mix) * Math.min(1, dt * 5); place(); for (const p of pts) { p.x += p.vx * dt; p.y += p.vy * dt + Math.sin(t * 0.8 + p.ph) * 6 * dt; if (p.x < -24) p.x = W + 24; if (p.x > W + 24) p.x = -24; if (p.y < -24) p.y = H + 24; if (p.y > H + 24) p.y = -24; } once(); raf = window.requestAnimationFrame(frame); };
    const start = () => { if (run || reduced) { once(); return; } run = true; last = performance.now(); raf = window.requestAnimationFrame(frame); };
    const stop = () => { run = false; if (raf) window.cancelAnimationFrame(raf); raf = 0; };
    const un = subscribeTraumaMode(() => { target = isTraumaMode() ? 1 : 0; if (reduced) { mix = target; once(); } });
    const ob = new ResizeObserver(resize); ob.observe(wrap);
    const vis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('resize', resize); window.addEventListener('scroll', place, { passive: true, capture: true });
    const mc = (e) => { reduced = e.matches; if (reduced) stop(); else start(); };
    if (mq.addEventListener) mq.addEventListener('change', mc);
    resize(); start();
    return () => { un(); ob.disconnect(); document.removeEventListener('visibilitychange', vis); window.removeEventListener('resize', resize); window.removeEventListener('scroll', place); if (mq.removeEventListener) mq.removeEventListener('change', mc); stop(); };
  }, []);
  return (<div ref={wrapRef} className="celine-bg" aria-hidden="true"><canvas ref={cvRef} className="celine-bg-canvas" /></div>);
}
