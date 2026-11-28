import { useEffect, useState } from 'react';
const KEY = 'celine-os-layout-v1';
/** useModularLayout: persisted order + size for draggable module cards. */
export function defaultLayout(ids) { return ids.map((id, i) => ({ id, order: i, span: id === 'twin' ? 2 : 1 })); }
export default function useModularLayout(ids) {
  const [layout, setLayout] = useState(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) { const p = JSON.parse(raw); if (Array.isArray(p) && p.length) return p; } } catch { /* noop */ }
    return defaultLayout(ids);
  });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(layout)); } catch { /* noop */ } }, [layout]);
  const move = (id, dir) => setLayout((l) => { const s = [...l].sort((a, b) => a.order - b.order); const i = s.findIndex((x) => x.id === id); const j = i + dir; if (i < 0 || j < 0 || j >= s.length) return l; const t = s[i]; s[i] = s[j]; s[j] = t; return s.map((x, k) => ({ ...x, order: k })); });
  const resize = (id) => setLayout((l) => l.map((x) => (x.id === id ? { ...x, span: x.span === 2 ? 1 : 2 } : x)));
  const reset = () => setLayout(defaultLayout(ids));
  const ordered = [...layout].filter((x) => ids.includes(x.id)).sort((a, b) => a.order - b.order);
  ids.forEach((id) => { if (!ordered.some((x) => x.id === id)) ordered.push({ id, order: ordered.length, span: 1 }); });
  return { ordered, move, resize, reset };
}
