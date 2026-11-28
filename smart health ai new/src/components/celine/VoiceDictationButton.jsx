import { useEffect, useRef } from 'react';
/** VoiceDictationButton: hands-free speech-to-text into any text target. */
export default function VoiceDictationButton({ onText, label = 'Dictate' }) {
  const recRef = useRef(null);
  const supported = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  useEffect(() => () => { try { recRef.current && recRef.current.stop(); } catch { /* noop */ } }, []);
  if (!supported) return null;
  const toggle = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (recRef.current) { try { recRef.current.stop(); } catch { /* noop */ } recRef.current = null; return; }
    const rec = new SR(); rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 1;
    rec.onresult = (e) => { const t = e.results[0][0].transcript; if (t && onText) onText(t); recRef.current = null; };
    rec.onend = () => { recRef.current = null; }; rec.onerror = () => { recRef.current = null; };
    recRef.current = rec; try { rec.start(); } catch { recRef.current = null; }
  };
  return (<button type="button" className="btn mic-btn" onClick={toggle} title="Hands-free dictation">Mic {label}</button>);
}
