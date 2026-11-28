/**
 * CommandPalette — Ctrl+K / Cmd+K launcher for the clinical suite.
 *
 * One flat, filterable list of everything the user can jump to: the 13 module
 * tabs, the application routes, the tracked profiles and a few quick actions
 * (Trauma Mode, audit-log entry). Selecting an item runs the same handler the
 * corresponding button would run, so the palette can never put the app in a
 * state the visible controls cannot reach.
 *
 * Rendered through a portal so no ancestor backdrop-filter or transform can
 * trap the fixed overlay.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { navSections } from '../../data/navigation.js';
import { logEvent } from '../../lib/audit.js';
import { toggleTraumaMode, useTraumaMode } from '../../lib/traumaModeStore.js';
import VoiceDictationButton from './VoiceDictationButton.jsx';

/** Searchable spatial deck: everything the suite added beyond the 13 tabs. */
const DECK_INDEX = [
  { id: 'sandbox', label: 'What-If Quantum Sandbox', keywords: 'quantum sandbox what-if branching fab projection' },
  { id: 'replay', label: '4D Temporal Replay', keywords: 'temporal replay timeline scrub history vitals' },
  { id: 'dicom', label: 'Synthetic Imaging Phantom (Demo)', keywords: 'synthetic phantom demo illustrative heat slices volume' },
  { id: 'twin3d', label: '3D Digital Twin + Organ Zoom', keywords: 'digital twin 3d organ tissue helix zoom' },
  { id: 'genome', label: 'Spatial Genome Canvas', keywords: 'genome chromosome snp sepsis renal helix' },
  { id: 'blood', label: 'Hematology + Blood-Gas + Immune', keywords: 'hematology cbc lineage morphology davenport abg vbg crp il6 allergy' },
];

/** Cheap subsequence test: "ew" matches "Early Warning". */
function subsequence(haystack, needle) {
  let i = 0;
  for (let c = 0; c < haystack.length && i < needle.length; c += 1) {
    if (haystack[c] === needle[i]) i += 1;
  }
  return i === needle.length;
}

/** 0 = no match, higher = better. Prefix beats substring beats subsequence. */
function scoreItem(item, q) {
  if (!q) return 1;
  const label = item.label.toLowerCase();
  const group = (item.group ?? '').toLowerCase();
  const keywords = (item.keywords ?? '').toLowerCase();
  if (label.startsWith(q)) return 100;
  if (label.includes(q)) return 70;
  if (keywords.includes(q) || group.includes(q)) return 45;
  if (subsequence(label.replace(/[^a-z0-9]/g, ''), q.replace(/[^a-z0-9]/g, ''))) return 20;
  return 0;
}

/** Flat route list. The navigation data contains a couple of destinations
 * twice (they are grouped under different headings), so dedupe by path — a
 * duplicated key would make React drop one of the rows. */
const ROUTE_ITEMS = (() => {
  const seen = new Set();
  const items = [];
  for (const section of navSections) {
    for (const it of section.items ?? []) {
      if (!it?.to || seen.has(it.to)) continue;
      seen.add(it.to);
      items.push({
        id: `route:${it.to}`,
        kind: 'route',
        group: section.section,
        label: it.label,
        to: it.to,
        keywords: `${it.to} page navigate`,
      });
    }
  }
  return items;
})();

/**
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {Array<{id:string,label:string}>} props.modules suite tab list
 * @param {(id:string) => void} props.onOpenModule
 * @param {Array<object>} props.profiles tracked profiles
 * @param {string|null} props.activeProfileId
 * @param {(id:string) => void} props.onSelectProfile
 * @param {(to:string) => void} props.onNavigate
 */
