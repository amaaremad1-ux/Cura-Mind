import { createContext, useCallback, useContext, useMemo, useState } from 'react';

/**
 * Global Dual-UX mode: one interface, two lenses.
 *
 *  - 'doctor'  : high-density clinical view — raw biomarker values, reference
 *                ranges, confidence intervals, XAI attribution weights and the
 *                research tooling.
 *  - 'patient' : plain-language view — color-coded Green/Yellow/Red status
 *                badges, everyday wording, actionable wellness guidance and
 *                simplified medication schedules.
 *
 * The choice persists in localStorage so a patient who switches once keeps the
 * readable lens on every visit. Every page reads this through useRole() and
 * renders BOTH datasets from the same underlying (synthetic) record — the mode
 * changes the presentation and the depth, never the facts.
 */
const STORAGE_KEY = 'smart-health-ai:role-mode';

const RoleContext = createContext(null);

function readStoredRole() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'patient' ? 'patient' : 'doctor';
  } catch {
    return 'doctor';
  }
}

function storeRole(role) {
  try {
    window.localStorage.setItem(STORAGE_KEY, role);
  } catch {
    /* private mode: the mode simply won't persist */
  }
}

export function RoleProvider({ children }) {
  const [role, setRoleState] = useState(readStoredRole);

  const setRole = useCallback((next) => {
    const value = next === 'patient' ? 'patient' : 'doctor';
    storeRole(value);
    setRoleState(value);
  }, []);

  const toggleRole = useCallback(() => {
    setRoleState((current) => {
      const next = current === 'doctor' ? 'patient' : 'doctor';
      storeRole(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      role,
      setRole,
      toggleRole,
      isDoctor: role === 'doctor',
      isPatient: role === 'patient',
    }),
    [role, setRole, toggleRole],
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole() must be used inside <RoleProvider>');
  return ctx;
}

export default RoleContext;
