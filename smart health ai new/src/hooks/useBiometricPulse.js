import { useMemo } from 'react';
/** Biometric pulse: blur + glow synced to HR and respiratory rate. */
export function useBiometricPulse(live) {
  return useMemo(() => {
    const hr = Number.isFinite(live?.hr) ? live.hr : 72;
    const rr = Number.isFinite(live?.respiratoryRate) ? live.respiratoryRate : 15;
    const beat = Math.min(2.2, Math.max(0.45, 60 / Math.max(35, hr)));
    const breath = Math.min(8, Math.max(2.4, 60 / Math.max(6, rr)));
    const energy = Math.min(1, Math.max(0.25, (hr - 55) / 55));
    return {
      '--celine-beat': beat.toFixed(2) + 's',
      '--celine-breath': breath.toFixed(2) + 's',
      '--celine-energy': energy.toFixed(2),
    };
  }, [live?.hr, live?.respiratoryRate]);
}
export default useBiometricPulse;
