/**
 * Authentication state for CURA MIND.
 *
 * Two deployment modes:
 *   local  -> no accounts. `authEnabled` is false and the offline workspace
 *             renders without a session gate.
 *   server -> the HttpOnly `cura_session` cookie is the source of truth. The
 *             provider restores the session on load, exposes the signed-in
 *             account and role, and clears local state on logout.
 *
 * The provider never reads the access token. Only the public user summary and
 * the double-submit CSRF token are exposed to JavaScript.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  getSession,
  login as authLogin,
  logout as authLogout,
  register as authRegister,
  startGuestSession,
} from '../lib/authClient.js';
import { DATA_MODES, dataStore } from '../lib/dataStore.js';

const AuthContext = createContext(null);

export const AUTH_STATUS = Object.freeze({
  DISABLED: 'disabled',
  LOADING: 'loading',
  AUTHENTICATED: 'authenticated',
  ANONYMOUS: 'anonymous',
});

export const ROLE_LABELS = Object.freeze({
  patient: 'Patient / participant',
  researcher: 'Researcher',
  clinician: 'Clinician',
  site_admin: 'Site administrator',
  admin: 'Administrator',
});

/**
 * Role hierarchy shared with the server's `ROLE_GRANTS`.
 *
 * A role can satisfy a requirement if it appears in its grant set. Keeping this
 * in one exported function prevents the route policy, sidebar and page guard
 * from drifting apart.
 */
export const ROLE_GRANTS = Object.freeze({
  patient: Object.freeze(['patient']),
  researcher: Object.freeze(['researcher', 'patient']),
  clinician: Object.freeze(['clinician', 'researcher', 'patient']),
  site_admin: Object.freeze([
    'site_admin',
    'admin',
    'clinician',
    'researcher',
    'patient',
  ]),
  admin: Object.freeze([
    'admin',
    'site_admin',
    'clinician',
    'researcher',
    'patient',
  ]),
});

export function roleHasAny(role, requiredRoles) {
  if (!Array.isArray(requiredRoles) || requiredRoles.length === 0) return true;
  if (!role) return false;
  const grants = ROLE_GRANTS[role];
  if (!grants) return requiredRoles.includes(role);
  return requiredRoles.some((required) => grants.includes(required));
}

function normalizeRole(value) {
  if (typeof value !== 'string') return null;
  const role = value.trim().toLowerCase();
  return role || null;
}

function normalizeUser(payload) {
  const raw = payload?.user ?? payload ?? {};
  const userId = raw.user_id ?? raw.id ?? null;
  return {
    user_id: userId == null ? null : String(userId),
    email: typeof raw.email === 'string' ? raw.email : null,
    role: normalizeRole(raw.role),
    first_name: typeof raw.first_name === 'string' ? raw.first_name : null,
    last_name: typeof raw.last_name === 'string' ? raw.last_name : null,
    institution: typeof raw.institution === 'string' ? raw.institution : null,
    is_guest: raw.is_guest === true,
  };
}

function describeError(error) {
  if (!error) return null;
  if (typeof error.detail === 'string' && error.detail) return error.detail;
  return error.message || 'Authentication failed.';
}

function initialsFrom(user) {
  const first = user?.first_name?.trim();
  const last = user?.last_name?.trim();
  if (first || last) {
    return `${first?.[0] ?? ''}${last?.[0] ?? ''}`.toUpperCase() || 'CM';
  }
  const email = user?.email?.trim();
  if (email) return email.slice(0, 2).toUpperCase();
  return 'CM';
}

