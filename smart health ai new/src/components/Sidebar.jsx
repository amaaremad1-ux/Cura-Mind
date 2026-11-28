import { useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import Icon from './icons.jsx';
import { navSections } from '../data/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { canAccessRoute } from '../lib/routePolicy.js';

export default function Sidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const auth = useAuth();

  const visibleSections = useMemo(
    () =>
      navSections
        .map((group) => ({
          ...group,
          items: group.items.filter((item) =>
            canAccessRoute(auth.role, item.to, { authEnabled: auth.authEnabled }),
          ),
        }))
        .filter((group) => group.items.length > 0),
    [auth.authEnabled, auth.role],
  );

  return (
    <>
      {/* زرار الفتح / القفل */}
      <button
        className="sidebar-toggle"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Close menu' : 'Open menu'}
      >
        {isOpen ? '✕' : '☰'}
      </button>

      {/* Click-outside backdrop (mobile drawer only) */}
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar glass-sidebar ${isOpen ? 'open' : ''}`}>
        <button
          type="button"
          className="sidebar-close"
          onClick={() => setIsOpen(false)}
          aria-label="Close menu"
        >
          ✕
        </button>

        <nav className="sidebar-nav" aria-label="Main">
          {visibleSections.map((group) => (
            <div className="nav-group" key={group.section}>
              <p className="nav-section-label">{group.section}</p>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `nav-item gpu-accelerated ${isActive ? 'active' : ''}`}
                  onClick={() => setIsOpen(false)} // بتقفل القائمة لما تضغط على لينك
                >
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="proto-chip">
            {auth.authEnabled
              ? `${auth.roleLabel || 'Account'} · server mode`
              : 'Prototype · local mode'}
          </span>
          <p className="sidebar-footer-note">
            Research build — research observation only. Requires professional
            interpretation. Not a medical device and not a diagnosis.
          </p>
        </div>
      </aside>
    </>
  );
}