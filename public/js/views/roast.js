import { state, api, esc, toast, toastError, go, requireLogin, setQuota, ApiError, errorText } from '../core.js';
import { t, getLang } from '../i18n.js';
import { mascotSVG } from '../mascot.js';
import { photoPicker } from './photo-picker.js';

const LEVELS = [['sanft', '😏'], ['brutal', '🔥'], ['endgegner', '💀'], ['apokalypse', '☢️']];

export async function render(root, { query }) {
  if (!requireLogin()) return;
  const u = state.user;
  const q = state.quota || {};
  let level = LEVELS.some(([l]) => l === query.get('level')) ? query.get('level') : 'brutal';
  const challengeKind = ['daily', 'weekly'].includes(query.get('challenge')) ? query.get('challenge') : '';
  const hasPremium = u.vip || u.premiumCredits > 0;
  const minAge = state.config?.minAge || 18;

  let challengeTheme = '';
  if (challengeKind) {
    try { const c = await api('/challenges'); challengeTheme = c[challengeKind].theme[getLang()]; } catch { /* ignore */ }
  }

  root.innerHTML = `
    <h1 class="display center" style="font-size:26px;margin:6px 0 14px">${t('roast_title')}</h1>
    ${challengeTheme ? `<div class="card glow-violet" style="margin-bottom:14px"><span class="badge gold">🏆 ${t(challengeKind === 'daily' ? 'daily_challenge' : 'weekly_challenge')}</span><div style="font-weight:800;margin-top:6px">${esc(challengeTheme)}</div></div>` : ''}
    <div id="picker"></div>

    <h2 class="section-title">🌶️ Level</h2>
    <div class="levels">
      ${LEVELS.map(([l, e]) => `<button class="level ${l === level ? 'selected' : ''}" data-level="${l}" type="button">
        ${l === 'apokalypse' && !hasPremium ? '<span class="lock">🔒</span>' : ''}
        <span class="e">${e}</span><b>${t(`level_${l}`)}</b><small>${t(`level_${l}_d`)}</small></button>`).join('')}
    </div>

    <div class="toggle-row" id="premium-row">
      <div><b>💎 ${t('premium_toggle')}</b><div class="small muted">${t('premium_toggle_d')}</div></div>
      <label class="switch"><input type="checkbox" id="premium"><span></span></label>
    </div>

    <label class="field" style="margin-top:14px"><span>${t('context_label')}</span>
      <input type="text" id="context" maxlength="140" placeholder="${esc(t('context_ph'))}"></label>

    <label class="check"><input type="checkbox" id="consent"><span>${t('consent_self', { age: minAge })}</span></label>
    ${challengeKind ? `<label class="check"><input type="checkbox" id="challenge" checked><span>${t('challenge_mode')}</span></label>` : ''}

    <div class="small muted center" style="margin:6px 0 12px">${u.vip ? '👑 VIP' : `⚡ ${q.freeLeft ?? 0}/${q.freePerDay ?? 3} ${t('free_left')} · 💎 ${u.premiumCredits}`}</div>
    <button class="btn" id="go" style="font-size:19px;padding:20px">${t('start_roast')}</button>
    <p class="small muted center">🔒 ${t('photo_local')}</p>`;

  const picker = photoPicker(root.querySelector('#picker'));
  const premiumEl = root.querySelector('#premium');

  const syncPremium = () => {
    if (level === 'apokalypse') { premiumEl.checked = true; premiumEl.disabled = true; } else premiumEl.disabled = false;
  };
  syncPremium();

  root.querySelectorAll('.level').forEach((b) => b.addEventListener('click', () => {
    level = b.dataset.level;
    root.querySelectorAll('.level').forEach((x) => x.classList.toggle('selected', x === b));
    if (level === 'apokalypse' && !hasPremium) toast(t('need_premium'));
    syncPremium();
  }));

  root.querySelector('#go').addEventListener('click', async () => {
    const blob = picker.getBlob();
    if (!blob) return toast(t('errors.photo_required'), 'error');
    if (!root.querySelector('#consent').checked) return toast(t('errors.consent_self_required'), 'error');
    const premium = premiumEl.checked || level === 'apokalypse';
    if (premium && !hasPremium) {
      toast(t('need_premium'), 'error');
      return go('#/shop');
    }
    const form = new FormData();
    form.append('photo', blob, 'selfie.jpg');
    form.append('level', level);
    form.append('lang', getLang());
    form.append('premium', premium ? '1' : '0');
    form.append('consentSelf', '1');
    form.append('context', root.querySelector('#context').value);
    if (challengeKind && root.querySelector('#challenge')?.checked) form.append('challenge', challengeKind);

    const photoCanvas = picker.getCanvas();
    const overlay = showRoasting(root);
    picker.scanning(true);
    try {
      const d = await api('/roasts', { method: 'POST', form });
      state.photos.set(d.roast.id, photoCanvas);
      state.lastRoast = d.roast;
      setQuota(d.quota);
      overlay.finish();
      go(`#/result/${d.roast.id}`);
    } catch (e) {
      overlay.cancel();
      picker.scanning(false);
      if (e instanceof ApiError && (e.code === 'free_limit_reached' || e.code === 'premium_required')) {
        toast(errorText(e), 'error');
        go('#/shop');
      } else toastError(e);
    }
  });

  return () => picker.destroy();
}

function showRoasting(root) {
  const msgs = t('roasting_msgs');
  const el = document.createElement('div');
  el.className = 'modal-back';
  el.style.alignItems = 'center';
  el.innerHTML = `<div class="roasting" style="max-width:420px;padding:20px">
    ${mascotSVG({ talking: true })}
    <div class="msg">${msgs[0]}</div>
    <div class="progress"><i></i></div></div>`;
  document.getElementById('modals').appendChild(el);
  let i = 0;
  let p = 5;
  const bar = el.querySelector('.progress i');
  const msg = el.querySelector('.msg');
  const iv = setInterval(() => {
    i = (i + 1) % msgs.length;
    msg.textContent = msgs[i];
    p = Math.min(92, p + (100 - p) * 0.12);
    bar.style.width = `${p}%`;
  }, 1800);
  bar.style.width = '8%';
  if (navigator.vibrate) navigator.vibrate(30);
  return {
    finish() { clearInterval(iv); bar.style.width = '100%'; setTimeout(() => el.remove(), 250); },
    cancel() { clearInterval(iv); el.remove(); },
  };
}
