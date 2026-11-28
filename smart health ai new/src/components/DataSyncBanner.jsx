/**
 * Server synchronization status and conflict resolution.
 *
 * Local mode renders nothing. In server mode this is the visible contract for
 * hydration, saves, offline fallback and stale-write conflicts. Buttons call
 * the provider's explicit recovery paths; no button silently discards data.
 */

import { useState } from 'react';
import { useAppData } from '../context/AppDataContext.jsx';

const STATUS_LABELS = {
  waiting: 'Waiting for sign-in',
  loading: 'Loading server workspace',
  dirty: 'Unsaved changes',
  saving: 'Saving',
  synced: 'Saved to server',
  'offline-saved': 'Saved in this browser only',
  conflict: 'Sync conflict',
  error: 'Sync error',
};

export default function DataSyncBanner() {
  const { dataMode, dataSync, reloadFromServer, overwriteServer, retrySync } = useAppData();
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);

  if (dataMode !== 'server') return null;

  const status = dataSync?.status ?? 'waiting';
  const visible = ['waiting', 'loading', 'dirty', 'saving', 'offline-saved', 'conflict', 'error'].includes(
    status,
  );
  if (!visible) return null;

  const tone =
    status === 'conflict' || status === 'error'
      ? 'warn'
      : status === 'synced'
        ? 'good'
        : 'info';

  async function run(action) {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
      setConfirmOverwrite(false);
    }
  }

  return (
    <section className={`data-sync-banner tone-${tone}`} role="status" aria-live="polite">
      <div className="data-sync-copy">
        <strong>{STATUS_LABELS[status] || status}</strong>
        {status === 'synced' && dataSync.revision != null && (
          <span> Revision {dataSync.revision}.</span>
        )}
        {status === 'offline-saved' && (
          <span>
            {' '}
            The API is unavailable. Changes are stored locally and will not reach
            another device until you retry.
          </span>
        )}
        {dataSync.error && <p className="data-sync-error">{dataSync.error}</p>}
      </div>

      <div className="data-sync-actions">
        {(status === 'offline-saved' || status === 'error') && (
          <button type="button" disabled={busy} onClick={() => run(retrySync)}>
            Retry server sync
          </button>
        )}

        {status === 'conflict' && (
          <>
            <button type="button" disabled={busy} onClick={() => run(reloadFromServer)}>
              Reload server copy
            </button>
            {confirmOverwrite ? (
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => run(overwriteServer)}
              >
                Confirm: keep this tab
              </button>
            ) : (
              <button type="button" disabled={busy} onClick={() => setConfirmOverwrite(true)}>
                Keep this tab…
              </button>
            )}
          </>
        )}

        {status === 'loading' && <span className="data-sync-spinner" aria-hidden="true" />}
      </div>
    </section>
  );
}
