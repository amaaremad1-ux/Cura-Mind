import { useSyncExternalStore } from 'react';

/**
 * Trauma-mode store — one global ER/trauma switch for the clinical suite.
 *
 * A module-level store (not a context provider) so the top bar toggle, the
 * ambient background canvas and the suite styles all read the same flag
 * without any provider wiring in App.jsx. Setting it also mirrors the state
 * onto <html data-trauma="…"> so pure CSS can transition borders and glows.
 */

let trauma = false;
const listeners = new Set();

function emit() {
  for (const listener of listeners) listener();
}

export function isTraumaMode() {
  return trauma;
}

export function setTraumaMode(next) {
  const value = Boolean(next);
  if (value === trauma) return;
  trauma = value;
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-trauma', value ? 'true' : 'false');
  }
  emit();
}

export function toggleTraumaMode() {
  setTraumaMode(!trauma);
}

export function subscribeTraumaMode(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTraumaMode() {
  return useSyncExternalStore(subscribeTraumaMode, isTraumaMode, () => false);
}
