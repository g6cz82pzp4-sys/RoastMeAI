// Sprachausgabe: KI-Stimmen (ElevenLabs über unseren Server) + lustige Effekt-Stimmen per Web Audio.
import { api, state } from './core.js';
import { audioCtx } from './sound.js';
import { getLang } from './i18n.js';

export const AI_VOICES = ['announcer', 'diva', 'villain', 'grandpa'];
export const FX_VOICES = { chipmunk: { base: 'announcer', rate: 1.45 }, demon: { base: 'villain', rate: 0.72, distort: true }, robot: { base: 'announcer', rate: 1, ring: 55 } };
export const ALL_VOICES = [...AI_VOICES, ...Object.keys(FX_VOICES)];

const bufferCache = new Map(); // `${roastId}:${baseVoice}` → AudioBuffer

export function baseVoice(voice) {
  return FX_VOICES[voice]?.base || voice;
}

/** Holt (einmalig) die KI-Sprachausgabe als dekodierten AudioBuffer. */
export async function getVoiceBuffer(roastId, voice) {
  const base = baseVoice(voice);
  const key = `${roastId}:${base}`;
  if (bufferCache.has(key)) return bufferCache.get(key);
  const res = await api(`/roasts/${roastId}/voice`, { method: 'POST', body: { voice: base }, raw: true });
  const arr = await res.arrayBuffer();
  const buf = await audioCtx().decodeAudioData(arr);
  bufferCache.set(key, buf);
  return buf;
}

/** Baut die Effektkette und verbindet sie mit `dest`. Gibt {source, duration} zurück. */
export function voiceSource(ctx, buffer, voice, dest) {
  const fx = FX_VOICES[voice] || {};
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = fx.rate || (voice === 'villain' ? 0.94 : 1);
  let node = src;
  if (fx.distort) {
    const sh = ctx.createWaveShaper();
    const c = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; c[i] = ((Math.PI + 30) * x) / (Math.PI + 30 * Math.abs(x)); }
    sh.curve = c;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800;
    node.connect(sh); sh.connect(lp); node = lp;
  }
  if (fx.ring) {
    const ring = ctx.createGain(); ring.gain.value = 0;
    const osc = ctx.createOscillator(); osc.frequency.value = fx.ring; osc.connect(ring.gain); osc.start();
    src.addEventListener('ended', () => osc.stop());
    node.connect(ring); node = ring;
  }
  const out = ctx.createGain(); out.gain.value = 1.1;
  node.connect(out).connect(dest);
  return { source: src, duration: buffer.duration / src.playbackRate.value };
}

let current = null;
export function stopVoice() {
  try { current?.stop(); } catch { /* ignore */ }
  current = null;
  speechSynthesis?.cancel();
}

export async function playAiVoice(roastId, voice, onEnd) {
  stopVoice();
  const ctx = audioCtx();
  const buf = await getVoiceBuffer(roastId, voice);
  const { source } = voiceSource(ctx, buf, voice, ctx.destination);
  source.onended = () => { if (current === source) current = null; onEnd?.(); };
  current = source;
  source.start();
}

/** Fallback: Gerätestimme (Web Speech API) mit Tonhöhe/Tempo als „lustige Stimmen“. */
export function playDeviceVoice(text, voice, onEnd) {
  stopVoice();
  if (!('speechSynthesis' in window)) return false;
  const u = new SpeechSynthesisUtterance(text);
  const lang = getLang() === 'en' ? 'en' : 'de';
  u.lang = lang === 'en' ? 'en-US' : 'de-DE';
  const pv = { announcer: [1, 1.05], diva: [1.5, 1.05], villain: [0.4, 0.85], grandpa: [0.7, 0.8], chipmunk: [2, 1.4], demon: [0.1, 0.75], robot: [0.9, 1.15] }[voice] || [1, 1];
  u.pitch = pv[0]; u.rate = pv[1];
  const v = speechSynthesis.getVoices().find((x) => x.lang?.toLowerCase().startsWith(lang));
  if (v) u.voice = v;
  u.onend = () => onEnd?.();
  speechSynthesis.speak(u);
  return true;
}

export function roastText(r) {
  return [r.title, ...r.lines, r.closing].join('. ');
}

export const voiceAvailable = () => Boolean(state.config?.features?.tts);
