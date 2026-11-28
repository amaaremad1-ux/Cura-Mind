import { useEffect, useMemo, useState } from 'react';
import { PageShell, SectionCard, StatCard, Grid, StatusBadge, Bar } from '../components/ux/UxKit.jsx';
import { useRole } from '../context/RoleContext.jsx';
import { createClinicalModuleReview, exportClinicalModuleReview } from '../lib/clinicalModuleReview.js';

/**
 * Ambient Voice SOAP — consultation-stream → automated SOAP note simulator.
 *
 * The "audio" is a scripted, deterministic transcript (no microphone is ever
 * opened). A cue grammar maps utterances to SOAP sections: complaint words →
 * Subjective, measured values → Objective, pattern matches → Assessment with
 * ICD-10 candidates, action verbs → Plan. Confidence is the share of cues in a
 * section that fired from explicit (not inferred) language.
 */

const SEGMENTS = [
  { t: 0.4, who: 'patient', text: 'Doctor, for three weeks I get breathless climbing just one flight of stairs.' },
  { t: 2.9, who: 'patient', text: 'My ankles swell by evening, and I woke up twice at night gasping for air.' },
  { t: 6.1, who: 'doctor', text: 'Let me check your vitals and listen to your chest.' },
  { t: 8.4, who: 'device', text: 'Vitals captured: BP 152/94 mmHg, HR 98 bpm, SpO2 93 percent, weight up 3.1 kg in 10 days.' },
  { t: 12.2, who: 'doctor', text: 'I hear crackles at both lung bases and your jugular vein is distended.' },
  { t: 15.8, who: 'patient', text: 'I admit I stopped the water tablet because it made me rush to the toilet.' },
  { t: 19.3, who: 'device', text: 'Point-of-care BNP returned 640 pg/mL.' },
  { t: 21.7, who: 'doctor', text: 'This looks like decompensated heart failure from missed diuretic doses.' },
  { t: 25.0, who: 'doctor', text: 'Plan: restart furosemide 40 mg each morning, daily weights, echo this week, call if up 2 kg in 3 days.' },
  { t: 30.2, who: 'patient', text: 'Understood — morning tablet, weigh myself, call about sudden weight.' },
];

const CUES = [
  { section: 'S', test: (s) => /breathless|swell|gasping|night/i.test(s.text) && s.who === 'patient', note: (s) => s.text, explicit: true },
  { section: 'S', test: (s) => /stopped the water tablet/i.test(s.text), note: () => 'Self-reported diuretic non-adherence.', explicit: true },
  { section: 'O', test: (s) => s.who === 'device', note: (s) => s.text.replace('Vitals captured: ', '').replace('Point-of-care ', ''), explicit: true },
  { section: 'O', test: (s) => /crackles|jugular/i.test(s.text), note: (s) => `Exam: ${s.text.replace('I hear ', '').replace(' and your', '; ').replace('.', '')}.`, explicit: true },
  { section: 'A', test: (s) => /decompensated heart failure/i.test(s.text), note: () => 'Acute decompensated heart failure (ICD-10 I50.9 candidate) — congestion + natriuretic peptide elevation.', explicit: true },
  { section: 'A', test: (s) => /stopped the water tablet/i.test(s.text), note: () => 'Contributor: medication non-adherence (ICD-10 Z91.1 candidate) — inferred, needs confirmation.', explicit: false },
  { section: 'P', test: (s) => /Plan:/i.test(s.text), note: (s) => s.text.replace('Plan: ', '').split(', ').map((x) => `• ${x}`).join('\n'), explicit: true },
  { section: 'P', test: (s) => /Understood/i.test(s.text), note: () => '• Teach-back confirmed: patient repeated the safety-net plan.', explicit: true },
];

