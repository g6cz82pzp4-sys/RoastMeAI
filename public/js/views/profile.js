import { state, api, esc, toast, toastError, go, modal, requireLogin, refreshMe, copyText, levelEmoji } from '../core.js';
import { t, getLang, setLang } from '../i18n.js';

const EMOJIS = ['💀', '🔥', '😈', '🤡', '👽', '🤖', '🦄', '🐸', '😎', '🥶', '🫠', '👑', '🍕', '🌶️', '🧨', '🦖'];

export async function render(root) {
  if (!requireLogin()) return;
  const u = state.user;
  const q = state.quota || {};
  root.innerHTML = `
    ${!u.emailVerified && u.email && u.hasPassword ? `<div class="card glow-violet" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px"><span class="small">✉️ ${t('verify_banner')}</span><button class="btn sm ghost" id="resend">${t('resend')}</button></div>` : ''}
    <div class="card glow-red profile-head">
      <div class="avatar-xl">${esc(u.avatarEmoji)}</div>
      <div style="flex:1;min-width:0"><h2 class="display" style="font-size:22px;margin:0">${esc(u.displayName)}</h2>
        <div class="small muted" style="overflow:hidden;text-overflow:ellipsis">${esc(u.email || '')}</div>
        ${u.vip ? `<span class="badge gold" style="margin-top:6px">👑 ${t('vip_until', { d: new Date(u.vipUntil.replace(' ', 'T') + 'Z').toLocaleDateString() })}</span>` : ''}
        ${u.role === 'admin' ? `<a class="badge violet" href="#/admin" style="margin-top:6px;margin-left:4px;text-decoration:none">🛠️ ${t('admin')}</a>` : ''}
      </div>
    </div>

    <h2 class="section-title">💰 ${t('credits')}</h2>
    <div class="stats-row" style="margin-top:0">
      <div class="stat"><b>${u.vip ? '∞' : q.freeLeft ?? 0}</b><span>⚡ ${t('free_left')}</span></div>
      <div class="stat"><b>${u.premiumCredits}</b><span>💎 ${t('premium')}</span></div>
      <div class="stat"><b>${u.videoCredits}</b><span>🎬 ${t('videos')}</span></div>
    </div>
    <a class="btn gold" href="#/shop">🛒 ${t('shop_title')}</a>

    <h2 class="section-title">🎁 ${t('invite_title')}</h2>
    <div class="card glow-violet" id="ref"><p class="muted">${t('loading')}</p></div>

    <h2 class="section-title">📜 ${t('history')}</h2>
    <div id="history"><p class="muted">${t('loading')}</p></div>

    <h2 class="section-title">⚙️ ${t('settings')}</h2>
    <div class="card">
      <label class="field"><span>${t('display_name')}</span><input type="text" id="name" maxlength="40" value="${esc(u.displayName)}"></label>
      <span class="small muted" style="font-weight:600">${t('avatar')}</span>
      <div class="emoji-grid" style="margin:6px 0 14px">${EMOJIS.map((e) => `<button data-emoji="${e}" class="${e === u.avatarEmoji ? 'active' : ''}">${e}</button>`).join('')}</div>
      <label class="field"><span>${t('language')}</span><select id="lang"><option value="de" ${getLang() === 'de' ? 'selected' : ''}>Deutsch</option><option value="en" ${getLang() === 'en' ? 'selected' : ''}>English</option></select></label>
      <label class="check"><input type="checkbox" id="mkt" ${u.marketingOptIn ? 'checked' : ''}><span class="small">${t('marketing')}</span></label>
      <button class="btn violet" id="save">${t('save')}</button>
      ${u.hasPassword ? `<button class="btn ghost" id="pw" style="margin-top:12px">🔑 ${t('change_password')}</button>` : ''}
    </div>

    <h2 class="section-title">🛡️ ${t('privacy_center')}</h2>
    <div class="card">
      <p class="small muted" style="margin-top:0">🔒 ${t('photo_local')}</p>
      <a class="btn ghost" href="/api/me/export" download>📦 ${t('export_data')}</a>
      ${u.vip ? `<button class="btn ghost" id="portal" style="margin-top:12px">${t('manage_sub')}</button>` : ''}
      <button class="btn ghost danger" id="delacc" style="margin-top:12px">🗑️ ${t('delete_account')}</button>
    </div>
    <button class="btn ghost" id="logout" style="margin-top:16px">${t('logout')}</button>
    <nav class="footer-links"><a href="#/legal/imprint">${t('legal_imprint')}</a><a href="#/legal/privacy">${t('legal_privacy')}</a><a href="#/legal/terms">${t('legal_terms')}</a><a href="#/legal/community">${t('legal_community')}</a></nav>`;

  let avatar = u.avatarEmoji;
  root.querySelectorAll('[data-emoji]').forEach((b) => b.addEventListener('click', () => {
    avatar = b.dataset.emoji;
    root.querySelectorAll('[data-emoji]').forEach((x) => x.classList.toggle('active', x === b));
  }));

  root.querySelector('#save').addEventListener('click', async () => {
    try {
      const lang = root.querySelector('#lang').value;
      await api('/me', { method: 'PATCH', body: { displayName: root.querySelector('#name').value, avatarEmoji: avatar, lang, marketingOptIn: root.querySelector('#mkt').checked } });
      if (lang !== getLang()) { setLang(lang); location.reload(); return; }
      await refreshMe();
      toast('✅', 'ok');
      render(root);
    } catch (e) { toastError(e); }
  });

  root.querySelector('#resend')?.addEventListener('click', async () => {
    try { await api('/auth/resend-verification', { method: 'POST' }); toast('✉️ ✓', 'ok'); } catch (e) { toastError(e); }
  });

  root.querySelector('#pw')?.addEventListener('click', () => {
    const m = modal(`<h3>🔑 ${t('change_password')}</h3>
      <label class="field"><span>${t('current_password')}</span><input type="password" id="cur" autocomplete="current-password"></label>
      <label class="field"><span>${t('new_password')}</span><input type="password" id="np" minlength="8" autocomplete="new-password"></label>
      <div class="btn-row"><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn" id="ok">${t('save')}</button></div>`);
    m.el.querySelector('#ok').addEventListener('click', async () => {
      try { await api('/me', { method: 'PATCH', body: { currentPassword: m.el.querySelector('#cur').value, newPassword: m.el.querySelector('#np').value } }); m.close(); toast('✅', 'ok'); } catch (e) { toastError(e); }
    });
  });

  root.querySelector('#portal')?.addEventListener('click', async () => {
    try { location.href = (await api('/payments/portal', { method: 'POST' })).url; } catch (e) { toastError(e); }
  });

  root.querySelector('#delacc').addEventListener('click', () => {
    const word = getLang() === 'en' ? 'DELETE' : 'LÖSCHEN';
    const m = modal(`<h3>⚠️ ${t('delete_account')}</h3><p class="small">${t('delete_account_d')}</p>
      <label class="field"><span>${t('delete_type').replace('LÖSCHEN', word).replace('DELETE', word)}</span><input type="text" id="cf" autocomplete="off"></label>
      <div class="btn-row"><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn" id="ok">🗑️ ${t('delete')}</button></div>`);
    m.el.querySelector('#ok').addEventListener('click', async () => {
      try {
        await api('/me', { method: 'DELETE', body: { confirm: m.el.querySelector('#cf').value.trim().toUpperCase() } });
        state.photos.clear();
        m.close();
        toast(t('account_deleted'), 'ok');
        await refreshMe();
        go('#/');
      } catch (e) { toastError(e); }
    });
  });

  root.querySelector('#logout').addEventListener('click', async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    state.photos.clear();
    await refreshMe();
    go('#/');
  });

  // Empfehlungen
  api('/me/referrals').then((r) => {
    const el = root.querySelector('#ref');
    if (!el) return;
    el.innerHTML = `<p style="margin-top:0">${t('invite_sub', { n: r.bonusPerFriend })}</p>
      <div class="copy-field"><input type="text" readonly value="${esc(r.link)}"><button class="btn sm" id="cp">${t('copy')}</button></div>
      <div class="btn-row"><button class="btn violet sm" id="wa" style="width:100%">WhatsApp</button><button class="btn ghost sm" id="sh" style="width:100%">${t('share')}</button></div>
      <p class="small muted" style="margin-bottom:0">👥 ${t('invited')}: <b>${r.invited}</b> · 🎁 ${t('rewarded')}: <b>${r.rewarded}</b></p>`;
    const text = getLang() === 'en' ? 'Get roasted by AI 💀🔥 – we both get a free premium roast:' : 'Lass dich von der KI rösten 💀🔥 – wir bekommen beide einen Gratis-Premium-Roast:';
    el.querySelector('#cp').addEventListener('click', () => copyText(r.link));
    el.querySelector('#wa').addEventListener('click', () => window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${r.link}`)}`, '_blank', 'noopener'));
    el.querySelector('#sh').addEventListener('click', () => (navigator.share ? navigator.share({ text, url: r.link }).catch(() => {}) : copyText(r.link)));
  }).catch(() => {});

  // Verlauf
  api('/roasts?limit=30').then(({ roasts }) => {
    const el = root.querySelector('#history');
    if (!el) return;
    el.innerHTML = roasts.length ? roasts.map((r) => `
      <a class="card history-item" href="#/result/${r.id}" style="text-decoration:none;color:inherit;display:flex">
        <span class="e">${esc(r.emoji)}</span>
        <div class="t"><b>${esc(r.title)}</b><span class="small muted">${levelEmoji(r.level)} ${r.burnScore}/100 · ${new Date(r.createdAt.replace(' ', 'T') + 'Z').toLocaleDateString()}${r.published ? ' · 🏆' : ''}${r.battleId ? ' · ⚔️' : ''}</span></div><span>›</span></a>`).join('')
      : `<div class="card center"><p>${t('no_history')}</p><a class="btn" href="#/roast">${t('cta_roast')}</a></div>`;
  }).catch(() => {});
}
