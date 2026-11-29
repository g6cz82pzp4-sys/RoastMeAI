import { state, api, esc, toast, toastError, go, refreshMe, getReferral, modal, ApiError } from '../core.js';
import { t, getLang } from '../i18n.js';
import { mascotSVG } from '../mascot.js';

function afterLogin() {
  const target = sessionStorage.getItem('rm_after_login') || '#/';
  sessionStorage.removeItem('rm_after_login');
  go(target === '#/login' || target === '#/register' ? '#/' : target);
}

function consentFields(minAge) {
  return `
    <label class="field"><span>${t('birthdate')}</span><input type="date" id="birthdate" required max="${new Date().toISOString().slice(0, 10)}"></label>
    <p class="small muted" style="margin:-6px 0 10px">${t('age_hint', { age: minAge })}</p>
    <label class="check"><input type="checkbox" id="terms"><span>${t('accept_terms')}</span></label>
    <label class="check"><input type="checkbox" id="aic"><span class="small">${t('accept_ai')}</span></label>
    <label class="check"><input type="checkbox" id="mkt"><span class="small">${t('marketing')}</span></label>`;
}

function readConsent(scope) {
  return {
    birthdate: scope.querySelector('#birthdate').value,
    acceptTerms: scope.querySelector('#terms').checked,
    acceptAi: scope.querySelector('#aic').checked,
    marketing: scope.querySelector('#mkt').checked,
    lang: getLang(),
    referral: getReferral(),
  };
}

// ---------- Google Identity Services ----------
let gsiLoading = null;
function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gsiLoading) {
    gsiLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true; s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  return gsiLoading;
}

async function handleGoogleCredential(credential) {
  try {
    await api('/auth/google', { method: 'POST', body: { credential } });
    await refreshMe();
    afterLogin();
  } catch (e) {
    if (e instanceof ApiError && e.code === 'signup_details_required') {
      // Neues Konto via Google → Alter & Einwilligungen abfragen
      const m = modal(`<h3>👋 ${esc(e.data.name || '')}</h3>
        <label class="field"><span>${t('display_name')}</span><input type="text" id="dn" maxlength="40" value="${esc(e.data.name || '')}"></label>
        ${consentFields(state.config.minAge)}
        <button class="btn" id="ok">${t('finish_signup')}</button>`);
      m.el.querySelector('#ok').addEventListener('click', async () => {
        try {
          await api('/auth/google', { method: 'POST', body: { credential, displayName: m.el.querySelector('#dn').value, ...readConsent(m.el) } });
          m.close();
          await refreshMe();
          afterLogin();
        } catch (err) {
          if (err instanceof ApiError && err.code === 'google_invalid') { m.close(); toast(t('errors.google_invalid'), 'error'); } else toastError(err);
        }
      });
    } else toastError(e);
  }
}

async function mountGoogle(el) {
  if (!state.config?.googleClientId) { el.remove(); return; }
  try {
    await loadGsi();
    window.google.accounts.id.initialize({ client_id: state.config.googleClientId, callback: (r) => handleGoogleCredential(r.credential), ux_mode: 'popup' });
    window.google.accounts.id.renderButton(el, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: Math.min(400, el.clientWidth || 320), locale: getLang() });
  } catch {
    el.innerHTML = `<p class="small muted center">Google nicht erreichbar.</p>`;
  }
}

export async function render(root, { params, query }) {
  const mode = params[0];
  if (state.user && (mode === 'login' || mode === 'register')) return afterLogin();
  const minAge = state.config?.minAge || 18;
  const head = `<div class="mascot-wrap" style="margin-bottom:0">${mascotSVG({ cls: 'mascot' }).replace('class="mascot"', 'class="mascot" style="width:120px"')}</div>`;

  if (mode === 'verify') {
    root.innerHTML = `${head}<div class="card center"><p>${t('loading')}</p></div>`;
    try { await api('/auth/verify', { method: 'POST', body: { token: query.get('token') } }); toast(t('verify_ok'), 'ok'); await refreshMe(); go('#/'); } catch (e) { toastError(e); go('#/'); }
    return;
  }

  if (mode === 'forgot') {
    root.innerHTML = `${head}<div class="card"><h2 class="display">${t('forgot')}</h2>
      <form id="f"><label class="field"><span>${t('email')}</span><input type="email" id="email" required autocomplete="email"></label><button class="btn">${t('reset_send')}</button></form>
      <p class="center"><a href="#/login">${t('back')}</a></p></div>`;
    root.querySelector('#f').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api('/auth/forgot', { method: 'POST', body: { email: root.querySelector('#email').value } }); toast(t('reset_sent'), 'ok'); go('#/login'); } catch (err) { toastError(err); }
    });
    return;
  }

  if (mode === 'reset') {
    root.innerHTML = `${head}<div class="card"><h2 class="display">${t('reset_title')}</h2>
      <form id="f"><label class="field"><span>${t('new_password')}</span><input type="password" id="pw" minlength="8" required autocomplete="new-password"></label><button class="btn">${t('save')}</button></form></div>`;
    root.querySelector('#f').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api('/auth/reset', { method: 'POST', body: { token: query.get('token'), password: root.querySelector('#pw').value } }); toast('✅', 'ok'); go('#/login'); } catch (err) { toastError(err); }
    });
    return;
  }

  const isReg = mode === 'register';
  root.innerHTML = `${head}
    <div class="card glow-red">
      <div class="tabs"><button data-m="login" class="${!isReg ? 'active' : ''}">${t('login')}</button><button data-m="register" class="${isReg ? 'active' : ''}">${t('register')}</button></div>
      <div id="google" style="display:flex;justify-content:center;min-height:44px"></div>
      ${state.config?.googleClientId ? `<div class="divider">${t('or')}</div>` : ''}
      <form id="f" novalidate>
        ${isReg ? `<label class="field"><span>${t('display_name')}</span><input type="text" id="dn" maxlength="40" autocomplete="nickname"></label>` : ''}
        <label class="field"><span>${t('email')}</span><input type="email" id="email" required autocomplete="email"></label>
        <label class="field"><span>${t('password')}</span><input type="password" id="pw" required minlength="8" autocomplete="${isReg ? 'new-password' : 'current-password'}"></label>
        ${isReg ? consentFields(minAge) : `<p style="text-align:right;margin:-6px 0 14px"><a href="#/forgot" class="small">${t('forgot')}</a></p>`}
        <button class="btn">${isReg ? `🔥 ${t('register')}` : t('login')}</button>
      </form>
    </div>
    ${getReferral() ? `<p class="center small muted">🎁 Code: <b>${esc(getReferral())}</b></p>` : ''}`;

  root.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => go(`#/${b.dataset.m}`)));
  mountGoogle(root.querySelector('#google'));
  root.querySelector('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    btn.disabled = true;
    try {
      const email = root.querySelector('#email').value;
      const password = root.querySelector('#pw').value;
      if (isReg) await api('/auth/register', { method: 'POST', body: { email, password, displayName: root.querySelector('#dn').value, ...readConsent(root) } });
      else await api('/auth/login', { method: 'POST', body: { email, password } });
      await refreshMe();
      afterLogin();
    } catch (err) { toastError(err); btn.disabled = false; }
  });
}
