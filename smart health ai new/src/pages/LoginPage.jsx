/**
 * Browser sign-in and self-registration.
 *
 * Only `patient` and `researcher` accounts can be self-registered. Clinician,
 * site-administrator and administrator accounts require an administrative
 * provisioning path; the UI must not pretend otherwise.
 */

import { useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function safeNextPath(location) {
  const candidate = location?.state?.from?.pathname ?? location?.state?.from;
  if (typeof candidate !== 'string' || !candidate.startsWith('/') || candidate.startsWith('//')) return '/';
  if (candidate.startsWith('/login')) return '/';
  return candidate;
}

export default function LoginPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const nextPath = useMemo(() => safeNextPath(location), [location]);

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('patient');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  if (auth.authEnabled && auth.isAuthenticated) {
    return <Navigate to={nextPath} replace />;
  }

  if (!auth.authEnabled) {
    return (
      <main className="auth-screen">
        <section className="auth-card" aria-labelledby="local-mode-title">
          <div className="auth-brand">
            <span className="auth-mark" aria-hidden="true">
              CM
            </span>
            <div>
              <p className="auth-eyebrow">CURA MIND</p>
              <h1 id="local-mode-title" className="auth-title">
                Local research mode
              </h1>
            </div>
          </div>
          <p className="auth-copy">
            This build stores its research workspace in this browser. Accounts and
            server-side synchronization are disabled because{' '}
            <code>VITE_DATA_MODE</code> is not set to <code>server</code>.
          </p>
          <button
            type="button"
            className="auth-submit"
            onClick={() => navigate('/', { replace: true })}
          >
            Continue to the workspace
          </button>
          <p className="auth-fineprint">
            Research prototype only. Not a medical device, not a diagnosis, and not
            a substitute for professional clinical judgement.
          </p>
        </section>
      </main>
    );
  }

  const error = formError || auth.error;

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await auth.register({ username: name, email, password, role });
      } else {
        await auth.login({ email, password });
      }
      navigate(nextPath, { replace: true });
    } catch (submitError) {
      setFormError(
        submitError?.detail && typeof submitError.detail === 'string'
          ? submitError.detail
          : submitError?.message || 'Sign-in failed.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGuest() {
    setFormError(null);
    setSubmitting(true);
    try {
      await auth.continueAsGuest();
      navigate(nextPath, { replace: true });
    } catch (guestError) {
      setFormError(
        guestError?.detail && typeof guestError.detail === 'string'
          ? guestError.detail
          : guestError?.message ||
              'Anonymous access is unavailable. Sign in or create an account.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setFormError(null);
    auth.clearError();
  }

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand">
          <span className="auth-mark" aria-hidden="true">
            CM
          </span>
          <div>
            <p className="auth-eyebrow">CURA MIND</p>
            <h1 id="auth-title" className="auth-title">
              {mode === 'login' ? 'Sign in to your workspace' : 'Create an account'}
            </h1>
          </div>
        </div>

        <p className="auth-copy">
          {mode === 'login'
            ? 'Your session is stored in an HttpOnly cookie. Patient data is scoped to your account.'
            : 'Self-registration creates a patient or researcher account. Clinical roles are provisioned by an administrator.'}
        </p>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab${mode === 'login' ? ' active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-tab${mode === 'register' ? ' active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Create account
          </button>
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'register' && (
            <label className="auth-field">
              <span>Name</span>
              <input
                type="text"
                autoComplete="name"
                required
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Researcher or patient name"
              />
            </label>
          )}

          <label className="auth-field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={255}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@institution.org"
            />
          </label>

          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
            />
          </label>

          {mode === 'register' && (
            <label className="auth-field">
              <span>Account type</span>
              <select value={role} onChange={(event) => setRole(event.target.value)}>
                <option value="patient">Patient / participant</option>
                <option value="researcher">Researcher</option>
              </select>
            </label>
          )}

          <button type="submit" className="auth-submit" disabled={submitting}>
            {submitting
              ? 'Please wait…'
              : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>

        <div className="auth-divider" role="separator" aria-label="or">
          <span>or</span>
        </div>

        <button
          type="button"
          className="auth-secondary"
          onClick={handleGuest}
          disabled={submitting}
        >
          Continue without an account
        </button>
        <p className="auth-fineprint">
          Anonymous sessions are server-issued, isolated, rate-limited and expire
          automatically. OMNI, file intelligence and the platform benchmark are
          available. Other people&apos;s patient records, clinical research
          workflows and administrative operations remain restricted.
        </p>

        <p className="auth-fineprint">
          Research prototype only. Not a medical device, not a diagnosis, and not a
          substitute for professional clinical judgement. Do not enter real patient
          identifiers without an approved data-processing agreement.
        </p>
      </section>
    </main>
  );
}
