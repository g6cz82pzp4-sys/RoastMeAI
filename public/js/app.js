// ROAST ME AI – App-Shell, Router, Header, Navigation
import { state, api, $, $$, refreshMe, toast, esc } from './core.js';
import { t, getLang, setLang } from './i18n.js';
import { mascotSVG } from './mascot.js';
import { stopVoice } from './voice.js';
import './extras.js';
import * as home from './views/home.js';
import * as roast from './views/roast.js';
import * as result from './views/result.js';
import * as battle from './views/battle.js';
import * as feed from './views/feed.js';
import * as shop from './views/shop.js';
import * as profile from './views/profile.js';
import * as auth from './views/auth.js';
import * as legal from './views/legal.js';
import * as admin from './views/admin.js';

const routes = [
  [/^\/$/, home],
  [/^\/roast$/, roast],
  [/^\/result\/([\w-]+)$/, result],
  [/^\/roast\/([\w-]+)$/, result],
  [/^\/battle$/, battle],
  [/^\/battle\/([A-Za-z0-9]+)$/, battle],
  [/^\/flame$/, feed],
  [/^\/challenges$/, feed],
  [/^\/shop$/, shop],
  [/^\/profile$/, profile],
  [/^\/(login|register|forgot|reset|verify)$/, auth],
  [/^\/legal\/(\w+)$/, legal],
  [/^\/admin$/, admin],
];

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  return { path: path || '/', query: new URLSearchParams(qs || '') };
}

let cleanup = null;
async function render() {
  stopVoice();
  if (typeof cleanup === 'function') { try { cleanup(); } catch { /* ignore */ } }
  cleanup = null;
  const { path, query } = parseHash();
  let match = null;
  let view = home;
  for (const [re, v] of routes) { const m = path.match(re); if (m) { match = m; view = v; break; } }
  const app = $('#app');
  app.innerHTML = `<div class="view"></div>`;
  const root = app.firstElementChild;
  window.scrollTo(0, 0);
  updateNav(path);
  try {
    cleanup = await view.render(root, { params: match ? match.slice(1) : [], query, path });
  } catch (e) {
    console.error(e);
    root.innerHTML = `<div class="card center"><p>${t('errors.server_error')}</p></div>`;
  }
}

function updateNav(path) {
  $$('.bottom-nav a').forEach((a) => {
    const target = a.getAttribute('href').replace('#', '');
    a.classList.toggle('active', target === path || (target !== '/' && path.startsWith(target)));
  });
}

function renderChrome() {
  $('#header').innerHTML = `
    <a href="#/" class="logo" aria-label="ROAST ME AI">${mascotSVG({ cls: '' })}<span>ROAST ME <b>AI</b></span></a>
    <div class="header-actions" id="header-actions"></div>`;
  $('#nav').innerHTML = `
    <a href="#/"><span class="ico">🏠</span>${t('nav_home')}</a>
    <a href="#/battle"><span class="ico">⚔️</span>${t('nav_battle')}</a>
    <a href="#/roast" class="fab" aria-label="${t('nav_roast')}"><span class="ico">💀</span></a>
    <a href="#/flame"><span class="ico">🔥</span>${t('nav_flame').split(' ').pop()}</a>
    <a href="#/profile"><span class="ico">👤</span>${t('nav_profile')}</a>`;
  renderHeaderActions();
  updateNav(parseHash().path);
}

function renderHeaderActions() {
  const el = $('#header-actions');
  if (!el) return;
  const u = state.user;
  const q = state.quota;
  const langBtn = `<button class="icon-btn" id="lang-toggle" aria-label="Language">${getLang() === 'de' ? 'EN' : 'DE'}</button>`;
  if (!u) {
    el.innerHTML = `${langBtn}<a class="btn sm" href="#/login">${t('login')}</a>`;
  } else {
    el.innerHTML = `${langBtn}
      ${u.vip ? `<span class="chip vip">👑 VIP</span>` : `<a class="chip" href="#/shop" style="text-decoration:none;color:inherit">⚡ ${q ? q.freeLeft : '–'} · 💎 ${u.premiumCredits}</a>`}`;
  }
  $('#lang-toggle')?.addEventListener('click', async () => {
    setLang(getLang() === 'de' ? 'en' : 'de');
    if (state.user) api('/me', { method: 'PATCH', body: { lang: getLang() } }).catch(() => {});
    renderChrome();
    render();
  });
}

function setupFlames() {
  const f = $('#flames');
  let html = '';
  for (let i = 0; i < 9; i++) {
    const w = 90 + Math.random() * 120;
    html += `<div class="flame" style="left:${i * 11 - 5}%;width:${w}px;height:${w * 1.8}px;--d:${1.8 + Math.random() * 1.6}s;animation-delay:-${Math.random() * 2}s"></div>`;
  }
  for (let i = 0; i < 18; i++) {
    html += `<div class="ember" style="left:${Math.random() * 100}%;--d:${4 + Math.random() * 5}s;--x:${(Math.random() - 0.5) * 120}px;animation-delay:-${Math.random() * 8}s"></div>`;
  }
  f.innerHTML = html;
}

function consentBanner() {
  if (!state.config?.ads) return;
  let v = null;
  try { v = localStorage.getItem('rm_ads_consent'); } catch { /* ignore */ }
  if (v) return;
  const bar = document.createElement('div');
  bar.className = 'consent-bar card glow-violet';
  bar.innerHTML = `<p class="small" style="margin:0 0 10px">${t('cookie_text')} <a href="#/legal/privacy">${t('legal_privacy')}</a></p>
    <div class="btn-row"><button class="btn ghost sm" data-v="no" style="width:100%">${t('cookie_decline')}</button><button class="btn violet sm" data-v="yes" style="width:100%">${t('cookie_accept')}</button></div>`;
  bar.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    try { localStorage.setItem('rm_ads_consent', b.dataset.v); } catch { /* ignore */ }
    bar.remove();
    if (b.dataset.v === 'yes') render();
  }));
  document.body.appendChild(bar);
}

async function boot() {
  // Empfehlungscode aus Link merken
  const ref = new URLSearchParams(location.search).get('ref');
  if (ref && /^[A-Z0-9]{4,10}$/i.test(ref)) {
    try { localStorage.setItem('rm_ref', ref.toUpperCase()); } catch { /* ignore */ }
  }
  setupFlames();
  try { state.config = await api('/config'); } catch { state.config = { features: {} }; }
  await refreshMe();
  if (state.user?.lang && state.user.lang !== getLang()) setLang(state.user.lang);
  renderChrome();
  document.addEventListener('me-changed', renderHeaderActions);
  window.addEventListener('hashchange', render);
  await render();
  consentBanner();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
}

boot();
