// Gemeinsame Canvas-Zeichenfunktionen für Roast-Karten und Videos (1080×1920, 9:16).
import { mascotSVG } from './mascot.js';

export const W = 1080;
export const H = 1920;
const LEVEL_COLORS = { sanft: ['#9b5cff', '#ff7eb3'], brutal: ['#ff2d55', '#ff8a00'], endgegner: ['#ff2d55', '#9b5cff'], apokalypse: ['#ffcc33', '#ff2d55'] };
const LEVEL_NAMES = { de: { sanft: '😏 SANFT', brutal: '🔥 BRUTAL', endgegner: '💀 ENDGEGNER', apokalypse: '☢️ APOKALYPSE' }, en: { sanft: '😏 GENTLE', brutal: '🔥 BRUTAL', endgegner: '💀 FINAL BOSS', apokalypse: '☢️ APOCALYPSE' } };
export const levelName = (level, lang) => LEVEL_NAMES[lang === 'en' ? 'en' : 'de'][level] || level;
export const levelColors = (level) => LEVEL_COLORS[level] || LEVEL_COLORS.brutal;

let mascotImg = null;
export async function loadMascot() {
  if (mascotImg) return mascotImg;
  const svg = mascotSVG({ cls: 'x' }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="440" ');
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  mascotImg = img;
  return img;
}

export async function loadFonts() {
  try {
    await Promise.all([document.fonts.load('80px Bungee'), document.fonts.load('700 48px Inter'), document.fonts.load('900 48px Inter')]);
  } catch { /* Fallback-Schrift */ }
}

export function background(ctx, t = 0, level = 'brutal') {
  const [c1, c2] = levelColors(level);
  ctx.fillStyle = '#07030b';
  ctx.fillRect(0, 0, W, H);
  const g1 = ctx.createRadialGradient(200 + Math.sin(t * 0.7) * 80, 300, 0, 200, 300, 900);
  g1.addColorStop(0, `${c2}66`); g1.addColorStop(1, 'transparent');
  ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(900, 1500 + Math.cos(t * 0.5) * 60, 0, 900, 1500, 1000);
  g2.addColorStop(0, `${c1}77`); g2.addColorStop(1, 'transparent');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
}

/** Animierte Flammen am unteren Rand. */
export function flames(ctx, t, intensity = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const x = (i / 13) * W;
    const h = (260 + Math.sin(t * 3 + i * 1.7) * 80 + Math.sin(t * 7 + i) * 30) * intensity;
    const g = ctx.createRadialGradient(x, H, 0, x, H - h * 0.4, h);
    g.addColorStop(0, 'rgba(255,240,170,.55)');
    g.addColorStop(0.3, 'rgba(255,120,30,.35)');
    g.addColorStop(0.7, 'rgba(255,45,85,.15)');
    g.addColorStop(1, 'rgba(155,92,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, H, 120, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function embers(ctx, t, count = 40) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const seed = i * 97.13;
    const speed = 120 + (seed % 140);
    const y = H - ((t * speed + seed * 13) % (H * 0.9));
    const x = (seed * 7.7) % W + Math.sin(t * 2 + i) * 30;
    const a = Math.max(0, Math.min(1, (y - H * 0.1) / (H * 0.5)));
    ctx.fillStyle = `rgba(255,${120 + (i % 5) * 20},40,${a})`;
    ctx.shadowColor = '#ff4b2b'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(x, y, 3 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function wrap(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Text so groß wie möglich in eine Box setzen. */
export function fitText(ctx, text, { x, y, w, h, max = 72, min = 30, weight = 800, family = 'Inter', lineHeight = 1.25, align = 'left' }) {
  let size = max;
  let lines;
  for (; size >= min; size -= 2) {
    ctx.font = `${weight} ${size}px ${family}, system-ui, sans-serif`;
    lines = wrap(ctx, text, w);
    if (lines.length * size * lineHeight <= h) break;
  }
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const ax = align === 'center' ? x + w / 2 : x;
  lines.forEach((l, i) => ctx.fillText(l, ax, y + i * size * lineHeight));
  return { size, height: lines.length * size * lineHeight, lines };
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Foto mit "cover"-Zuschnitt in Rahmen zeichnen. */
export function drawCover(ctx, img, x, y, w, h, zoom = 1, panX = 0, panY = 0) {
  const iw = img.width; const ih = img.height;
  const s = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * s; const dh = ih * s;
  ctx.drawImage(img, x + (w - dw) / 2 + panX, y + (h - dh) / 2 + panY, dw, dh);
}

export function photoFrame(ctx, img, { x, y, w, h, r = 48, zoom = 1, panX = 0, panY = 0, level = 'brutal' }) {
  const [c1, c2] = levelColors(level);
  ctx.save();
  ctx.shadowColor = c1; ctx.shadowBlur = 60;
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = '#000'; ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  if (img) drawCover(ctx, img, x, y, w, h, zoom, panX, panY);
  const vg = ctx.createLinearGradient(0, y + h * 0.55, 0, y + h);
  vg.addColorStop(0, 'transparent'); vg.addColorStop(1, 'rgba(7,3,11,.85)');
  ctx.fillStyle = vg; ctx.fillRect(x, y, w, h);
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  const sg = ctx.createLinearGradient(x, y, x + w, y + h);
  sg.addColorStop(0, c1); sg.addColorStop(1, c2);
  ctx.lineWidth = 8; ctx.strokeStyle = sg; ctx.stroke();
  ctx.restore();
}

export function brandHeader(ctx, mascot, y = 70, scale = 1) {
  ctx.save();
  if (mascot) ctx.drawImage(mascot, 70, y - 10, 110 * scale, 121 * scale);
  ctx.font = `${64 * scale}px Bungee, Impact, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ROAST ME', 200, y + 52 * scale);
  const wme = ctx.measureText('ROAST ME ').width;
  ctx.fillStyle = '#ff2d55';
  ctx.fillText('AI', 200 + wme, y + 52 * scale);
  ctx.restore();
}

export function levelBadge(ctx, level, lang, x, y) {
  const [c1, c2] = levelColors(level);
  ctx.save();
  ctx.font = '900 40px Inter, system-ui, sans-serif';
  const label = levelName(level, lang);
  const w = ctx.measureText(label).width + 60;
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.shadowColor = c1; ctx.shadowBlur = 30;
  roundRect(ctx, x, y, w, 76, 38); ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 30, y + 40);
  ctx.restore();
  return w;
}

export function burnMeter(ctx, score, x, y, w, progress = 1, label = 'BURN-SCORE') {
  ctx.save();
  ctx.font = '800 36px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillText(`🔥 ${label}`, x, y);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(score * progress)}/100`, x + w, y);
  roundRect(ctx, x, y + 18, w, 30, 15); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#ffd166'); g.addColorStop(0.4, '#ff7b00'); g.addColorStop(0.75, '#ff2d55'); g.addColorStop(1, '#b00040');
  ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = 20;
  roundRect(ctx, x, y + 18, Math.max(30, w * (score / 100) * progress), 30, 15); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
}

export function footer(ctx, url, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '700 34px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(url, W / 2, H - 70);
  ctx.restore();
}
