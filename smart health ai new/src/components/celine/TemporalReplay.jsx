import { useMemo, useState } from 'react';
import { Panel, Badge } from '../ui/index.js';
import LineChart from '../charts/LineChart.jsx';
import { buildTemporalReplay } from '../../lib/celine/temporalReplay.js';
/** TemporalReplay: scrub the last 24h of vitals, FAB approx and alerts. */
export default function TemporalReplay({ profile, fabScore }) {
  const [pos, setPos] = useState(23);
  const replay = useMemo(() => buildTemporalReplay({ profile, fabScore }), [profile, fabScore]);
  const frame = replay.frames[pos] ?? replay.frames[replay.frames.length - 1] ?? null;
  const series = useMemo(() => [
    { id: 'hr', label: 'HR bpm', color: 'var(--bad)', points: replay.frames.map((f) => ({ x: f.hoursAgo, y: f.reading.hr })) },
    { id: 'spo2', label: 'SpO2 %', color: 'var(--primary)', points: replay.frames.map((f) => ({ x: f.hoursAgo, y: f.reading.spo2 })) },
  ], [replay]);
  if (!frame) return null;
  return (
    <Panel title="4D Temporal Replay" subtitle="Scrub 24 h of historic vitals, FAB approx and alert transitions" aside={<Badge tone={frame.tone === 'bad' ? 'bad' : frame.tone === 'warn' ? 'warn' : 'good'}>{frame.hoursAgo}h ago</Badge>}>
      <LineChart series={series} height={170} legend yLabel="HR / SpO2" xLabel="Hours ago" formatX={(v) => Math.round(v) + 'h'} />
      <label className="celine-label" style={{ marginTop: 8 }}>Replay position<input type="range" min={0} max={Math.max(0, replay.frames.length - 1)} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Replay position" /></label>
      <div className="celine-grid-2" style={{ marginTop: 8 }}>
        <div className="celine-soap"><strong>Frame </strong>{new Date(frame.at).toLocaleString()}<p>HR {frame.reading.hr} bpm · SpO2 {frame.reading.spo2}% · {frame.reading.systolic}/{frame.reading.diastolic} mmHg · RR {frame.reading.respiratoryRate}</p><p>FAB approx {frame.fabApprox ?? 'n/a'} · NEWS2 {frame.news} · qSOFA {frame.qsofa}</p></div>
        <div><strong>Alert transitions ({replay.transitions.length})</strong><ul className="note-list">{replay.transitions.slice(-6).map((t, i) => (<li key={i}>{new Date(t.at).toLocaleTimeString()} {t.from} to {t.to} (NEWS {t.news})</li>))}{!replay.transitions.length && <li>No alert transitions in window.</li>}</ul></div>
      </div>
      <p className="celine-note">{replay.method}</p>
    </Panel>
  );
}
