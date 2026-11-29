import { state, api, esc, tilt, go } from '../core.js';
import { t, getLang } from '../i18n.js';
import { mascotSVG } from '../mascot.js';
import { adSlotHTML, activateAds, canInstall, install } from '../extras.js';

export async function render(root) {
  const u = state.user;
  const q = state.quota;
  root.innerHTML = `
    <section class="hero">
      <div class="mascot-wrap">${mascotSVG()}</div>
      <h1 class="title-xl">ROAST ME<br>AI</h1>
      <p class="slogan">${t('slogan')}</p>
      <a class="btn" href="#/roast" style="font-size:19px;padding:20px">${t('cta_roast')}</a>
      ${u ? `
      <div class="stats-row">
        <div class="stat"><b>${u.vip ? '∞' : q?.freeLeft ?? '–'}</b><span>${t('free_left')}</span></div>
        <div class="stat"><b>${u.premiumCredits}</b><span>💎 ${t('premium')}</span></div>
        <div class="stat"><b>${u.videoCredits}</b><span>🎬 ${t('videos')}</span></div>
      </div>` : '<div style="height:16px"></div>'}
    </section>

    <div id="challenge-teaser"></div>

    <div class="btn-row">
      <a class="btn violet" href="#/battle">⚔️ ${t('nav_battle')}</a>
      <a class="btn ghost" href="#/flame">🔥 ${t('nav_flame').split(' ').pop()}</a>
    </div>

    <h2 class="section-title">💡 ${t('how_title')}</h2>
    <div class="card tilt">
      <div class="list-row"><span style="font-size:28px">📸</span><b style="flex:1">${t('how_1')}</b></div>
      <div class="list-row"><span style="font-size:28px">🌶️</span><b style="flex:1">${t('how_2')}</b></div>
      <div class="list-row"><span style="font-size:28px">🚀</span><b style="flex:1">${t('how_3')}</b></div>
    </div>

    <div class="levels" style="margin-top:14px">
      ${['sanft', 'brutal', 'endgegner', 'apokalypse'].map((l) => `
        <a class="level tilt" data-level="${l}" href="#/roast?level=${l}" style="text-decoration:none;color:inherit">
          <span class="e">${{ sanft: '😏', brutal: '🔥', endgegner: '💀', apokalypse: '☢️' }[l]}</span>
          <b>${t(`level_${l}`)}</b><small>${t(`level_${l}_d`)}</small>
        </a>`).join('')}
    </div>

    ${adSlotHTML()}

    ${!u?.vip ? `<a class="card glow-red tilt" href="#/shop" style="display:flex;gap:14px;align-items:center;text-decoration:none;color:inherit;margin-top:16px">
      <span style="font-size:40px">👑</span><div><b class="display">VIP</b><div class="small muted">${t('prod_vip_monthly', { v: 20 })}</div></div></a>` : ''}

    <div id="install-slot"></div>

    <nav class="footer-links">
      <a href="#/legal/imprint">${t('legal_imprint')}</a><a href="#/legal/privacy">${t('legal_privacy')}</a>
      <a href="#/legal/terms">${t('legal_terms')}</a><a href="#/legal/community">${t('legal_community')}</a>
    </nav>`;

  tilt(root);
  activateAds(root);

  const showInstall = () => {
    const slot = root.querySelector('#install-slot');
    if (!slot || !canInstall()) return;
    slot.innerHTML = `<button class="btn ghost" style="margin-top:16px">${t('install_app')}</button>`;
    slot.querySelector('button').addEventListener('click', install);
  };
  showInstall();
  document.addEventListener('installable', showInstall);

  try {
    const c = await api('/challenges');
    const d = c.daily;
    const el = root.querySelector('#challenge-teaser');
    if (el) {
      el.innerHTML = `<div class="card glow-violet challenge-teaser tilt" role="button" tabindex="0">
        <span class="big-emoji">🏆</span>
        <div style="flex:1"><span class="badge gold">${t('daily_challenge')}</span>
          <div style="font-weight:800;font-size:17px;margin-top:6px">${esc(d.theme[getLang()])}</div>
          <div class="small muted">${d.participants} ${t('participants')}</div></div>
        <span style="font-size:22px">›</span></div>`;
      el.firstElementChild.addEventListener('click', () => go('#/challenges'));
      tilt(el);
    }
  } catch { /* optional */ }

  return () => document.removeEventListener('installable', showInstall);
}
