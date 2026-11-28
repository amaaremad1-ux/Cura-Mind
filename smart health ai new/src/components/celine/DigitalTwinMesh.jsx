/**
 * DigitalTwinMesh — an interactive, auto-rotating point-cloud body used as a
 * visual index of where the app's own demo signals currently sit.
 *
 * What it is:     a procedural cloud of ~2 100 points sampled from simple
 *                 geometric segments (head, torso, pelvis, limbs). Six organ
 *                 anchor volumes tint the points near them using the
 *                 transparent rules in `lib/celine/twinMeshModel.js`.
 * What it is NOT: medical imaging, an anatomical model, a segmentation, or a
 *                 diagnosis. Every highlight lists the exact inputs that
 *                 produced it, and organs without supporting data are shown
 *                 as "Insufficient evidence" rather than guessed.
 *
 * Rendering is plain Canvas 2D with painter's-algorithm depth sorting; the
 * cloud spins on its own and can be dragged. Reduced-motion visitors get one
 * static frame instead of an animation loop.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildBodyCloud,
  organWeightsFor,
  assessOrganSignals,
} from '../../lib/celineClinicalEngine.js';

const FOCAL = 3.4;
const TAU = Math.PI * 2;

/**
 * @param {object} props
 * @param {object} [props.profile]  active profile
 * @param {object} [props.snapshot] buildProfileHealthSnapshot() result
 * @param {object} [props.live]     liveReadingFor() result
 * @param {number} [props.height]   canvas CSS height in px
 * @param {string} [props.subjectLabel]
 */
