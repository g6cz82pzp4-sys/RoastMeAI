// Teilen auf TikTok, Instagram, WhatsApp & Co. über das native Teilen-Menü (Android/Samsung) mit Datei.
import { toast } from './core.js';
import { t, getLang } from './i18n.js';

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function shareFile(blob, filename, text, url) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `${text} ${url || ''}`.trim() });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'aborted';
    }
  }
  download(blob, filename);
  return 'downloaded';
}

const HINTS = {
  de: { tiktok: 'Gespeichert! Öffne TikTok → „+“ → Upload.', instagram: 'Gespeichert! Öffne Instagram → Story/Reel → aus Galerie wählen.' },
  en: { tiktok: 'Saved! Open TikTok → “+” → Upload.', instagram: 'Saved! Open Instagram → Story/Reel → pick from gallery.' },
};

/** target: 'tiktok' | 'instagram' | 'whatsapp' | 'more' */
export async function shareTo(target, { blob, filename, text, url }) {
  if (target === 'whatsapp' && !blob) {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
    return;
  }
  if (!blob) {
    if (navigator.share) { try { await navigator.share({ text, url }); } catch { /* abgebrochen */ } } else window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
    return;
  }
  const r = await shareFile(blob, filename, text, url);
  if (r === 'downloaded') {
    if (target === 'whatsapp') window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
    toast(HINTS[getLang()][target] || t('copied'), 'ok');
  }
}

export function shareButtonsHTML() {
  return `<div class="share-row">
    <button data-share="tiktok"><span class="e" style="background:#000;border:1px solid #25f4ee;box-shadow:2px 2px 0 #fe2c55">♪</span>TikTok</button>
    <button data-share="instagram"><span class="e" style="background:linear-gradient(45deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)">◎</span>Instagram</button>
    <button data-share="whatsapp"><span class="e" style="background:#25d366">✆</span>WhatsApp</button>
    <button data-share="more"><span class="e" style="background:#9b5cff">⋯</span>${t('share')}</button>
  </div>`;
}
