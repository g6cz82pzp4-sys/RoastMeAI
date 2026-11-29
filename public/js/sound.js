// Prozedurale Musik & Soundeffekte (Web Audio) – komplett selbst erzeugt, keine Lizenzprobleme.
let sharedCtx = null;
export function audioCtx() {
  if (!sharedCtx) sharedCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (sharedCtx.state === 'suspended') sharedCtx.resume();
  return sharedCtx;
}

function noiseBuffer(ctx, seconds = 1) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

export class AudioEngine {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.out = out;
    this.noise = noiseBuffer(ctx, 2);
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.32;
    this.musicGain.connect(out);
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.6;
    this.sfxGain.connect(out);
    this.nodes = [];
  }

  _track(n) { this.nodes.push(n); return n; }

  kick(t) {
    const { ctx } = this;
    const o = this._track(ctx.createOscillator());
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    g.gain.setValueAtTime(1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(this.musicGain);
    o.start(t); o.stop(t + 0.4);
  }

  noiseHit(t, { freq = 8000, type = 'highpass', dur = 0.05, vol = 0.3, dest } = {}) {
    const { ctx } = this;
    const s = this._track(ctx.createBufferSource());
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(dest || this.musicGain);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  bass(t, freq, dur) {
    const { ctx } = this;
    const o = this._track(ctx.createOscillator());
    o.type = 'sine';
    const g = ctx.createGain();
    o.frequency.setValueAtTime(freq * 1.5, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.7, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    const sh = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = (i / 128) - 1; curve[i] = Math.tanh(x * 2.5); }
    sh.curve = curve;
    o.connect(sh).connect(g).connect(this.musicGain);
    o.start(t); o.stop(t + dur + 0.05);
  }

  lead(t, freq, dur) {
    const { ctx } = this;
    const o = this._track(ctx.createOscillator());
    o.type = 'square';
    o.frequency.value = freq;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(600, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f).connect(g).connect(this.musicGain);
    o.start(t); o.stop(t + dur + 0.05);
  }

  /** Dunkler Trap-Beat in a-Moll, ~140 BPM. */
  music(start, duration, bpm = 140) {
    const step = 60 / bpm / 4; // 16tel
    const roots = [55, 43.65, 49, 41.2]; // A1, F1, G1, E1
    const scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
    const kickPat = [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0];
    const hatPat = [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1];
    const steps = Math.floor(duration / step);
    for (let i = 0; i < steps; i++) {
      const t = start + i * step;
      const s = i % 16;
      const bar = Math.floor(i / 16);
      if (kickPat[s]) this.kick(t);
      if (s === 4 || s === 12) { this.noiseHit(t, { freq: 1800, type: 'bandpass', dur: 0.18, vol: 0.5 }); }
      if (hatPat[s]) this.noiseHit(t, { freq: 9000, dur: s % 2 ? 0.03 : 0.05, vol: 0.12 });
      if (s === 0 || s === 10) this.bass(t, roots[bar % 4], step * (s === 0 ? 8 : 5));
      if (bar % 2 === 1 && s % 3 === 0) this.lead(t, scale[(s + bar * 2) % scale.length], step * 2);
    }
  }

  sfx(name, t = this.ctx.currentTime) {
    const { ctx } = this;
    if (name === 'whoosh') {
      const s = this._track(ctx.createBufferSource());
      s.buffer = this.noise;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(4000, t + 0.35);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.6, t + 0.2); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      s.connect(f).connect(g).connect(this.sfxGain);
      s.start(t); s.stop(t + 0.5);
    } else if (name === 'boom') {
      const o = this._track(ctx.createOscillator());
      const g = ctx.createGain();
      o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(25, t + 1);
      g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      o.connect(g).connect(this.sfxGain); o.start(t); o.stop(t + 1.3);
      this.noiseHit(t, { freq: 400, type: 'lowpass', dur: 0.8, vol: 0.8, dest: this.sfxGain });
    } else if (name === 'horn') {
      // Comedy-Fanfare (Air-Horn-artig)
      [0, 0.18, 0.36].forEach((d, i) => {
        const o = this._track(ctx.createOscillator());
        o.type = 'sawtooth';
        const g = ctx.createGain();
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
        o.frequency.setValueAtTime(i === 2 ? 466 : 440, t + d);
        g.gain.setValueAtTime(0.001, t + d); g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02);
        g.gain.setValueAtTime(0.35, t + d + (i === 2 ? 0.5 : 0.12)); g.gain.exponentialRampToValueAtTime(0.001, t + d + (i === 2 ? 0.7 : 0.16));
        o.connect(f).connect(g).connect(this.sfxGain); o.start(t + d); o.stop(t + d + 0.8);
      });
    } else if (name === 'rimshot') {
      // "Ba-dum-tss"
      [0, 0.16].forEach((d) => {
        const o = this._track(ctx.createOscillator());
        const g = ctx.createGain();
        o.frequency.setValueAtTime(200, t + d); o.frequency.exponentialRampToValueAtTime(120, t + d + 0.1);
        g.gain.setValueAtTime(0.6, t + d); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.15);
        o.connect(g).connect(this.sfxGain); o.start(t + d); o.stop(t + d + 0.2);
      });
      this.noiseHit(t + 0.34, { freq: 7000, dur: 0.6, vol: 0.35, dest: this.sfxGain });
    } else if (name === 'sizzle') {
      this.noiseHit(t, { freq: 5000, dur: 0.9, vol: 0.25, dest: this.sfxGain });
    } else if (name === 'ding') {
      const o = this._track(ctx.createOscillator());
      const g = ctx.createGain();
      o.frequency.value = 1320;
      g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      o.connect(g).connect(this.sfxGain); o.start(t); o.stop(t + 0.7);
    }
  }

  stop() {
    this.nodes.forEach((n) => { try { n.stop(); } catch { /* ignore */ } });
    this.nodes = [];
    this.musicGain.disconnect();
    this.sfxGain.disconnect();
  }
}

/** Kurzer UI-Sound (z. B. beim Ergebnis). */
export function uiSfx(name) {
  try {
    const ctx = audioCtx();
    const e = new AudioEngine(ctx, ctx.destination);
    e.sfx(name);
    setTimeout(() => e.stop(), 2000);
  } catch { /* Audio nicht verfügbar */ }
}
