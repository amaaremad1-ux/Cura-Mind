import { useRef } from 'react';
/** SpatialParallax: subtle multi-layer 3D tilt on hover. */
export default function SpatialParallax({ children, max = 7, className = '' }) {
  const ref = useRef(null);
  const move = (e) => {
    const el = ref.current; if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
    const py = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
    el.style.transform = 'perspective(900px) rotateX(' + (-py * max).toFixed(2) + 'deg) rotateY(' + (px * max).toFixed(2) + 'deg) translateZ(0)';
  };
  const leave = () => { const el = ref.current; if (el) el.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)'; };
  return (<div ref={ref} className={'spatial-tilt ' + className} onMouseMove={move} onMouseLeave={leave}>{children}</div>);
}
