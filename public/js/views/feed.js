import { state, api, esc, toast, toastError, modal, requireLogin, go } from '../core.js';
import { t, getLang } from '../i18n.js';
import { levelName } from '../render.js';
import { adSlotHTML, activateAds } from '../extras.js';

export function feedItemHTML(it) {
  return `<article class="card feed-item" data-id="${esc(it.id)}">
    <div class="head"><div class="author"><span class="av">${esc(it.author.emoji)}</span>${esc(it.author.name)}</div><span class="badge">${esc(levelName(it.level, it.lang))}</span></div>
    <div class="roast-title" style="font-size:18px">${esc(it.emoji)} ${esc(it.title)}</div>
    ${it.lines.map((l) => `<p>🔥 ${esc(l)}</p>`).join('')}
    <p style="font-weight:800">🎤 ${esc(it.closing)}</p>
    <div class="foot">
      <button class="vote ${it.voted ? 'on' : ''}" data-vote>🔥 <span>${it.votes}</span></button>
      <div style="display:flex;gap:12px;align-items:center">
        <span class="small muted">${it.burnScore}/100</span>
        <button class="link-btn small" data-share>↗︎</button>
        <button class="link-btn small" data-report style="color:var(--muted)">⚑ ${t('report')}</button>
      </div>
    </div></article>`;
}

export function bindFeed(root) {
  root.addEventListener('click', async (e) => {
    const art = e.target.closest('.feed-item');
    if (!art) return;
    const id = art.dataset.id;
    if (e.target.closest('[data-vote]')) {
      if (!requireLogin()) return;
      const btn = e.target.closest('[data-vote]');
      try {
        const d = await api(`/feed/${id}/vote`, { method: 'POST' });
        btn.classList.toggle('on', d.voted);
        btn.querySelector('span').textContent = d.votes;
        if (navigator.vibrate) navigator.vibrate(15);
      } catch (err) { toastError(err); }
    } else if (e.target.closest('[data-share]')) {
      const url = `${state.config.baseUrl}/r/${id}${state.user ? `?ref=${state.user.referralCode}` : ''}`;
      if (navigator.share) navigator.share({ title: 'ROAST ME AI', url }).catch(() => {});
      else window.open(`https://wa.me/?text=${encodeURIComponent(`💀🔥 ${url}`)}`, '_blank', 'noopener');
    } else if (e.target.closest('[data-report]')) {
      if (!requireLogin()) return;
      const reasons = t('report_reasons');
      const m = modal(`<h3>⚑ ${t('report_title')}</h3>
        ${Object.entries(reasons).map(([k, v], i) => `<label class="check"><input type="radio" name="r" value="${k}" ${i === 0 ? 'checked' : ''}><span>${v}</span></label>`).join('')}
        <textarea id="note" rows="2" maxlength="300" placeholder="…"></textarea>
        <div class="btn-row"><button class="btn ghost" data-close>${t('cancel')}</button><button class="btn" id="send">${t('report')}</button></div>`);
      m.el.querySelector('#send').addEventListener('click', async () => {
        try {
          await api(`/feed/${id}/report`, { method: 'POST', body: { reason: m.el.querySelector('input[name=r]:checked').value, note: m.el.querySelector('#note').value } });
          m.close();
          toast(t('report_ok'), 'ok');
        } catch (err) { toastError(err); }
      });
    }
  });
}

export async function render(root, { path }) {
  let tab = path === '/challenges' ? 'challenges' : 'top';
  root.innerHTML = `
    <h1 class="display center" style="font-size:28px;margin:6px 0">🔥 ${t('flame_title')}</h1>
    <p class="muted center small">${t('flame_sub')}</p>
    <div class="tabs"><button data-t="top">🏆 ${t('top')}</button><button data-t="new">✨ ${t('newest')}</button><button data-t="challenges">🎯 ${t('challenges_title')}</button></div>
    <div id="content"></div>`;
  const content = root.querySelector('#content');
  bindFeed(content);

  async function load() {
    root.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.t === tab));
    content.innerHTML = `<p class="muted center">${t('loading')}</p>`;
    try {
      if (tab === 'challenges') {
        const c = await api('/challenges');
        const block = (ch, title) => `
          <div class="card glow-violet" style="margin-top:14px">
            <span class="badge gold">${title}</span>
            <h3 style="margin:10px 0 4px">${esc(ch.theme[getLang()])}</h3>
            <p class="small muted" style="margin:0 0 12px">${ch.participants} ${t('participants')} · ${t('reward', { n: ch.reward })}</p>
            <button class="btn sm" data-join="${ch.kind}">${ch.joined ? '✅ ' : ''}${t('join_challenge')}</button>
          </div>
          <h2 class="section-title">🏅 ${t('leaderboard')}</h2>
          ${ch.top.length ? ch.top.map((it, i) => `<div style="position:relative">${i < 3 ? `<span style="position:absolute;left:-6px;top:-8px;font-size:26px;z-index:2">${['🥇', '🥈', '🥉'][i]}</span>` : ''}${feedItemHTML(it)}</div>`).join('') : `<p class="muted">${t('empty_feed')}</p>`}`;
        content.innerHTML = block(c.daily, `🏆 ${t('daily_challenge')}`) + block(c.weekly, `📅 ${t('weekly_challenge')}`);
        content.querySelectorAll('[data-join]').forEach((b) => b.addEventListener('click', () => go(`#/roast?challenge=${b.dataset.join}`)));
      } else {
        const d = await api(`/feed?sort=${tab}`);
        content.innerHTML = d.items.length
          ? d.items.map((it, i) => feedItemHTML(it) + (i === 2 ? adSlotHTML() : '')).join('')
          : `<div class="card center"><p>${t('empty_feed')}</p><a class="btn" href="#/roast">${t('cta_roast')}</a></div>`;
        activateAds(content);
      }
    } catch (e) { toastError(e); content.innerHTML = ''; }
  }
  root.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.t; load(); }));
  load();
}
