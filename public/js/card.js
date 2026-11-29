// Roast-Karte als Bild (PNG 1080×1920) – perfekt für Stories, Status & TikTok.
import { W, H, background, flames, embers, wrap, roundRect, photoFrame, brandHeader, levelBadge, burnMeter, footer, loadMascot, loadFonts, levelColors } from './render.js';
import { state } from './core.js';
import { t } from './i18n.js';

export function shareUrl() {
  const base = state.config?.baseUrl || location.origin;
  return state.user ? `${base}/?ref=${state.user.referralCode}` : base;
}
export const shareHost = () => shareUrl().replace(/^https?:\/\//, '');

function drawLines(ctx, lines, x, y, w, h) {
  let size = 46;
  let layout;
  for (; size >= 24; size -= 2) {
    ctx.font = `700 ${size}px Inter, system-ui, sans-serif`;
    layout = lines.map((l) => wrap(ctx, l, w - 60));
    const total = layout.reduce((s, ls) => s + ls.length * size * 1.28 + size * 0.7, 0);
    if (total <= h) break;
  }
  let cy = y;
  ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  layout.forEach((ls) => {
    ctx.fillStyle = '#ff2d55';
    ctx.fillText('🔥', x, cy);
    ctx.fillStyle = '#f7f1ff';
    ls.forEach((l, i) => ctx.fillText(l, x + 60, cy + i * size * 1.28));
    cy += ls.length * size * 1.28 + size * 0.7;
  });
}

export async function renderCard(roast, photo) {
  await loadFonts();
  const mascot = await loadMascot();
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  background(ctx, 1.3, roast.level);
  flames(ctx, 2.1, 0.8);
  embers(ctx, 3.7, 30);
  brandHeader(ctx, mascot, 60);

  let y = 230;
  if (photo) {
    photoFrame(ctx, photo, { x: 90, y, w: W - 180, h: 640, level: roast.level });
    levelBadge(ctx, roast.level, roast.lang, 120, y + 640 - 110);
    // Stempel
    ctx.save();
    ctx.translate(W - 230, y + 90); ctx.rotate(0.2);
    ctx.font = '60px Bungee, Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 8; ctx.strokeStyle = '#ff2d55'; ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = 20;
    roundRect(ctx, -150, -55, 300, 110, 16); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff2d55'; ctx.fillText('ROASTED', 0, 4);
    ctx.restore();
    y += 690;
  } else {
    ctx.drawImage(mascot, W / 2 - 160, y, 320, 352);
    levelBadge(ctx, roast.level, roast.lang, 90, y + 380);
    y += 490;
  }

  // Titel
  ctx.save();
  ctx.font = '62px Bungee, Impact, sans-serif'; ctx.fillStyle = '#fff'; ctx.textBaseline = 'top';
  ctx.shadowColor = levelColors(roast.level)[0]; ctx.shadowBlur = 24;
  const tl = wrap(ctx, `${roast.emoji} ${roast.title}`, W - 180).slice(0, 2);
  tl.forEach((l, i) => ctx.fillText(l, 90, y + i * 72));
  ctx.restore();
  y += tl.length * 72 + 30;

  // Roast-Zeilen
  const closingH = 190;
  const meterH = 110;
  const linesH = H - y - closingH - meterH - 150;
  drawLines(ctx, roast.lines, 90, y, W - 180, linesH);
  y += linesH + 20;

  // Finale
  ctx.save();
  const g = ctx.createLinearGradient(90, y, W - 90, y + closingH);
  g.addColorStop(0, 'rgba(255,45,85,.35)'); g.addColorStop(1, 'rgba(155,92,255,.35)');
  roundRect(ctx, 90, y, W - 180, closingH - 20, 30); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,45,85,.7)'; ctx.stroke();
  ctx.fillStyle = '#fff';
  let size = 44;
  let cl;
  for (; size >= 26; size -= 2) { ctx.font = `900 ${size}px Inter, system-ui, sans-serif`; cl = wrap(ctx, roast.closing, W - 260); if (cl.length * size * 1.25 <= closingH - 60) break; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const startY = y + (closingH - 20 - cl.length * size * 1.25) / 2;
  cl.forEach((l, i) => ctx.fillText(l, W / 2, startY + i * size * 1.25));
  ctx.restore();
  y += closingH;

  burnMeter(ctx, roast.burnScore, 90, y + 40, W - 180, 1, t('burn_score').toUpperCase());
  footer(ctx, `💀 ${shareHost()}`);
  return c;
}

export function canvasToBlob(c, type = 'image/png', q) {
  return new Promise((res) => c.toBlob(res, type, q));
}
