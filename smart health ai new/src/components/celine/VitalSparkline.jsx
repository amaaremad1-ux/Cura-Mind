/**
 * VitalSparkline — tiny hand-rolled SVG trend lines that sit next to the live
 * vital signs in the clinical suite.
 *
 * The series is whatever the caller passes in (the suite feeds 24 hourly
 * samples from the deterministic demo generator). No charting library, no
 * network, no animation cost beyond a CSS transition on the end-point dot.
 *
 * Everything here is descriptive: it plots numbers that already exist in the
 * app state and never derives a new clinical claim from them.
 */

/**
 * The six channels shown beside the live reading, and the tone helper, live in
 * `lib/celine/vitalChannels.js` so other views can trend the same fields.
 */
import { TELEMETRY_CHANNELS, vitalTone } from '../../lib/celineClinicalEngine.js';

const W = 132;
const H = 34;
const PAD = 3;

function buildPath(values) {
  const nums = values.filter((v) => Number.isFinite(v));
  if (nums.length < 2) return null;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const stepX = (W - PAD * 2) / (values.length - 1);
  let d = '';
  let last = null;
  values.forEach((v, i) => {
    if (!Number.isFinite(v)) return;
    const x = PAD + i * stepX;
    const y = PAD + (H - PAD * 2) * (1 - (v - min) / span);
    d += `${d ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
    last = { x, y };
  });
  return { d, last, min, max };
}

/**
 * One labelled vital row: live value + 24-sample sparkline + range caption.
 * @param {object} props
 * @param {string} props.label    channel name
 * @param {string} props.unit     display unit
 * @param {number[]} props.values ordered samples, oldest first
 * @param {number} [props.decimals]
 * @param {'high'|'low'} [props.dir] which extreme is concerning
 * @param {number} [props.warn]
 * @param {number} [props.bad]
 * @param {string} [props.windowLabel] e.g. "24 h"
 */
export default function VitalSparkline({
  label,
  unit,
  values = [],
  decimals = 0,
  dir = 'high',
  warn = null,
  bad = null,
  windowLabel = '24 h',
}) {
  const nums = values.filter((v) => Number.isFinite(v));
  const current = nums.length ? nums[nums.length - 1] : null;
  const path = buildPath(values);
  const tone =
    warn == null || bad == null ? 'neutral' : vitalTone(current, warn, bad, dir);
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(decimals) : '--');

  return (
    <div className={`spark-row tone-${tone}`}>
      <div className="spark-meta">
        <span className="spark-label">{label}</span>
        <span className="spark-value">
          {fmt(current)}
          <em>{unit}</em>
        </span>
        <span className="spark-range">
          {nums.length ? `${fmt(Math.min(...nums))}–${fmt(Math.max(...nums))}` : 'no samples'} · {windowLabel}
        </span>
      </div>
      <svg
        className="spark-svg"
        viewBox={`0 0 ${W} ${H}`}
        width={W}
        height={H}
        role="img"
        aria-label={`${label} trend over the last ${windowLabel}: ${nums.length ? `${fmt(Math.min(...nums))} to ${fmt(Math.max(...nums))} ${unit}` : 'no samples'}`}
        preserveAspectRatio="none"
      >
        {path ? (
          <>
            <path
              d={`${path.d}L${path.last.x.toFixed(2)} ${H - PAD}L${PAD} ${H - PAD}Z`}
              className="spark-area"
            />
            <path d={path.d} className="spark-line" fill="none" />
            <circle cx={path.last.x} cy={path.last.y} r="2.4" className="spark-dot" />
          </>
        ) : (
          <line x1={PAD} y1={H / 2} x2={W - PAD} y2={H / 2} className="spark-flat" />
        )}
      </svg>
    </div>
  );
}

/**
 * The strip used by the suite: maps the six channels over one shared history
 * array (so all six trends cover exactly the same time window).
 * @param {object} props
 * @param {Array<object>} props.history readings from liveHistoryFor(), oldest first
 * @param {string} [props.windowLabel]
 */
export function VitalTelemetryStrip({ history = [], windowLabel = '24 h' }) {
  return (
    <div className="spark-strip">
      {TELEMETRY_CHANNELS.map((c) => (
        <VitalSparkline
          key={c.key}
          label={c.label}
          unit={c.unit}
          decimals={c.decimals}
          dir={c.dir}
          warn={c.warn}
          bad={c.bad}
          windowLabel={windowLabel}
          values={history.map((r) => r?.[c.key])}
        />
      ))}
    </div>
  );
}
