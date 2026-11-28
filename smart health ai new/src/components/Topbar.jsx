import { Link, useLocation } from 'react-router-dom';
import Icon from './icons.jsx';
import { routeTitles } from '../data/navigation.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { useRole } from '../context/RoleContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { toggleTraumaMode, useTraumaMode } from '../lib/traumaModeStore.js';

const DEMO_DATE = new Date(2026, 8, 20);

export default function Topbar() {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const trauma = useTraumaMode();
  const { role, setRole } = useRole();
  const auth = useAuth();

  const current =
    routeTitles.find((r) => r.to === pathname) ??
    routeTitles.find((r) => pathname.startsWith(`${r.to}/`)) ??
    routeTitles[0];

  const today = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(DEMO_DATE);

  return (
    <header className="topbar">
      <div className="topbar-title">
        <h1>{current.label}</h1>
        <p className="topbar-crumb">
          Clinical Mode <span className="crumb-sep">/</span> {current.label}
        </p>
      </div>

      <div className="topbar-actions">
        <div className="search-box">
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Search biomarkers, modules…"
            aria-label="Search"
          />
        </div>
        <span className="topbar-date">{today}</span>
        {/* Dual-UX mode switcher: doctor = dense clinical lens,
            patient = plain-language lens. Instant, global, persisted. */}
        <div
          className="flex items-center gap-0.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] p-0.5"
          role="group"
          aria-label="Interface mode"
          title="Doctor mode shows dense clinical data and confidence intervals; Patient mode shows plain language and color-coded status"
        >
          <button
            type="button"
            aria-pressed={role === 'doctor'}
            onClick={() => setRole('doctor')}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              role === 'doctor'
                ? 'bg-[var(--primary-soft)] text-[var(--primary-ink)]'
                : 'text-[var(--ink-500)] hover:text-[var(--ink-700)]'
            }`}
          >
            Doctor
          </button>
          <button
            type="button"
            aria-pressed={role === 'patient'}
            onClick={() => setRole('patient')}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              role === 'patient'
                ? 'bg-[var(--primary-soft)] text-[var(--primary-ink)]'
                : 'text-[var(--ink-500)] hover:text-[var(--ink-700)]'
            }`}
          >
            Patient
          </button>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={trauma}
          className={`trauma-toggle${trauma ? ' on' : ''}`}
          title="Trauma Mode — switches the ambient field and panel accents from clinical teal to emergency red/amber"
          onClick={toggleTraumaMode}
        >
          <span className="trauma-track" aria-hidden="true">
            <span className="trauma-knob" />
          </span>
          <span className="trauma-label">Trauma</span>
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          onClick={toggleTheme}
        >
          <Icon name={theme === 'light' ? 'moon' : 'sun'} size={18} />
        </button>
        <button type="button" className="icon-button" aria-label="Notifications">
          <Icon name="bell" size={18} />
        </button>

        {auth.authEnabled && auth.isAuthenticated ? (
          <div className="topbar-account">
            <span className="topbar-avatar" title={auth.displayName || 'Signed in'}>
              {auth.initials}
            </span>
            <span className="topbar-account-meta">
              <strong>{auth.isGuest ? 'Guest session' : auth.displayName || auth.user?.email}</strong>
              <span>{auth.isGuest ? 'Anonymous · isolated workspace' : auth.roleLabel || auth.role}</span>
            </span>
            {auth.isGuest ? (
              <Link
                to="/login"
                className="topbar-signout"
                title="Sign in to a full account"
                style={{ textDecoration: 'none' }}
              >
                Sign in
              </Link>
            ) : (
              <button
                type="button"
                className="topbar-signout"
                onClick={() => void auth.logout()}
                title="Sign out of this browser session"
              >
                Sign out
              </button>
            )}
          </div>
        ) : (
          <span className="topbar-avatar" title="Offline local research mode">
            LOC
          </span>
        )}
      </div>
    </header>
  );
}
