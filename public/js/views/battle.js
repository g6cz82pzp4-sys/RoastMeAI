import { state, api, esc, toast, toastError, go, requireLogin, copyText, setQuota } from '../core.js';
import { t, getLang } from '../i18n.js';
import { photoPicker } from './photo-picker.js';
import { levelName } from '../render.js';
import { uiSfx } from '../sound.js';
import { shareTo } from '../share.js';

export async function render(root, { params }) {
  const code = params[0];
  if (code) return renderBattle(root, code.toUpperCase());
  return renderLobby(root);
}

async function renderLobby(root) {
  root.innerHTML = `
    <h1 class="display center" style="font-size:28px;margin:6px 0">⚔️ ${t('battle_title')}</h1>
    <p class="muted center">${t('battle_sub')}</p>
    <div class="card glow-violet vs" style="margin:16px 0"><div class="side"><div class="av">${state.user?.avatarEmoji || '😎'}</div><b>${t('you')}</b></div><div class="vs-badge">VS</div><div class="side"><div class="av">❓</div><b>???</b></div></div>
    <div id="create"></div>
    <h2 class="section-title">📜 ${t('my_battles')}</h2>
    <div id="list"><p class="muted">${t('loading')}</p></div>`;

  const create = root.querySelector('#create');
  if (!state.user) {
    create.innerHTML = `<a class="btn" href="#/login">${t('login')}</a>`;
    root.querySelector('#list').innerHTML = '';
    sessionStorage.setItem('rm_after_login', '#/battle');
    return;
  }
  create.innerHTML = `<button class="btn" id="start">${t('battle_create')}</button>`;
  create.querySelector('#start').addEventListener('click', () => renderCreateForm(create));

  try {
    const { battles } = await api('/battles');
    const list = root.querySelector('#list');
    list.innerHTML = battles.length ? battles.map((b) => `
      <a class="card history-item" href="#/battle/${b.code}" style="text-decoration:none;color:inherit;display:flex">
        <span class="e">${b.status === 'done' ? (b.winner === 'draw' ? '🤝' : (b.winner === b.role ? '🏆' : '💀')) : b.status === 'expired' ? '⌛' : '⏳'}</span>
        <div class="t"><b>${esc(b.creator?.name || '?')} vs ${esc(b.opponent?.name || '???')}</b><span class="small muted">${esc(levelName(b.level, b.lang))} · ${new Date(b.createdAt.replace(' ', 'T') + 'Z').toLocaleDateString()}</span></div>
        <span>›</span></a>`).join('') : `<p class="muted">—</p>`;
  } catch (e) { toastError(e); }
}

function battleForm(container, { submitLabel, onSubmit }) {
  container.innerHTML = `
    <div class="card">
      <div id="picker"></div>
      <div class="tabs" style="margin-top:14px" id="lvl">
        ${['sanft', 'brutal', 'endgegner'].map((l) => `<button data-l="${l}" class="${l === 'brutal' ? 'active' : ''}">${{ sanft: '😏', brutal: '🔥', endgegner: '💀' }[l]} ${t(`level_${l}`)}</button>`).join('')}
      </div>
      <label class="check"><input type="checkbox" id="c1"><span>${t('consent_self', { age: state.config?.minAge || 18 })}</span></label>
      <label class="check"><input type="checkbox" id="c2"><span>${t('battle_consent')}</span></label>
      <button class="btn" id="submit">${submitLabel}</button>
    </div>`;
  const picker = photoPicker(container.querySelector('#picker'));
  let level = 'brutal';
  const lvl = container.querySelector('#lvl');
  if (onSubmit.fixedLevel) lvl.remove();
  lvl.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { level = b.dataset.l; lvl.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b)); }));
  container.querySelector('#submit').addEventListener('click', async (ev) => {
    const blob = picker.getBlob();
    if (!blob) return toast(t('errors.photo_required'), 'error');
    if (!container.querySelector('#c1').checked) return toast(t('errors.consent_self_required'), 'error');
    if (!container.querySelector('#c2').checked) return toast(t('errors.consent_battle_required'), 'error');
    const form = new FormData();
    form.append('photo', blob, 'selfie.jpg');
    form.append('level', level);
    form.append('lang', getLang());
    form.append('consentSelf', '1');
    form.append('consentBattle', '1');
    ev.target.disabled = true;
    ev.target.textContent = '🔥 …';
    picker.scanning(true);
    try {
      await onSubmit(form, picker.getCanvas());
    } catch (e) {
      toastError(e);
      ev.target.disabled = false;
      ev.target.textContent = submitLabel;
      picker.scanning(false);
    }
  });
  return picker;
}

function renderCreateForm(container) {
  battleForm(container, {
    submitLabel: t('battle_create'),
    onSubmit: async (form) => {
      const d = await api('/battles', { method: 'POST', form });
      api('/me').then((m) => setQuota(m.quota)).catch(() => {});
      go(`#/battle/${d.battle.code}`);
    },
  });
}

