import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';

vi.mock('../lib/authClient.js', () => ({
  getSession: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
}));

import * as authClient from '../lib/authClient.js';
import {
  AUTH_STATUS,
  AuthProvider,
  roleHasAny,
  useAuth,
} from './AuthContext.jsx';

function Harness() {
  const auth = useAuth();
  return (
    <div>
      <output data-testid="status">{auth.status}</output>
      <output data-testid="authenticated">{String(auth.isAuthenticated)}</output>
      <output data-testid="role">{auth.role ?? 'none'}</output>
      <output data-testid="name">{auth.displayName ?? 'none'}</output>
      <output data-testid="initials">{auth.initials}</output>
      <output data-testid="csrf">{auth.csrfToken ?? 'none'}</output>
      <output data-testid="error">{auth.error ?? 'none'}</output>
      <button
        type="button"
        onClick={() => {
          auth
            .login({ email: 'user@example.test', password: 'correct-horse' })
            .catch(() => {});
        }}
      >
        Sign in
      </button>
      <button
        type="button"
        onClick={() => {
          auth.logout().catch(() => {});
        }}
      >
        Sign out
      </button>
    </div>
  );
}

function renderWithAuth({ enabled = true } = {}) {
  return render(
    <AuthProvider enabled={enabled}>
      <Harness />
    </AuthProvider>,
  );
}

const SESSION = {
  user: {
    user_id: 'user-1',
    email: 'ada@example.test',
    role: 'clinician',
    first_name: 'Ada',
    last_name: 'Lovelace',
  },
  csrf_token: 'csrf-token-1',
};

describe('role grants', () => {
  it('grants researcher access to clinicians but not the reverse', () => {
    expect(roleHasAny('clinician', ['researcher'])).toBe(true);
    expect(roleHasAny('researcher', ['clinician'])).toBe(false);
    expect(roleHasAny('patient', ['clinician'])).toBe(false);
  });

  it('treats administrators as satisfying every role and unknown roles literally', () => {
    expect(roleHasAny('admin', ['clinician', 'researcher'])).toBe(true);
    expect(roleHasAny('site_admin', ['admin'])).toBe(true);
    expect(roleHasAny('auditor', ['auditor'])).toBe(true);
    expect(roleHasAny('auditor', ['clinician'])).toBe(false);
  });

  it('allows an empty requirement (public route)', () => {
    expect(roleHasAny(null, [])).toBe(true);
  });
});

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('stays disabled in local mode and refuses login', async () => {
    renderWithAuth({ enabled: false });

    expect(screen.getByTestId('status')).toHaveTextContent(AUTH_STATUS.DISABLED);
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    expect(authClient.getSession).not.toHaveBeenCalled();

    await act(async () => {
      screen.getByRole('button', { name: 'Sign in' }).click();
    });

    expect(screen.getByTestId('status')).toHaveTextContent(AUTH_STATUS.DISABLED);
  });

  it('restores a cookie session and exposes the public account summary', async () => {
    authClient.getSession.mockResolvedValue(SESSION);

    renderWithAuth();

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent(AUTH_STATUS.AUTHENTICATED),
    );
    expect(screen.getByTestId('authenticated')).toHaveTextContent('true');
    expect(screen.getByTestId('role')).toHaveTextContent('clinician');
    expect(screen.getByTestId('name')).toHaveTextContent('Ada Lovelace');
    expect(screen.getByTestId('initials')).toHaveTextContent('AL');
    expect(screen.getByTestId('csrf')).toHaveTextContent('csrf-token-1');
    expect(screen.getByTestId('error')).toHaveTextContent('none');
  });

  it('treats a 401 on restore as anonymous without surfacing an error', async () => {
    authClient.getSession.mockRejectedValue({ status: 401, detail: 'Not authenticated' });

    renderWithAuth();

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent(AUTH_STATUS.ANONYMOUS),
    );
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    expect(screen.getByTestId('error')).toHaveTextContent('none');
  });

  it('signs in through the session endpoint and updates state', async () => {
    authClient.getSession.mockRejectedValue({ status: 401 });
    authClient.login.mockResolvedValue(SESSION);

    renderWithAuth();
    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent(AUTH_STATUS.ANONYMOUS),
    );

    await act(async () => {
      screen.getByRole('button', { name: 'Sign in' }).click();
    });

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent(AUTH_STATUS.AUTHENTICATED),
    );
    expect(authClient.login).toHaveBeenCalledWith({
      email: 'user@example.test',
      password: 'correct-horse',
    });
  });

  it('reports a failed sign-in and stays anonymous', async () => {
    authClient.getSession.mockRejectedValue({ status: 401 });
    authClient.login.mockRejectedValue({
      status: 401,
      detail: 'Incorrect email or password',
    });

    renderWithAuth();
    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent(AUTH_STATUS.ANONYMOUS),
    );

    await act(async () => {
      screen.getByRole('button', { name: 'Sign in' }).click();
    });

    await waitFor(() =>
      expect(screen.getByTestId('error')).toHaveTextContent('Incorrect email or password'),
    );
    expect(screen.getByTestId('status')).toHaveTextContent(AUTH_STATUS.ANONYMOUS);
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
  });

  it('clears local state on sign-out even if the server call fails', async () => {
    authClient.getSession.mockResolvedValue(SESSION);
    authClient.logout.mockRejectedValue(new Error('network down'));

    renderWithAuth();
    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent(AUTH_STATUS.AUTHENTICATED),
    );

    await act(async () => {
      screen.getByRole('button', { name: 'Sign out' }).click();
    });

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent(AUTH_STATUS.ANONYMOUS),
    );
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    expect(screen.getByTestId('csrf')).toHaveTextContent('none');
  });
});
