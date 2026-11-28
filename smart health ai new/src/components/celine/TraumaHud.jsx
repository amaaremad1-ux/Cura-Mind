import { setTraumaMode, useTraumaMode } from '../../lib/traumaModeStore.js';
/** Trauma HUD overlay: emergency border glow + minimized non-critical modules. */
export default function TraumaHud({ onJump }) {
  const trauma = useTraumaMode();
  if (!trauma) return null;
  return (
    <div className="trauma-hud" role="alert" aria-live="assertive">
      <div className="trauma-hud-core">
        <span className="trauma-beacon" aria-hidden="true" />
        <div><strong>TRAUMA MODE ACTIVE</strong><p>Non-critical tabs minimized. SOAP Voice Scribe and Dose Adaptor prioritized.</p></div>
        <div className="trauma-hud-btns">
          <button type="button" className="btn trauma-go" onClick={() => onJump && onJump('voice')}>SOAP Dictation</button>
          <button type="button" className="btn trauma-go" onClick={() => onJump && onJump('dosing')}>Dose Calculator</button>
          <button type="button" className="btn trauma-off" onClick={() => setTraumaMode(false)}>Stand down</button>
        </div>
      </div>
    </div>
  );
}
