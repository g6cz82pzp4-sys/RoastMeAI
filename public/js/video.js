// Animiertes Roast-Video (9:16) mit animierten Untertiteln, Soundeffekten, Musik und KI-Stimme.
// Wird komplett im Browser gerendert (Canvas + Web Audio + MediaRecorder) – das Foto verlässt das Gerät nicht.
import { W, H, background, flames, embers, wrap, roundRect, photoFrame, brandHeader, levelBadge, burnMeter, footer, loadMascot, loadFonts, levelColors } from './render.js';
import { audioCtx, AudioEngine } from './sound.js';
import { voiceSource } from './voice.js';
import { shareHost } from './card.js';
import { t } from './i18n.js';

const OUT_W = 720;
const OUT_H = 1280;
const INTRO = 2.2;
const OUTRO = 3.2;

export function pickMime() {
  const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return types.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
}
export const videoSupported = () => Boolean(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && pickMime());

function buildTimeline(roast, duration) {
  const segments = [
    { text: `${roast.emoji} ${roast.title}`, kind: 'title' },
    ...roast.lines.map((l) => ({ text: l, kind: 'line' })),
    { text: roast.closing, kind: 'closing' },
  ];
  const totalChars = segments.reduce((s, x) => s + x.text.length + 12, 0);
  let tcur = 0;
  for (const s of segments) {
    s.start = tcur;
    s.dur = ((s.text.length + 12) / totalChars) * duration;
    tcur += s.dur;
    const words = s.text.split(/\s+/);
    s.chunks = [];
    for (let i = 0; i < words.length; i += 4) s.chunks.push(words.slice(i, i + 4));
    const wc = words.length;
    s.wordTimes = words.map((_, i) => s.start + (i / wc) * s.dur);
  }
  return segments;
}