export default function AmbientVoiceSOAP() {
  const { isDoctor } = useRole();
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return undefined;
    const id = window.setInterval(() => {
      setCursor((c) => {
        if (c >= SEGMENTS.length) {
          setPlaying(false);
          return c;
        }
        return c + 1;
      });
    }, 700);
    return () => window.clearInterval(id);
  }, [playing]);

  const heard = SEGMENTS.slice(0, cursor);

  const soap = useMemo(() => {
    const out = { S: [], O: [], A: [], P: [] };
    let explicitHits = 0;
    let totalHits = 0;
    for (const seg of heard) {
      for (const cue of CUES) {
        if (!cue.test(seg)) continue;
        totalHits += 1;
        if (cue.explicit) explicitHits += 1;
        const text = cue.note(seg);
        if (!out[cue.section].includes(text)) out[cue.section].push(text);
      }
    }
    const confidence = totalHits ? explicitHits / totalHits : 0;
    return { out, confidence, totalHits };
  }, [heard]);

  const complete = cursor >= SEGMENTS.length;
  const level = complete ? (soap.confidence >= 0.8 ? 'ok' : 'warn') : 'warn';
  const exportReview = (format) => {
    const envelope = createClinicalModuleReview({
      systemId: 'ambient-voice-soap',
      reportType: 'scripted-ambient-soap-draft',
      findings: Object.entries(soap.out).map(([section, lines]) => ({
        type: `SOAP-${section}`,
        value: lines,
      })),
      sourceReferences: ['scripted-consultation:AmbientVoiceSOAP'],
      warnings: ['No real audio, microphone, transcription service or speaker separation was used.'],
      limitations: ['Scripted demo dialogue only.', 'The note requires clinician verification and is not signed.'],
      uncertainty: { explicitCueShare: soap.confidence, calibrated: false },
      metrics: { utterancesTranscribed: heard.length, cuesFired: soap.totalHits },
    });
    if (envelope.valid) exportClinicalModuleReview(envelope.report, format);
  };

  return (
    <PageShell
      kicker="Ambient documentation"
      title="Ambient Voice SOAP — consultation to structured note"
      doctorLead={`Simulated ambient capture: ${heard.length}/${SEGMENTS.length} utterances transcribed, ${soap.totalHits} cues fired, extraction confidence ${(soap.confidence * 100).toFixed(0)}% (explicit-language share). Assessment carries ICD-10 candidates; inferred cues are flagged for clinician confirmation before the note is signed.`}
      patientLead="This shows how a listening assistant can turn a conversation with your doctor into tidy written notes — so the doctor spends the visit looking at you, not at a keyboard. No real microphone is used in this demo."
      guidance="After any visit, ask for a copy of your visit summary in plain language — you are entitled to it."
      actions={
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => exportReview('json')} className="rounded-full border border-slate-600 px-3 py-1.5 text-xs text-slate-300">Export JSON</button>
          <button type="button" onClick={() => exportReview('md')} className="rounded-full border border-slate-600 px-3 py-1.5 text-xs text-slate-300">Export Markdown</button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className={`rounded-full border px-4 py-1.5 text-xs font-medium ${playing ? 'border-amber-500/40 bg-amber-500/15 text-amber-300' : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'}`}
          >
            {playing ? 'Pause stream' : 'Play consultation'}
          </button>
          <button
            type="button"
            onClick={() => { setPlaying(false); setCursor(0); }}
            className="rounded-full border border-slate-600 px-4 py-1.5 text-xs text-slate-400 hover:text-slate-200"
          >
            Reset
          </button>
        </div>
      }
    >
      <Grid cols={3}>
        <StatCard label="Utterances transcribed" value={`${heard.length}/${SEGMENTS.length}`} tone="info" patientNote="How much of the conversation has been written down so far." />
        <StatCard label="Extraction confidence" value={`${(soap.confidence * 100).toFixed(0)}%`} tone={level} ci="explicit cues / all cues" patientNote="How much of the note comes from words actually said, not guesses." />
        <div className="flex items-center justify-center rounded-xl border border-slate-700/70 bg-slate-800/50 p-4">
          <StatusBadge level={level} doctor={complete ? 'note draft complete' : 'stream in progress'} patient={complete ? 'Green — notes ready to review' : 'Yellow — still listening'} />
        </div>
      </Grid>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Live transcript" subtitle="Scripted demo dialogue — plays back at ~0.7 s per utterance.">
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {heard.length === 0 ? <p className="text-xs text-slate-500">Press “Play consultation” to start the simulated stream.</p> : null}
            {heard.map((s) => (
              <div key={s.t} className={`rounded-lg border p-2 text-xs ${s.who === 'patient' ? 'border-slate-700/60 bg-slate-800/40 text-slate-300' : s.who === 'device' ? 'border-purple-500/30 bg-purple-500/10 text-purple-200' : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-100'}`}>
                <span className="mr-2 text-[10px] uppercase tracking-wide text-slate-500">{s.who} · {s.t.toFixed(1)}s</span>
                {s.text}
              </div>
            ))}
          </div>
          <Bar label="Stream progress" value={cursor / SEGMENTS.length} tone="info" />
        </SectionCard>

        <SectionCard
          title="Auto-drafted SOAP note"
          subtitle={isDoctor ? 'Cue-grammar extraction; inferred lines are marked ⚠ for confirmation.' : 'The assistant’s draft of today’s visit, section by section.'}
          right={<StatusBadge level={soap.confidence >= 0.8 ? 'ok' : 'warn'} doctor={`conf ${(soap.confidence * 100).toFixed(0)}%`} patient={soap.confidence >= 0.8 ? 'Green — reliable draft' : 'Yellow — partial draft'} />}
        >
          {['S', 'O', 'A', 'P'].map((sec) => {
            const titles = {
              S: ['Subjective', 'What you told the doctor'],
              O: ['Objective', 'What was measured and examined'],
              A: ['Assessment', 'What the doctor thinks is going on'],
              P: ['Plan', 'What happens next'],
            };
            return (
              <div key={sec} className="rounded-lg border border-slate-700/60 bg-slate-900/50 p-3">
                <h3 className="text-[11px] font-medium uppercase tracking-wide text-cyan-300">
                  {sec} — {isDoctor ? titles[sec][0] : titles[sec][1]}
                </h3>
                {soap.out[sec].length === 0 ? (
                  <p className="mt-1 text-[11px] text-slate-600">awaiting cues…</p>
                ) : (
                  <ul className="mt-1 space-y-1 whitespace-pre-line text-xs text-slate-300">
                    {soap.out[sec].map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </SectionCard>
      </div>
    </PageShell>
  );
}