export default function CommandPalette({
  open,
  onClose,
  modules = [],
  onOpenModule,
  profiles = [],
  activeProfileId = null,
  onSelectProfile,
  onNavigate,
}) {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const trauma = useTraumaMode();

  const items = useMemo(() => {
    const moduleItems = modules.map((m) => ({
      id: `module:${m.id}`,
      kind: 'module',
      group: 'Clinical suite module',
      label: m.label,
      keywords: `${m.keywords ?? ''} tab module celine`,
      run: () => onOpenModule(m.id),
    }));
    /* Spatial deck — the newer visual/simulation engines, scrolled into view. */
    const deckItems = DECK_INDEX.map((m) => ({
      id: `deck:${m.id}`,
      kind: 'module',
      group: 'Spatial deck',
      label: m.label,
      keywords: `${m.keywords} deck spatial celine`,
      run: () => {
        const node = document.getElementById(`deck-${m.id}`);
        node?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    }));
    const routeItems = ROUTE_ITEMS.map((r) => ({
      ...r,
      run: () => onNavigate(r.to),
    }));
    const profileItems = profiles.map((p) => ({
      id: `profile:${p.id}`,
      kind: 'profile',
      group: 'Switch active profile',
      label: p.name ?? String(p.id),
      keywords: `${p.relation ?? ''} ${p.age ?? ''} patient subject${
        p.id === activeProfileId ? ' active' : ''
      }`,
      run: () => onSelectProfile(p.id),
    }));
    const actions = [
      {
        id: 'action:trauma',
        kind: 'action',
        group: 'Quick action',
        label: trauma ? 'Turn Trauma Mode off' : 'Turn Trauma Mode on',
        keywords: 'trauma emergency red amber palette theme escalation',
        run: () => toggleTraumaMode(),
      },
      {
        id: 'action:audit',
        kind: 'action',
        group: 'Quick action',
        label: 'Write a demo audit-log entry',
        keywords: 'audit log hash chain event record',
        run: () =>
          logEvent('DATA_CHANGED', 'Command palette used to write a demo audit-log entry.', {
            via: 'command-palette',
          }),
      },
      {
        id: 'action:report',
        kind: 'action',
        group: 'Quick action',
        label: 'Open the printable clinical report',
        keywords: 'report pdf print summary export',
        run: () => onNavigate('/clinical-report'),
      },
    ];
    return [...moduleItems, ...deckItems, ...actions, ...profileItems, ...routeItems];
  }, [modules, onOpenModule, onNavigate, onSelectProfile, profiles, activeProfileId, trauma]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // No query: modules and actions first, then profiles, then every page.
      const order = { module: 0, action: 1, profile: 2, route: 3 };
      return [...items]
        .sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9))
        .slice(0, 40);
    }
    return items
      .map((item) => ({ item, s: scoreItem(item, q) }))
      .filter((row) => row.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 40)
      .map((row) => row.item);
  }, [items, query]);

  /* Clear the previous search when the palette re-opens. This is the
     "adjust state when a prop changes" pattern rather than an effect, so it
     cannot cascade an extra render after paint. */
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery('');
      setCursor(0);
    }
  }

  /* Move focus into the field (DOM side effect, so it belongs in an effect). */
  useEffect(() => {
    if (!open) return undefined;
    const id = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  /* Keep the highlighted row in view (cursor is clamped at render time). */
  const activeIndex = Math.min(cursor, Math.max(0, matches.length - 1));
  useEffect(() => {
    if (!open || !listRef.current) return;
    const node = listRef.current.querySelector(`[data-index="${activeIndex}"]`);
    node?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  const commit = (index) => {
    const item = matches[index];
    if (!item) return;
    onClose();
    item.run?.();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => (matches.length ? (c + 1) % matches.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => (matches.length ? (c - 1 + matches.length) % matches.length : 0));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setCursor(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setCursor(Math.max(0, matches.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      commit(activeIndex);
    }
  };

  const KIND_LABEL = {
    module: 'Module',
    route: 'Page',
    profile: 'Profile',
    action: 'Action',
  };

  return createPortal(
    <div
      className="cmdk-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="cmdk-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={onKeyDown}
      >
        <div className="cmdk-input-row">
          <span className="cmdk-glyph" aria-hidden="true">⌘</span>
          <input
            ref={inputRef}
            className="cmdk-input"
            type="text"
            value={query}
            placeholder="Search 13 modules, spatial deck, pages, profiles, actions…"
            aria-label="Command palette search"
            aria-controls="cmdk-list"
            aria-activedescendant={matches[activeIndex] ? `cmdk-opt-${activeIndex}` : undefined}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
          />
          <VoiceDictationButton
            label="Dictate"
            onText={(t) => {
              setQuery((q) => (q ? `${q} ${t}` : t));
              setCursor(0);
            }}
          />
          <kbd className="cmdk-kbd">esc</kbd>
        </div>

        <div className="cmdk-list" id="cmdk-list" ref={listRef} role="listbox" aria-label="Results">
          {matches.length === 0 ? (
            <p className="cmdk-empty">
              No match for “{query}”. Try a module number, a page name or a profile.
            </p>
          ) : (
            matches.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="option"
                id={`cmdk-opt-${i}`}
                data-index={i}
                aria-selected={i === activeIndex}
                className={`cmdk-item${i === activeIndex ? ' on' : ''}`}
                onMouseEnter={() => setCursor(i)}
                onClick={() => commit(i)}
              >
                <span className={`cmdk-tag kind-${item.kind}`}>{KIND_LABEL[item.kind] ?? item.kind}</span>
                <span className="cmdk-label">{item.label}</span>
                <span className="cmdk-group">{item.group}</span>
              </button>
            ))
          )}
        </div>

        <div className="cmdk-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> navigate
          </span>
          <span>
            <kbd>↵</kbd> open
          </span>
          <span className="cmdk-foot-note">
            Local-only demo state — no patient identifier leaves this browser.
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