export function AuthProvider({ children, enabled = dataStore.mode === DATA_MODES.SERVER }) {
  const authEnabled = Boolean(enabled);
  const [status, setStatus] = useState(
    authEnabled ? AUTH_STATUS.LOADING : AUTH_STATUS.DISABLED,
  );
  const [user, setUser] = useState(null);
  const [csrfToken, setCsrfToken] = useState(null);
  const [error, setError] = useState(null);

  const applySession = useCallback((session) => {
    const nextUser = normalizeUser(session);
    setUser(nextUser);
    setCsrfToken(typeof session?.csrf_token === 'string' ? session.csrf_token : null);
    setError(null);
    setStatus(nextUser.user_id ? AUTH_STATUS.AUTHENTICATED : AUTH_STATUS.ANONYMOUS);
    return nextUser;
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setCsrfToken(null);
    setStatus(authEnabled ? AUTH_STATUS.ANONYMOUS : AUTH_STATUS.DISABLED);
  }, [authEnabled]);

  /**
   * Restore the cookie session. A 401 is a normal anonymous result.
   *
   * When no session exists, the provider can establish an isolated guest
   * session so public OMNI features work without an account. Guest access is a
   * server-issued, expiring principal with the `patient` role; it is not a
   * bypass of authorization. Pass `{ allowGuest: false }` when a stale session
   * must not silently become a new anonymous account.
   */
  const refresh = useCallback(async (options = {}) => {
    if (!authEnabled) {
      setStatus(AUTH_STATUS.DISABLED);
      return { authenticated: false, authEnabled: false };
    }

    try {
      const session = await getSession();
      const nextUser = applySession(session);
      return { authenticated: Boolean(nextUser.user_id), user: nextUser };
    } catch (refreshError) {
      const anonymous = refreshError?.status === 401 || refreshError?.status === 403;
      if (anonymous && options.allowGuest) {
        try {
          const guest = await startGuestSession();
          const nextUser = applySession(guest);
          return {
            authenticated: Boolean(nextUser.user_id),
            user: nextUser,
            guest: true,
          };
        } catch {
          /* Guest access disabled or unavailable: fall through to anonymous. */
        }
      }
      setUser(null);
      setCsrfToken(null);
      setStatus(AUTH_STATUS.ANONYMOUS);
      setError(anonymous ? null : refreshError);
      return {
        authenticated: false,
        authEnabled: true,
        error: anonymous ? null : refreshError,
      };
    }
  }, [applySession, authEnabled]);

  useEffect(() => {
    if (!authEnabled) return;
    void refresh({ allowGuest: true });
  }, [authEnabled, refresh]);

  const continueAsGuest = useCallback(async () => {
    if (!authEnabled) {
      throw new Error('Anonymous sessions are unavailable in local mode.');
    }
    setError(null);
    try {
      return applySession(await startGuestSession());
    } catch (guestError) {
      setError(guestError);
      throw guestError;
    }
  }, [applySession, authEnabled]);

  const login = useCallback(
    async ({ email, password }) => {
      if (!authEnabled) {
        throw new Error('Authentication is disabled in local mode.');
      }
      setError(null);
      try {
        const session = await authLogin({ email, password });
        return applySession(session);
      } catch (loginError) {
        setUser(null);
        setCsrfToken(null);
        setStatus(AUTH_STATUS.ANONYMOUS);
        setError(loginError);
        throw loginError;
      }
    },
    [applySession, authEnabled],
  );

  const register = useCallback(
    async (payload) => {
      if (!authEnabled) {
        throw new Error('Authentication is disabled in local mode.');
      }
      setError(null);
      try {
        await authRegister(payload);
        // Registration does not create a session on the server; establish one
        // with the same credentials so the visitor lands in their workspace.
        return await login({ email: payload.email, password: payload.password });
      } catch (registerError) {
        setError(registerError);
        throw registerError;
      }
    },
    [authEnabled, login],
  );

  const logout = useCallback(async () => {
    if (!authEnabled) {
      clearSession();
      return { success: true, authEnabled: false };
    }

    let warning = null;
    try {
      await authLogout();
    } catch (logoutError) {
      // Server cookie invalidation failed. Clear the browser state anyway, but
      // do not claim that stateless bearer credentials or a previously issued
      // JWT were revoked; the browser session will be removed locally.
      warning = describeError(logoutError);
    } finally {
      clearSession();
    }
    return { success: true, warning };
  }, [authEnabled, clearSession]);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo(() => {
    const isAuthenticated =
      status === AUTH_STATUS.AUTHENTICATED && Boolean(user?.user_id);
    const displayName = user
      ? [user.first_name, user.last_name].filter(Boolean).join(' ') ||
        user.email ||
        'Signed-in account'
      : null;

    return {
      authEnabled,
      status,
      isAuthenticated,
      isGuest: user?.is_guest === true,
      user,
      role: user?.role ?? null,
      roleLabel: user?.role ? ROLE_LABELS[user.role] || user.role : null,
      displayName,
      initials: initialsFrom(user),
      csrfToken,
      error: error ? describeError(error) : null,
      login,
      register,
      logout,
      refresh,
      continueAsGuest,
      clearError,
    };
  }, [
    authEnabled,
    clearError,
    continueAsGuest,
    csrfToken,
    error,
    login,
    logout,
    refresh,
    register,
    status,
    user,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useOptionalAuth() {
  return useContext(AuthContext);
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