async function renderBattle(root, code) {
  let b;
  try { b = (await api(`/battles/${code}`)).battle; } catch (e) {
    root.innerHTML = `<div class="card center"><p>${t('errors.not_found')}</p><a class="btn" href="#/battle">${t('battle_title')}</a></div>`;
    return;
  }
  const side = (p, fallback) => `<div class="side"><div class="av">${p ? esc(p.emoji) : '❓'}</div><b>${p ? esc(p.name) : fallback}</b></div>`;
  root.innerHTML = `
    <h1 class="display center" style="font-size:26px;margin:6px 0 4px">⚔️ ${t('battle_title')}</h1>
    <p class="center"><span class="badge">${esc(levelName(b.level, b.lang))}</span></p>
    <div class="card glow-violet vs" style="margin:14px 0">${side(b.creator, '?')}<div class="vs-badge">VS</div>${side(b.opponent, '???')}</div>
    <div id="body"></div>`;
  const body = root.querySelector('#body');

  if (b.status === 'expired') { body.innerHTML = `<div class="card center"><p>⌛ ${t('battle_expired')}</p><a class="btn" href="#/battle">${t('battle_create')}</a></div>`; return; }

  if (b.status === 'waiting' && b.role === 'creator') {
    const text = getLang() === 'en' ? `I challenge you to a ROAST ME AI battle! ⚔️💀 Do you dare?` : `Ich fordere dich zum ROAST ME AI Battle heraus! ⚔️💀 Traust du dich?`;
    body.innerHTML = `<div class="card center"><div style="font-size:40px">⏳</div><h3>${t('battle_waiting')}</h3><p class="muted">${t('battle_invite')}</p>
      <div class="copy-field"><input type="text" readonly value="${esc(b.link)}"><button class="btn sm" id="copy">${t('copy')}</button></div>
      <div class="btn-row"><button class="btn violet" id="wa">WhatsApp</button><button class="btn ghost" id="more">${t('share')}</button></div>
      <button class="btn ghost sm" id="refresh" style="margin-top:14px">🔄</button></div>`;
    body.querySelector('#copy').addEventListener('click', () => copyText(b.link));
    body.querySelector('#wa').addEventListener('click', () => shareTo('whatsapp', { text, url: b.link }));
    body.querySelector('#more').addEventListener('click', () => shareTo('more', { text, url: b.link }));
    body.querySelector('#refresh').addEventListener('click', () => renderBattle(root, code));
    const iv = setInterval(async () => {
      try { const n = (await api(`/battles/${code}`)).battle; if (n.status === 'done') { clearInterval(iv); renderBattle(root, code); } } catch { /* ignore */ }
    }, 8000);
    return () => clearInterval(iv);
  }

  if (b.status === 'waiting' && !b.role) {
    body.innerHTML = `<div class="card glow-red center"><div style="font-size:44px">🥊</div><h3>${t('battle_challenged', { name: esc(b.creator?.name || '?') })}</h3></div><div id="join" style="margin-top:14px"></div>`;
    if (!requireLogin()) return;
    const join = body.querySelector('#join');
    const submit = async (form) => {
      const d = await api(`/battles/${code}/join`, { method: 'POST', form });
      api('/me').then((m) => setQuota(m.quota)).catch(() => {});
      renderBattle(root, code);
      return d;
    };
    submit.fixedLevel = true;
    battleForm(join, { submitLabel: `🥊 ${t('battle_join')}`, onSubmit: submit });
    return;
  }

  if (b.status === 'judging' || b.status === 'waiting') {
    body.innerHTML = `<div class="card center"><div style="font-size:40px">⚖️</div><p>${t('loading')}</p></div>`;
    return;
  }

  if (b.status === 'done' && b.verdict) {
    const v = b.verdict;
    const card = (r, who, p, score) => `
      <div class="card ${b.winner === who ? 'winner' : ''}" style="margin-top:14px">
        <div style="display:flex;justify-content:space-between;align-items:center"><b>${esc(p?.emoji || '')} ${esc(p?.name || '?')}</b><span class="badge ${b.winner === who ? 'gold' : 'violet'}">${b.winner === who ? `🏆 ${t('battle_winner')}` : ''} ${score}/100</span></div>
        ${r ? `<div class="roast-title" style="font-size:18px;margin-top:10px">${esc(r.emoji)} ${esc(r.title)}</div>
        <ul class="roast-lines">${r.lines.map((l, i) => `<li style="animation-delay:${i * 0.2}s">${esc(l)}</li>`).join('')}</ul><div class="closing">🎤 ${esc(r.closing)}</div>` : ''}
      </div>`;
    body.innerHTML = `
      <div class="card glow-red center"><div style="font-size:44px">${b.winner === 'draw' ? '🤝' : '🏆'}</div>
        <h2 class="display" style="font-size:20px">${esc(v.headline)}</h2><p>${esc(v.verdict)}</p>
        <span class="badge gold">${b.winner === 'draw' ? t('draw') : `${t('battle_winner')}: ${esc((b.winner === 'creator' ? b.creator : b.opponent)?.name || '?')}`}</span></div>
      ${card(b.creatorRoast, 'creator', b.creator, v.creatorScore)}
      ${card(b.opponentRoast, 'opponent', b.opponent, v.opponentScore)}
      <div class="btn-row"><a class="btn" href="#/battle">⚔️ ${t('battle_create')}</a><button class="btn violet" id="share">${t('share')}</button></div>`;
    uiSfx('horn');
    body.querySelector('#share').addEventListener('click', () => {
      const text = getLang() === 'en' ? `ROAST ME AI Battle: ${v.headline} ⚔️💀` : `ROAST ME AI Battle: ${v.headline} ⚔️💀`;
      shareTo('more', { text, url: `${state.config.baseUrl}/?ref=${state.user.referralCode}` });
    });
    return;
  }
  body.innerHTML = `<div class="card center"><p>${t('battle_done')}</p></div>`;
}