function drawSubtitle(ctx, seg, now, level) {
  const [c1] = levelColors(level);
  const words = seg.text.split(/\s+/);
  let active = 0;
  for (let i = 0; i < words.length; i++) if (now >= seg.wordTimes[i]) active = i;
  const chunkIdx = Math.floor(active / 4);
  const chunk = seg.chunks[chunkIdx] || [];
  const isClosing = seg.kind === 'closing';
  const size = isClosing ? 84 : 76;
  ctx.save();
  ctx.font = `900 ${size}px Inter, system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  const lines = wrap(ctx, chunk.join(' '), W - 180);
  const boxH = lines.length * size * 1.2 + 70;
  const y0 = 1300 - boxH / 2;
  roundRect(ctx, 70, y0, W - 140, boxH, 36);
  ctx.fillStyle = isClosing ? 'rgba(255,45,85,.88)' : 'rgba(10,4,16,.82)';
  ctx.shadowColor = c1; ctx.shadowBlur = 40; ctx.fill();
  ctx.shadowBlur = 0;
  // Wörter einzeln zeichnen, aktives Wort hervorheben (Karaoke-Stil)
  let wi = chunkIdx * 4;
  lines.forEach((ln, li) => {
    const lw = ctx.measureText(ln).width;
    let x = W / 2 - lw / 2;
    const y = y0 + 35 + size * 0.6 + li * size * 1.2;
    for (const w of ln.split(' ')) {
      const ww = ctx.measureText(w).width;
      const isActive = wi === active;
      const age = now - (seg.wordTimes[wi] ?? 0);
      const pop = isActive ? 1 + Math.max(0, 0.18 - age * 0.9) : 1;
      ctx.save();
      ctx.translate(x + ww / 2, y);
      ctx.scale(pop, pop);
      ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineJoin = 'round';
      ctx.textAlign = 'center';
      ctx.strokeText(w, 0, 0);
      ctx.fillStyle = isActive ? (isClosing ? '#fff' : '#ffcc33') : wi < active ? '#fff' : 'rgba(255,255,255,.55)';
      ctx.fillText(w, 0, 0);
      ctx.restore();
      x += ww + ctx.measureText(' ').width;
      wi++;
    }
  });
  ctx.restore();
}

/**
 * @param {object} roast
 * @param {CanvasImageSource|null} photo
 * @param {{ voiceBuffer?: AudioBuffer, voice?: string, onProgress?: (p:number)=>void }} opts
 */
export async function generateVideo(roast, photo, { voiceBuffer, voice, onProgress } = {}) {
  await loadFonts();
  const mascot = await loadMascot();
  const mime = pickMime();
  if (!mime) throw new Error('unsupported');

  const canvas = document.createElement('canvas');
  canvas.width = OUT_W; canvas.height = OUT_H;
  const ctx = canvas.getContext('2d');
  ctx.scale(OUT_W / W, OUT_H / H);

  const actx = audioCtx();
  const dest = actx.createMediaStreamDestination();
  const mix = actx.createGain();
  mix.connect(dest);
  const monitor = actx.createGain();
  monitor.gain.value = 0.7;
  mix.connect(monitor).connect(actx.destination);
  const engine = new AudioEngine(actx, mix);

  const words = [roast.title, ...roast.lines, roast.closing].join(' ').split(/\s+/).length;
  let voiceDur = 0;
  let voiceSrc = null;
  if (voiceBuffer) {
    const v = voiceSource(actx, voiceBuffer, voice, mix);
    voiceSrc = v.source;
    voiceDur = v.duration;
  }
  const mainDur = Math.max(6, voiceDur || words / 2.6 + 1);
  const total = INTRO + mainDur + OUTRO;
  const timeline = buildTimeline(roast, mainDur);
  const closingSeg = timeline[timeline.length - 1];

  const stream = canvas.captureStream(30);
  dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 160_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise((resolve) => { rec.onstop = resolve; });

  // Audio-Spur planen
  const a0 = actx.currentTime + 0.15;
  engine.sfx('whoosh', a0);
  engine.sfx('boom', a0 + 0.5);
  engine.music(a0 + INTRO - 0.4, mainDur + OUTRO);
  timeline.forEach((s, i) => { if (i > 0 && s.kind === 'line') engine.sfx('whoosh', a0 + INTRO + s.start - 0.1); });
  engine.sfx('boom', a0 + INTRO + closingSeg.start);
  engine.sfx('rimshot', a0 + INTRO + mainDur - 0.1);
  engine.sfx('horn', a0 + INTRO + mainDur + 0.6);
  if (voiceSrc) voiceSrc.start(a0 + INTRO);

  rec.start(250);
  const startPerf = performance.now() + 150;

  await new Promise((resolve) => {
    const frame = () => {
      const now = (performance.now() - startPerf) / 1000;
      const tt = Math.max(0, now);
      onProgress?.(Math.min(1, tt / total));
      background(ctx, tt, roast.level);
      flames(ctx, tt, 0.9 + Math.sin(tt * 2) * 0.1);
      embers(ctx, tt, 36);

      if (tt < INTRO) {
        // INTRO: Maskottchen fliegt rein, Logo + Stufe
        const p = Math.min(1, tt / 0.8);
        const ease = 1 - Math.pow(1 - p, 3);
        ctx.save();
        ctx.translate(W / 2, 760);
        ctx.rotate((1 - ease) * -0.6);
        const s = 0.3 + ease * 0.9 + Math.sin(tt * 6) * 0.02;
        ctx.scale(s, s);
        ctx.drawImage(mascot, -250, -275, 500, 550);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = Math.min(1, Math.max(0, (tt - 0.5) / 0.4));
        ctx.font = '120px Bungee, Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = 50; ctx.fillStyle = '#fff';
        ctx.fillText('ROAST ME', W / 2, 1160);
        ctx.fillStyle = '#ff2d55'; ctx.fillText('AI', W / 2, 1290);
        ctx.restore();
        if (tt > 1) {
          const bx = W / 2 - 220 + Math.max(0, 1.3 - tt) * -800;
          levelBadge(ctx, roast.level, roast.lang, bx, 1420);
        }
      } else if (tt < INTRO + mainDur) {
        // HAUPTTEIL: Foto mit Ken-Burns-Zoom + Untertitel
        const m = tt - INTRO;
        const p = m / mainDur;
        const sinceClosing = m - closingSeg.start;
        const shake = sinceClosing > 0 && sinceClosing < 0.5 ? (Math.random() - 0.5) * 30 * (1 - sinceClosing * 2) : 0;
        brandHeader(ctx, mascot, 50, 0.8);
        ctx.save(); ctx.translate(shake, shake * 0.6);
        photoFrame(ctx, photo, { x: 110, y: 200, w: W - 220, h: 860, zoom: 1.05 + p * 0.15, panX: Math.sin(m * 0.4) * 30, panY: Math.cos(m * 0.3) * 20, level: roast.level });
        if (!photo) ctx.drawImage(mascot, W / 2 - 200, 380, 400, 440);
        ctx.restore();
        const seg = timeline.find((s) => m >= s.start && m < s.start + s.dur) || closingSeg;
        drawSubtitle(ctx, seg, m, roast.level);
        // Fortschrittspunkte
        timeline.forEach((s, i) => {
          ctx.beginPath();
          ctx.arc(W / 2 - (timeline.length - 1) * 18 + i * 36, 1560, 9, 0, Math.PI * 2);
          ctx.fillStyle = s === seg ? '#ff2d55' : m > s.start ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.25)';
          ctx.fill();
        });
        burnMeter(ctx, roast.burnScore, 110, 1660, W - 220, Math.min(1, p * 1.1), t('burn_score').toUpperCase());
        footer(ctx, `💀 ${shareHost()}`, 0.8);
      } else {
        // OUTRO: Burn-Score groß + Call-to-Action
        const o = tt - INTRO - mainDur;
        const p = Math.min(1, o / 0.6);
        ctx.save();
        ctx.translate(W / 2, 520); const s = 0.6 + p * 0.4; ctx.scale(s, s);
        ctx.drawImage(mascot, -230, -253, 460, 506);
        ctx.restore();
        ctx.save();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '230px Bungee, Impact, sans-serif'; ctx.fillStyle = '#fff'; ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = 60;
        ctx.fillText(`${Math.round(roast.burnScore * p)}`, W / 2, 1000);
        ctx.font = '800 48px Inter, system-ui, sans-serif'; ctx.shadowBlur = 0; ctx.fillStyle = '#ffcc33';
        ctx.fillText(`/100 ${t('burn_score').toUpperCase()}`, W / 2, 1140);
        ctx.font = '900 64px Inter, system-ui, sans-serif'; ctx.fillStyle = '#fff';
        ctx.globalAlpha = Math.min(1, Math.max(0, (o - 0.6) / 0.4));
        ctx.fillText(roast.lang === 'en' ? 'Do you dare? 👀' : 'Traust du dich? 👀', W / 2, 1320);
        ctx.font = '700 40px Inter, system-ui, sans-serif'; ctx.fillStyle = '#b5a6c9';
        ctx.fillText(roast.lang === 'en' ? 'Your selfie. Your choice. Your doom.' : 'Dein Selfie. Deine Entscheidung. Dein Untergang.', W / 2, 1420);
        ctx.restore();
        ctx.save();
        ctx.font = '64px Bungee, Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff2d55'; ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = 30;
        ctx.fillText(shareHost(), W / 2, 1600);
        ctx.restore();
      }

      if (tt >= total) return resolve();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });

  rec.stop();
  await done;
  engine.stop();
  try { voiceSrc?.stop(); } catch { /* bereits beendet */ }
  mix.disconnect(); monitor.disconnect();
  stream.getTracks().forEach((tr) => tr.stop());
  const type = mime.split(';')[0];
  return { blob: new Blob(chunks, { type }), ext: type === 'video/mp4' ? 'mp4' : 'webm', type };
}
