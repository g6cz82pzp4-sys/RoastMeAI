// Werbung (optional) & PWA-Installation
import { state, esc, toast } from './core.js';
import { t } from './i18n.js';

// ---------- Werbung (nur kostenlose Nutzer + nach Einwilligung) ----------
let adsLoaded = false;
export function adsAllowed() {
  if (!state.config?.ads) return false;
  if (state.user?.vip) return false;
  try { return localStorage.getItem('rm_ads_consent') === 'yes'; } catch { return false; }
}
export function adSlotHTML() {
  if (!adsAllowed()) return '';
  return `<div class="ad-slot" data-label="${t('ad_label')}"><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(state.config.ads.client)}" data-ad-slot="${esc(state.config.ads.slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins></div>`;
}
export function activateAds(root) {
  if (!adsAllowed() || !root.querySelector('.adsbygoogle')) return;
  if (!adsLoaded) {
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(state.config.ads.client)}`;
    s.crossOrigin = 'anonymous';
    document.head.appendChild(s);
    adsLoaded = true;
  }
  root.querySelectorAll('.adsbygoogle:not([data-adsbygoogle-status])').forEach(() => { try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* ignore */ } });
}

// ---------- PWA-Installation ----------
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; document.dispatchEvent(new CustomEvent('installable')); });
export function canInstall() { return Boolean(deferredPrompt); }
export async function install() {
  if (!deferredPrompt) { toast(t('install_ios')); return; }
  deferredPrompt.prompt();
  await deferredPrompt.userChoice.catch(() => {});
  deferredPrompt = null;
}

