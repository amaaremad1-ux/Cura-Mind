import { useRole } from '../../context/RoleContext.jsx';
import { TONES, PATIENT_WORDS } from './tones.js';

/**
 * Shared Dual-UX presentation kit for the clinical pages. Every component
 * renders the SAME record twice: a dense clinical lens (raw values, reference
 * ranges, confidence intervals) and a plain-language lens (Green/Yellow/Red
 * badges, everyday wording, actionable guidance). Presentation only — nothing
 * here invents or transforms clinical facts. Tone constants live in tones.js
 * so this file exports components exclusively (fast-refresh rule).
 */

/** Honesty footer: this prototype never presents simulated data as real. */
export function SimDisclaimer() {
  return (
    <p className="border-t border-slate-700/60 pt-4 text-[11px] leading-relaxed text-slate-500">
      Research prototype: every patient, lab value, image and model output on this page is
      simulated or synthetic demo data with estimate-only labels. Nothing here is a
      diagnosis, a prescription, or medical advice — real clinical decisions require
      validated tools and a licensed professional.
    </p>
  );
}

/**
 * Color-coded status pill. Doctor lens: compact dot + raw clinical wording.
 * Patient lens: larger pill with Green/Yellow/Red plain language.
 */
export function StatusBadge({ level = 'ok', doctor, patient }) {
  const { isDoctor } = useRole();
  const tone = TONES[level] ?? TONES.ok;
  if (isDoctor) {
    return (
      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] ${tone.pill}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} aria-hidden="true" />
        {doctor ?? level.toUpperCase()}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${tone.pill}`}>
      <span className={`h-2 w-2 rounded-full ${tone.dot}`} aria-hidden="true" />
      {patient ?? PATIENT_WORDS[level]}
    </span>
  );
}

/** Metric tile: value + unit always; CI/clinical note for doctors, plain note for patients. */
export function StatCard({ label, value, unit, ci, doctorNote, patientNote, tone = 'info' }) {
  const { isDoctor } = useRole();
  const t = TONES[tone] ?? TONES.info;
  return (
    <div className="space-y-1 rounded-xl border border-slate-700/70 bg-slate-800/50 p-4">
      <div className="text-[11px] uppercase tracking-wide text-slate-400">{label}</div>
      <div className={`text-2xl font-semibold ${t.text}`}>
        {value}
        {unit ? <span className="ml-1 text-sm font-normal text-slate-400">{unit}</span> : null}
      </div>
      {isDoctor ? (
        <>
          {ci ? <div className="text-[11px] text-slate-400">{ci}</div> : null}
          {doctorNote ? <div className="text-[11px] text-slate-500">{doctorNote}</div> : null}
        </>
      ) : (
        patientNote ? <div className="text-xs leading-relaxed text-slate-300">{patientNote}</div> : null
      )}
    </div>
  );
}

export function SectionCard({ title, subtitle, right, children, className = '' }) {
  return (
    <section className={`space-y-4 rounded-xl border border-slate-700/70 bg-slate-800/40 p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-medium text-slate-100">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p> : null}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

/** Responsive metric grid (static class strings so Tailwind can see them). */
export function Grid({ cols = 2, children, className = '' }) {
  const layout = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3',
    4: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4',
  };
  return <div className={`grid gap-4 ${layout[cols] ?? layout[2]} ${className}`}>{children}</div>;
}

/** 0..1 progress bar with tone color. */
export function Bar({ value, tone = 'info', label }) {
  const t = TONES[tone] ?? TONES.info;
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="space-y-1">
      {label ? (
        <div className="flex justify-between text-[11px] text-slate-400">
          <span>{label}</span>
          <span className={t.text}>{pct}%</span>
        </div>
      ) : null}
      <div className="h-2 overflow-hidden rounded-full bg-slate-700/70">
        <div className={`h-full rounded-full ${t.bar}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Dense table for the doctor lens; degrades gracefully in patient lens. */
export function DataTable({ columns, rows, caption, empty = 'No rows.' }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-700/60">
      <table className="w-full border-collapse text-left text-xs">
        {caption ? <caption className="px-3 pt-2 text-left text-[11px] text-slate-500">{caption}</caption> : null}
        <thead>
          <tr className="border-b border-slate-700/60 bg-slate-800/60 text-[11px] uppercase tracking-wide text-slate-400">
            {columns.map((c) => (
              <th key={c.key} className={`px-3 py-2 font-medium ${c.align === 'right' ? 'text-right' : ''}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-3 py-4 text-slate-500">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <tr key={row.key ?? i} className="border-b border-slate-700/40 last:border-0 hover:bg-slate-700/20">
                {columns.map((c) => (
                  <td key={c.key} className={`px-3 py-2 text-slate-300 ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}>
                    {row[c.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Standard page frame: the required spacious container, a role-aware lead
 * paragraph, an actionable guidance callout in patient mode, and the honesty
 * footer. `doctorLead` may carry raw metrics; `patientLead` must stay plain.
 */
export function PageShell({ kicker, title, doctorLead, patientLead, guidance, actions, children }) {
  const { isDoctor } = useRole();
  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="space-y-6 rounded-2xl border border-slate-700/60 bg-slate-900/85 p-6 text-slate-200 backdrop-blur">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[11px] uppercase tracking-[0.2em] text-cyan-300">
              {kicker}
            </span>
            {actions}
          </div>
          <h1 className="text-2xl font-semibold text-slate-50">{title}</h1>
          <p className="max-w-4xl text-sm leading-relaxed text-slate-300">
            {isDoctor ? doctorLead : patientLead}
          </p>
          {!isDoctor && guidance ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm leading-relaxed text-emerald-100">
              <span className="font-medium text-emerald-300">What you can do: </span>
              {guidance}
            </div>
          ) : null}
        </header>
        {children}
        <SimDisclaimer />
      </div>
    </div>
  );
}
