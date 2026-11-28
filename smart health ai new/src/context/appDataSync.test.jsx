import { describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { AppDataProvider, useAppData } from './AppDataContext.jsx';

vi.mock('../lib/authClient.js', () => ({
  getSession: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  register: vi.fn(),
}));

import { AuthProvider } from './AuthContext.jsx';
import { getSession } from '../lib/authClient.js';

function Harness() {
  const data = useAppData();
  return (
    <div>
      <output data-testid="status">{data.dataSync.status}</output>
      <output data-testid="source">{data.dataSync.source ?? 'none'}</output>
      <output data-testid="hydrated">{String(data.dataHydrated)}</output>
      <output data-testid="profile-count">{data.profiles.length}</output>
      <output data-testid="active-profile">{data.activeProfileId ?? 'none'}</output>
      <output data-testid="record-title">
        {data.medicalRecords[0]?.title ?? 'none'}
      </output>
      <output data-testid="error">{data.dataSync.error ?? 'none'}</output>
      <button
        type="button"
        onClick={() => data.addMedicalRecord({ title: 'New local edit' })}
      >
        Add record
      </button>
    </div>
  );
}

function serverStore(overrides = {}) {
  return {
    mode: 'server',
    loadRemoteSnapshot: vi.fn().mockResolvedValue({
      schemaVersion: 1,
      revision: 0,
      etag: null,
      updatedAt: null,
      data: null,
    }),
    saveRemoteSnapshot: vi.fn().mockResolvedValue({
      schemaVersion: 1,
      revision: 1,
      etag: '"1"',
      updatedAt: '2026-01-01T00:00:00Z',
      data: null,
    }),
    loadSnapshot: vi.fn().mockReturnValue(null),
    saveSnapshot: vi.fn().mockReturnValue(true),
    getLocalOwner: vi.fn().mockReturnValue(null),
    claimLocalOwner: vi.fn().mockReturnValue(true),
    ...overrides,
  };
}

const REMOTE_DATA = {
  profiles: [{ id: 'remote-profile', name: 'Remote profile' }],
  activeProfileId: 'remote-profile',
  medicalRecords: [{ id: 'mr-remote', title: 'Remote record' }],
};

function renderProvider(store) {
  return render(
    <AppDataProvider store={store} authStatus="authenticated">
      <Harness />
    </AppDataProvider>,
  );
}

describe('server app-state synchronization', () => {
  it('hydrates from the server snapshot without uploading seed data', async () => {
    const store = serverStore({
      loadRemoteSnapshot: vi.fn().mockResolvedValue({
        schemaVersion: 1,
        revision: 4,
        etag: '"4"',
        updatedAt: '2026-01-02T00:00:00Z',
        data: REMOTE_DATA,
      }),
    });

    renderProvider(store);

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('synced'),
    );
    expect(screen.getByTestId('source')).toHaveTextContent('server');
    expect(screen.getByTestId('hydrated')).toHaveTextContent('true');
    expect(screen.getByTestId('profile-count')).toHaveTextContent('1');
    expect(screen.getByTestId('active-profile')).toHaveTextContent('remote-profile');
    expect(screen.getByTestId('record-title')).toHaveTextContent('Remote record');
    expect(store.saveRemoteSnapshot).not.toHaveBeenCalled();
  });

  it('migrates an owned local snapshot once with a first-write ETag', async () => {
    const store = serverStore({
      loadSnapshot: vi.fn().mockReturnValue({
        profiles: [{ id: 'local-profile', name: 'Local profile' }],
        activeProfileId: 'local-profile',
        medicalRecords: [{ id: 'mr-local', title: 'Local record' }],
      }),
    });

    renderProvider(store);

    await waitFor(() =>
      expect(screen.getByTestId('source')).toHaveTextContent('migrated-local'),
    );
    expect(store.saveRemoteSnapshot).toHaveBeenCalledTimes(1);
    const [payload, etag] = store.saveRemoteSnapshot.mock.calls[0];
    expect(etag).toBe('"0"');
    expect(payload.profiles[0].id).toBe('local-profile');
    expect(payload.medicalRecords[0].title).toBe('Local record');
    expect(store.claimLocalOwner).toHaveBeenCalled();
    expect(screen.getByTestId('status')).toHaveTextContent('synced');
  });

  it('does not migrate a local snapshot owned by a different account', async () => {
    getSession.mockResolvedValue({
      user: {
        user_id: 'this-account',
        email: 'this@example.test',
        role: 'researcher',
      },
      csrf_token: 'csrf-1',
    });
    const store = serverStore({
      loadSnapshot: vi.fn().mockReturnValue({
        profiles: [{ id: 'foreign-profile' }],
        activeProfileId: 'foreign-profile',
      }),
      getLocalOwner: vi.fn().mockReturnValue('another-account'),
    });

    render(
      <AuthProvider enabled>
        <AppDataProvider store={store}>
          <Harness />
        </AppDataProvider>
      </AuthProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('source')).toHaveTextContent('seeded'),
    );
    const [payload] = store.saveRemoteSnapshot.mock.calls[0];
    expect(payload.profiles.some((profile) => profile.id === 'foreign-profile')).toBe(
      false,
    );
  });

  it('surfaces a stale-write 409 as an explicit conflict instead of overwriting', async () => {
    const store = serverStore({
      loadRemoteSnapshot: vi.fn().mockResolvedValue({
        schemaVersion: 1,
        revision: 3,
        etag: '"3"',
        updatedAt: '2026-01-02T00:00:00Z',
        data: REMOTE_DATA,
      }),
      saveRemoteSnapshot: vi.fn().mockRejectedValue({
        status: 409,
        detail: 'Snapshot revision mismatch',
        body: {
          detail: { current_revision: 5, current_etag: '"5"' },
        },
      }),
    });

    renderProvider(store);

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('synced'),
    );

    await act(async () => {
      screen.getByRole('button', { name: 'Add record' }).click();
    });

    await waitFor(
      () => expect(screen.getByTestId('status')).toHaveTextContent('conflict'),
      { timeout: 4000 },
    );
    expect(screen.getByTestId('error')).toHaveTextContent(/another tab/i);
    // A conflict must never silently write again.
    expect(store.saveRemoteSnapshot).toHaveBeenCalledTimes(1);
    expect(store.saveSnapshot).not.toHaveBeenCalled();
  });
});