export default function DigitalTwinMesh({
  profile = null,
  snapshot = null,
  live = null,
  height = 380,
  subjectLabel = null,
}) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const viewRef = useRef({ yaw: 0.6, pitch: 0.06, dragging: false, lastX: 0, lastY: 0 });
  const sizeRef = useRef({ w: 320, h: height, dpr: 1 });
  const [hovered, setHovered] = useState(null);
  const [reducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const cloud = useMemo(() => buildBodyCloud(2100), []);
  const weights = useMemo(() => organWeightsFor(cloud), [cloud]);
  const assessment = useMemo(
    () => assessOrganSignals({ profile, snapshot, live }),
    [profile, snapshot, live],
  );
  const organs = assessment.organs;

  /* The frame loop reads mutable snapshots so it never has to be rebuilt — a
     new live reading or a hover change cannot restart the animation. */
  const organsRef = useRef(organs);
  const weightsRef = useRef(weights);
  const hoveredRef = useRef(null);
  useEffect(() => {
    organsRef.current = organs;
  }, [organs]);
  useEffect(() => {
    weightsRef.current = weights;
  }, [weights]);
  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  const draw = useCallback(
    (timeSec) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const { w, h, dpr } = sizeRef.current;
      const view = viewRef.current;
      const list = organsRef.current;
      const wmap = weightsRef.current;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const scale = Math.min(w * 0.42, h * 0.46);
      const cx = w / 2;
      const cy = h / 2 + scale * 0.02;
      const cosY = Math.cos(view.yaw);
      const sinY = Math.sin(view.yaw);
      const cosP = Math.cos(view.pitch);
      const sinP = Math.sin(view.pitch);

      const projected = new Array(cloud.length);
      for (let i = 0; i < cloud.length; i += 1) {
        const p = cloud[i];
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.x * sinY + p.z * cosY;
        const y2 = p.y * cosP - z1 * sinP;
        const z2 = p.y * sinP + z1 * cosP;
        const persp = FOCAL / (FOCAL + z2);
        projected[i] = {
          x: cx + x1 * scale * persp,
          y: cy - y2 * scale * persp,
          z: z2,
          r: Math.max(0.5, 1.5 * persp),
          a: 0.32 + 0.5 * persp,
          i,
        };
      }
      projected.sort((a, b) => b.z - a.z); // far points first

      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 2.2);
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < projected.length; k += 1) {
        const q = projected[k];
        const wm = wmap[q.i];
        let r = 120;
        let g = 200;
        let b = 225;
        let boost = 0;
        for (const o of list) {
          const weight = wm[o.id];
          if (weight <= 0) continue;
          const strength = weight * (0.35 + 0.65 * o.intensity);
          if (strength > boost) {
            boost = strength;
            r = o.color[0];
            g = o.color[1];
            b = o.color[2];
          }
        }
        const alpha = Math.min(1, q.a * (0.75 + boost * (0.6 + pulse * 0.5)));
        ctx.fillStyle = `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r * (1 + boost * 0.9), 0, TAU);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';

      /* Organ anchor rings — dashed when they sit behind the body. */
      ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const o of list) {
        const c = o.center;
        const x1 = c.x * cosY - c.z * sinY;
        const z1 = c.x * sinY + c.z * cosY;
        const y2 = c.y * cosP - z1 * sinP;
        const z2 = c.y * sinP + z1 * cosP;
        const persp = FOCAL / (FOCAL + z2);
        const sx = cx + x1 * scale * persp;
        const sy = cy - y2 * scale * persp;
        const rr = Math.max(6, o.radius * scale * persp);
        const front = z2 < 0.15;
        const isHot = hoveredRef.current === o.id;
        ctx.beginPath();
        ctx.arc(sx, sy, rr, 0, TAU);
        ctx.strokeStyle = `rgba(${o.color[0]}, ${o.color[1]}, ${o.color[2]}, ${
          (front ? 0.5 : 0.2) + (isHot ? 0.35 : 0)
        })`;
        ctx.lineWidth = isHot ? 1.8 : 1;
        ctx.setLineDash(front ? [] : [3, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        if (o.score != null && (front || isHot)) {
          ctx.fillStyle = `rgba(${o.color[0]}, ${o.color[1]}, ${o.color[2]}, 0.95)`;
          ctx.fillText(`${o.label} ${o.score}`, sx, sy - rr - 4);
        }
      }
    },
    [cloud],
  );

  /* Sizing ----------------------------------------------------------- */
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return undefined;
    const apply = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(160, Math.round(rect.width));
      const h = Math.max(160, height);
      sizeRef.current = { w, h, dpr };
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      draw(performance.now() / 1000);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [draw, height]);

  /* Animation loop --------------------------------------------------- */
  useEffect(() => {
    if (reducedMotion) {
      draw(0);
      return undefined;
    }
    let raf = 0;
    let last = performance.now();
    const step = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!viewRef.current.dragging) viewRef.current.yaw += dt * 0.42;
      draw(t / 1000);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const onVis = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(step);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [draw, reducedMotion]);

  /* Drag to inspect -------------------------------------------------- */
  const onPointerDown = (e) => {
    viewRef.current.dragging = true;
    viewRef.current.lastX = e.clientX;
    viewRef.current.lastY = e.clientY;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    const v = viewRef.current;
    if (!v.dragging) return;
    v.yaw += (e.clientX - v.lastX) * 0.008;
    v.pitch = Math.max(-0.7, Math.min(0.7, v.pitch + (e.clientY - v.lastY) * 0.005));
    v.lastX = e.clientX;
    v.lastY = e.clientY;
  };
  const endDrag = () => {
    viewRef.current.dragging = false;
  };

  const activeOrgan = organs.find((o) => o.id === hovered) ?? null;

  return (
    <div className="twin-mesh">
      <div className="twin-stage" ref={wrapRef} style={{ height }}>
        <canvas
          ref={canvasRef}
          className="twin-canvas"
          role="img"
          aria-label={`Point-cloud body map for ${subjectLabel ?? profile?.name ?? 'the active profile'}. Organ highlight scores: ${organs
            .map((o) => `${o.label} ${o.score == null ? 'insufficient evidence' : o.score}`)
            .join(', ')}.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={endDrag}
        />
        <span className="twin-hint">Auto-rotating · drag to inspect</span>
      </div>

      <div className="twin-legend">
        {organs.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`twin-organ tone-${o.tone}${hovered === o.id ? ' hot' : ''}`}
            onMouseEnter={() => setHovered(o.id)}
            onMouseLeave={() => setHovered(null)}
            onFocus={() => setHovered(o.id)}
            onBlur={() => setHovered(null)}
            aria-expanded={hovered === o.id}
          >
            <span className="twin-dot" style={{ background: `rgb(${o.color.join(',')})` }} />
            <span className="twin-organ-name">{o.label}</span>
            <span className="twin-organ-score">{o.score == null ? 'n/a' : `${o.score}/100`}</span>
            <span className="twin-organ-band">{o.band}</span>
          </button>
        ))}
      </div>

      {activeOrgan ? (
        <div className="twin-detail" role="status">
          <strong>{activeOrgan.label} — inputs used</strong>
          <ul>
            {activeOrgan.inputs.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="celine-note">
        {assessment.method} This mesh is a schematic point cloud — not imaging, not anatomy. The
        scores are demo heuristics: research observation only, requires professional
        interpretation.
      </p>
    </div>
  );
}
