import { state, api, toast, toastError, fmtEur, requireLogin, refreshMe, modal } from '../core.js';
import { t, getLang } from '../i18n.js';

const ICONS = { premium_1: '💎', video_1: '🎬', premium_10: '🔥', vip_monthly: '👑' };

export async function render(root, { query }) {
  const status = query.get('status');
  if (status === 'success') {
    toast(t('pay_success'), 'ok');
    // Webhook kann ein paar Sekunden brauchen – Guthaben mehrfach aktualisieren.
    [1500, 4000, 9000].forEach((ms) => setTimeout(refreshMe, ms));
    history.replaceState(null, '', '#/shop');
  } else if (status === 'cancel') {
    toast(t('pay_cancel'));
    history.replaceState(null, '', '#/shop');
  }

  root.innerHTML = `<h1 class="display center" style="font-size:28px;margin:6px 0">🛒 ${t('shop_title')}</h1><p class="muted center">${t('shop_sub')}</p><div id="products"><p class="muted center">${t('loading')}</p></div>`;
  let data;
  try { data = await api(`/payments/products?lang=${getLang()}`); } catch (e) { return toastError(e); }
  const u = state.user;
  const el = root.querySelector('#products');
  el.innerHTML = `
    ${u ? `<div class="stats-row"><div class="stat"><b>${u.premiumCredits}</b><span>💎 ${t('premium')}</span></div><div class="stat"><b>${u.videoCredits}</b><span>🎬 ${t('videos')}</span></div><div class="stat"><b>${u.vip ? '✅' : '—'}</b><span>👑 VIP</span></div></div>` : ''}
    ${!data.enabled ? `<div class="card center"><p>${t('payments_off')}</p></div>` : ''}
    ${data.products.map((p) => `
      <div class="card product tilt ${p.key === 'vip_monthly' ? 'best glow-red' : ''}" style="margin-top:16px">
        ${p.key === 'premium_10' ? `<span class="ribbon">-50 %</span>` : ''}${p.key === 'vip_monthly' ? `<span class="ribbon">${t('best_value')}</span>` : ''}
        <span class="e">${ICONS[p.key]}</span>
        <div class="info"><b>${p.name}</b><div class="small muted">${t(`prod_${p.key}`, { v: 20 })}</div></div>
        <div style="text-align:right"><div class="price">${fmtEur(p.amount)}</div>${p.mode === 'subscription' ? `<div class="small muted">${t('per_month')}</div>` : ''}
          <button class="btn sm ${p.key === 'vip_monthly' ? 'gold' : ''}" data-buy="${p.key}" style="margin-top:6px" ${!data.enabled || (p.key === 'vip_monthly' && u?.vip) ? 'disabled' : ''}>${p.key === 'vip_monthly' && u?.vip ? '✅' : t('buy')}</button></div>
      </div>`).join('')}
    <p class="small muted center" style="margin-top:18px">${t('secure_pay')}</p>
    ${u?.vip ? `<button class="btn ghost" id="portal">${t('manage_sub')}</button>` : ''}
    <p class="small muted center"><a href="#/legal/terms">${t('legal_terms')}</a> · <a href="#/legal/privacy">${t('legal_privacy')}</a></p>`;

  el.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
    if (!requireLogin()) return;
    const m = modal(`<h3>${ICONS[b.dataset.buy]} ${data.products.find((p) => p.key === b.dataset.buy).name}</h3>
      <label class="check"><input type="checkbox" id="waiver"><span class="small">${t('waiver')}</span></label>
      <div class="btn-row"><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn" id="pay">🔒 ${t('buy')}</button></div>`);
    m.el.querySelector('#pay').addEventListener('click', async (ev) => {
      if (!m.el.querySelector('#waiver').checked) return toast(t('errors.withdrawal_waiver_required'), 'error');
      ev.target.disabled = true;
      try {
        const d = await api('/payments/checkout', { method: 'POST', body: { product: b.dataset.buy, waiveWithdrawal: true } });
        location.href = d.url; // Weiterleitung zu Stripe Checkout
      } catch (e) { ev.target.disabled = false; toastError(e); }
    });
  }));
  el.querySelector('#portal')?.addEventListener('click', async () => {
    try { location.href = (await api('/payments/portal', { method: 'POST' })).url; } catch (e) { toastError(e); }
  });
}
