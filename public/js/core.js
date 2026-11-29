// API-Client, globaler Zustand und UI-Helfer
import { t } from './i18n.js';

export const state = {
  user: null,
  quota: null,
  config: null,
  // Fotos bleiben nur im Arbeitsspeicher dieses Tabs (für Karte/Video) – nie in Storage.
  photos: new Map(),
  lastRoast: null,
};

export class ApiError extends Error {
  constructor(status, data) {
    super(data?.error || 'error');
    this.status = status;
    this.code = data?.error || 'server_error';
    this.data = data || {};
  }
}

export async function api(path, { method = 'GET', body, form, raw } = {}) {
  const headers = { 'x-roast-client': '1' };
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: payload, credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, { error: 'network' });
  }
  if (res.status === 429) throw new ApiError(429, { error: 'too_many' });
  if (raw && res.ok) return res;
  const data = res.headers.get('content-type')?.includes('json') ? await res.json().catch(() => ({})) : {};
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export function errorText(err) {
  if (!(err instanceof ApiError)) return t('errors.server_error');
  if (err.code === 'photo_rejected') return t(`reject_reasons.${err.data.reason || 'other'}`);
  const txt = t(`errors.${err.code}`, err.data);
  return txt.startsWith('errors.') ? t('errors.server_error') : txt;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function toast(msg, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 3800);
  setTimeout(() => el.remove(), 4200);
}
export const toastError = (err) => toast(errorText(err), 'error');

/** Bottom-Sheet-Modal. Gibt {el, close} zurück. */
export function modal(html, { onClose } = {}) {
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => { back.remove(); onClose?.(); };
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  back.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  $('#modals').appendChild(back);
  return { el: back.querySelector('.modal'), close };
}

export function confirmModal(text, okLabel) {
  return new Promise((resolve) => {
    const m = modal(`<p style="font-size:17px;line-height:1.5">${text}</p><div class="btn-row"><button class="btn ghost" data-c="0">${t('cancel')}</button><button class="btn" data-c="1">${okLabel || t('continue')}</button></div>`,
      { onClose: () => resolve(false) });
    m.el.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { const v = b.dataset.c === '1'; m.close(); resolve(v); }));
  });
}

/** 3D-Neigeeffekt für Karten (Touch + Maus + Gyro). */
export function tilt(root = document) {
  $$('.tilt', root).forEach((el) => {
    const move = (x, y) => {
      const r = el.getBoundingClientRect();
      const px = (x - r.left) / r.width - 0.5;
      const py = (y - r.top) / r.height - 0.5;
      el.style.transform = `perspective(800px) rotateY(${px * 10}deg) rotateX(${-py * 10}deg)`;
    };
    el.addEventListener('pointermove', (e) => move(e.clientX, e.clientY));
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

export async function refreshMe() {
  try {
    const d = await api('/me');
    state.user = d.user;
    state.quota = d.quota || null;
  } catch {
    state.user = null;
  }
  document.dispatchEvent(new CustomEvent('me-changed'));
  return state.user;
}

export function setQuota(q) {
  state.quota = q;
  if (state.user && q) {
    state.user.premiumCredits = q.premiumCredits;
    state.user.videoCredits = q.videoCredits;
  }
  document.dispatchEvent(new CustomEvent('me-changed'));
}

export function go(hash) {
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = hash;
}

export function requireLogin() {
  if (state.user) return true;
  sessionStorage.setItem('rm_after_login', location.hash || '#/');
  go('#/login');
  return false;
}

export function fmtEur(cents) {
  return new Intl.NumberFormat(document.documentElement.lang === 'en' ? 'en-IE' : 'de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}

export function levelEmoji(level) {
  return { sanft: '😏', brutal: '🔥', endgegner: '💀', apokalypse: '☢️' }[level] || '🔥';
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast(t('copied'), 'ok');
  } catch {
    prompt('', text);
  }
}

export function getReferral() {
  try { return localStorage.getItem('rm_ref') || ''; } catch { return ''; }
}
