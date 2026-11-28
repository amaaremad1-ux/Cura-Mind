import { Suspense, useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toggleTraumaMode, useTraumaMode } from '../../lib/traumaModeStore.js';
import useBiometricPulse from '../../hooks/useBiometricPulse.js';
import useCelineOS from '../../hooks/useCelineOS.js';
import useModularLayout from '../../hooks/useModularLayout.js';
import CelineParticleCanvas from './CelineParticleCanvas.jsx';
import CommandPalette from './CommandPalette.jsx';
import TraumaHud from './TraumaHud.jsx';
import Icon from '../icons.jsx';
import { ProtoTag } from '../ui/index.js';
export const CELINE_OS_PAGES = [
  { to: '/celine-os', end: true, label: 'Command Center', blurb: 'Vitals / ER HUD / Twin' },
  { to: '/celine-os/modules', label: 'Clinical Modules', blurb: '13 engines' },
  { to: '/celine-os/omni', label: 'Omni-Diagnostic Hub', blurb: 'Etiology AI' },
  { to: '/celine-os/genome', label: 'Spatial Genomics', blurb: 'Zoom / Helix' },
  { to: '/celine-os/labs', label: 'Hematology & Labs', blurb: 'CBC / ABG' },
  { to: '/celine-os/simulate', label: 'Simulation & Imaging', blurb: 'Sandbox / DICOM' },
];
const ALL_MODS = ['warning','xai','mortality','twin','icu','disaster','pgx','geo','voice','fhir','audit','dosing','tele'];
const PAL_MODS = ALL_MODS.map((id, i) => ({ id, label: (i + 1) + ' - ' + id, keywords: id }));
export default function CelineOSShell() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const trauma = useTraumaMode();
  const os = useCelineOS();
  const pulseStyle = useBiometricPulse(os.live);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const layout = useModularLayout(ALL_MODS);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); setPaletteOpen((v) => !v); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const openModule = useCallback((id) => {
    navigate('/celine-os/modules');
    window.setTimeout(() => { document.getElementById('module-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120);
  }, [navigate]);
  const closePalette = useCallback(() => setPaletteOpen(false), []);
  return (
    <div className={'celine-suite celine-stage celine-os' + (trauma ? ' trauma' : '')} style={pulseStyle}>
      <CelineParticleCanvas />
      <TraumaHud onJump={(id) => openModule(id)} />
      <div className="celine-suite-content">
        <div className="page-header celine-os-head">
          <div>
            <h1 className="page-title">Celine OS - Spatial Clinical OS</h1>
            <p className="page-subtitle">Six viewports, one subject ({os.activeProfile?.name ?? 'none'}). Prototype - synthetic data.</p>
          </div>
          <div className="celine-header-actions">
            <button type="button" className="btn cmdk-trigger" onClick={() => setPaletteOpen(true)}>
              <Icon name="search" size={14} /><span>Command</span><kbd>Ctrl</kbd><kbd>K</kbd>
            </button>
            <button type="button" role="switch" aria-checked={trauma} className={'btn trauma-switch' + (trauma ? ' on' : '')} onClick={toggleTraumaMode}>
              <span className="trauma-track" aria-hidden="true"><span className="trauma-knob" /></span><span>Trauma</span>
            </button>
            <ProtoTag compact />
          </div>
        </div>
        <nav className="celine-os-tabs" aria-label="Celine OS pages">
          {CELINE_OS_PAGES.map((p) => (
            <NavLink key={p.to} to={p.to} end={p.end} className={({ isActive }) => 'celine-os-tab' + (isActive ? ' on' : '')}>
              <span className="celine-os-tab-label">{p.label}</span>
              <span className="celine-os-tab-blurb">{p.blurb}</span>
            </NavLink>
          ))}
        </nav>
        <Suspense fallback={<p className="celine-note">Loading viewport…</p>}>
          <Outlet context={{ ...os, openModule, ...layout }} />
        </Suspense>
        <p className="celine-note">Route {pathname} - Trauma {trauma ? 'ACTIVE' : 'off'}</p>
      </div>
      <CommandPalette open={paletteOpen} onClose={closePalette} modules={PAL_MODS} onOpenModule={openModule}
        profiles={os.profiles ?? []} activeProfileId={os.activeProfileId}
        onSelectProfile={(id) => { if (typeof os.setActiveProfileId === 'function') os.setActiveProfileId(id); }}
        onNavigate={(to) => navigate(to)} />
    </div>
  );
}

