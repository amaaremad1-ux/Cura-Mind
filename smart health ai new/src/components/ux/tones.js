/**
 * Shared tone palette for the Dual-UX kit. Lives outside UxKit.jsx so the
 * component file exports only components (React fast-refresh rule).
 */
export const TONES = {
  ok: {
    text: 'text-emerald-300',
    bar: 'bg-emerald-400',
    pill: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
  },
  warn: {
    text: 'text-amber-300',
    bar: 'bg-amber-400',
    pill: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400',
  },
  crit: {
    text: 'text-rose-300',
    bar: 'bg-rose-400',
    pill: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
    dot: 'bg-rose-400',
  },
  info: {
    text: 'text-cyan-300',
    bar: 'bg-cyan-400',
    pill: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
    dot: 'bg-cyan-400',
  },
  deep: {
    text: 'text-purple-300',
    bar: 'bg-purple-400',
    pill: 'border-purple-500/40 bg-purple-500/10 text-purple-300',
    dot: 'bg-purple-400',
  },
};

export const PATIENT_WORDS = {
  ok: 'Green — on track',
  warn: 'Yellow — worth watching',
  crit: 'Red — contact your care team',
};
