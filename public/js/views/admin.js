// Adminbereich: KPIs, Umsatz vs. KI-Kosten, Nutzerverwaltung, Moderation, Challenges, Zahlungen.
import { state, api, esc, toast, toastError, go, fmtEur, modal } from '../core.js';

const usd = (n) => `$${Number(n || 0).toFixed(n < 1 ? 4 : 2)}`;
const eur = (n) => `${Number(n || 0).toFixed(2)} €`;

/** Säulendiagramm (SVG) für eine Zeitreihe. */
function barChart(series, key, { color = '#ff2d55', fmt = (v) => v } = {}) {
  const W = 600; const H = 160; const pad = 22;
  const vals = series.map((s) => Number(s[key]) || 0);
  const max = Math.max(1, ...vals);
  const bw = (W - pad * 2) / vals.length;
  const bars = vals.map((v, i) => {
    const h = (v / max) * (H - pad * 2);
    return `<rect x="${pad + i * bw + 1}" y="${H - pad - h}" width="${Math.max(1, bw - 2)}" height="${h}" rx="2" fill="${color}"><title>${esc(series[i].day)}: ${esc(fmt(v))}</title></rect>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">
    <line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="rgba(255,255,255,.15)"/>
    ${bars}
    <text x="${pad}" y="16">max ${esc(fmt(max))}</text>
    <text x="${pad}" y="${H - 6}">${esc(series[0]?.day || '')}</text>
    <text x="${W - pad}" y="${H - 6}" text-anchor="end">${esc(series[series.length - 1]?.day || '')}</text></svg>`;
}

export async function render(root) {
  if (state.user?.role !== 'admin') { go('#/'); return; }
  let tab = 'stats';
  root.innerHTML = `
    <h1 class="display" style="font-size:24px">🛠️ Admin</h1>
    <div class="tabs" style="overflow-x:auto">
      <button data-t="stats">📊</button><button data-t="users">👥</button><button data-t="reports">⚑</button><button data-t="payments">💶</button><button data-t="challenges">🏆</button><button data-t="audit">📜</button>
    </div>
    <div id="c"></div>`;
  const c = root.querySelector('#c');
  const tabs = { stats, users, reports, payments, challenges, audit };
  const load = async () => {
    root.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.t === tab));
    c.innerHTML = '<p class="muted">Lädt…</p>';
    try { await tabs[tab](c); } catch (e) { toastError(e); }
  };
  root.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.t; load(); }));
  load();
}

async function stats(c) {
  const d = await api('/admin/stats?days=30');
  const T = d.totals;
  const kpi = (label, value) => `<div class="kpi"><span>${label}</span><b>${value}</b></div>`;
  c.innerHTML = `
    <div class="kpis">
      ${kpi('Nutzer gesamt', T.users)}${kpi('Neu (24 h)', T.newUsers24h)}
      ${kpi('Aktiv (24 h)', T.activeUsers24h)}${kpi('VIP aktiv', T.vipActive)}
      ${kpi('Roasts gesamt', T.roasts)}${kpi('Roasts (24 h)', T.roasts24h)}
      ${kpi('Umsatz 30 T', fmtEur(T.revenuePeriodCents))}${kpi('Umsatz gesamt', fmtEur(T.revenueTotalCents))}
      ${kpi('KI-Kosten 30 T', usd(T.aiCostPeriodUsd))}${kpi('KI-Kosten gesamt', usd(T.aiCostTotalUsd))}
      ${kpi('Marge 30 T (≈)', eur(T.marginPeriodEur))}${kpi('Offene Meldungen', T.openReports)}
      ${kpi('Battles', T.battles)}${kpi('Empfehlungen', T.referrals)}
    </div>
    <h2 class="section-title">Umsatz / Tag</h2><div class="card">${barChart(d.series, 'revenue_cents', { color: '#3ddc97', fmt: (v) => fmtEur(v) })}</div>
    <h2 class="section-title">KI-Kosten / Tag</h2><div class="card">${barChart(d.series, 'ai_cost_usd', { color: '#ff2d55', fmt: usd })}</div>
    <h2 class="section-title">Roasts / Tag</h2><div class="card">${barChart(d.series, 'roasts', { color: '#9b5cff' })}</div>
    <h2 class="section-title">Registrierungen / Tag</h2><div class="card">${barChart(d.series, 'signups', { color: '#ffcc33' })}</div>
    <h2 class="section-title">KI-Nutzung (30 T)</h2>
    <div class="card table-wrap"><table class="data"><tr><th>Art</th><th>Status</th><th class="num">Calls</th><th class="num">In-Tok.</th><th class="num">Out-Tok.</th><th class="num">Zeichen</th><th class="num">Kosten</th></tr>
      ${d.aiByKind.map((r) => `<tr><td>${esc(r.kind)}</td><td>${esc(r.status)}</td><td class="num">${r.calls}</td><td class="num">${r.input_tokens || 0}</td><td class="num">${r.output_tokens || 0}</td><td class="num">${r.chars || 0}</td><td class="num">${usd(r.cost_usd)}</td></tr>`).join('')}</table></div>
    <h2 class="section-title">Verteilung (30 T)</h2>
    <div class="card table-wrap"><table class="data"><tr><th>Stufe</th><th class="num">Roasts</th></tr>${d.levels.map((r) => `<tr><td>${esc(r.level)}</td><td class="num">${r.n}</td></tr>`).join('')}
      <tr><th>Bezahlart</th><th></th></tr>${d.costTypes.map((r) => `<tr><td>${esc(r.cost_type)}</td><td class="num">${r.n}</td></tr>`).join('')}
      <tr><th>Produkt</th><th class="num">Umsatz</th></tr>${d.products.map((r) => `<tr><td>${esc(r.product)} ×${r.n}</td><td class="num">${fmtEur(r.cents)}</td></tr>`).join('')}</table></div>
    <p class="small muted">Kurs USD→EUR: ${d.usdToEur} (USD_EUR_RATE). KI-Kosten sind Schätzungen aus Token-Zählungen.</p>`;
}

async function users(c) {
  c.innerHTML = `<div class="copy-field"><input type="text" id="q" placeholder="E-Mail, Name oder ID"><button class="btn sm" id="s">🔍</button></div><div id="list" style="margin-top:12px"></div>`;
  const search = async () => {
    const { users: list } = await api(`/admin/users?q=${encodeURIComponent(c.querySelector('#q').value)}`);
    c.querySelector('#list').innerHTML = `<div class="card table-wrap"><table class="data"><tr><th>Nutzer</th><th class="num">💎</th><th class="num">🎬</th><th class="num">Roasts</th><th class="num">Umsatz</th><th></th></tr>
      ${list.map((u) => `<tr><td><b>${esc(u.display_name)}</b>${u.role === 'admin' ? ' 🛠️' : ''}${u.banned ? ' ⛔' : ''}${u.vip_until && u.vip_until > new Date().toISOString().replace('T', ' ') ? ' 👑' : ''}<br><span class="small muted">${esc(u.email || '—')}</span></td>
        <td class="num">${u.premium_credits}</td><td class="num">${u.video_credits}</td><td class="num">${u.roasts}</td><td class="num">${fmtEur(u.spent_cents)}</td>
        <td><button class="btn sm ghost" data-u="${esc(u.id)}">⋯</button></td></tr>`).join('')}</table></div>`;
    c.querySelectorAll('[data-u]').forEach((b) => b.addEventListener('click', () => {
      const u = list.find((x) => x.id === b.dataset.u);
      const m = modal(`<h3>${esc(u.display_name)}</h3><p class="small muted">${esc(u.email || '')}<br>ID: ${esc(u.id)}<br>Seit ${esc(u.created_at)}</p>
        <div class="btn-row"><label class="field"><span>+/- Premium</span><input type="number" id="gp" value="0"></label><label class="field"><span>+/- Video</span><input type="number" id="gv" value="0"></label></div>
        <button class="btn violet" id="grant">Guthaben buchen</button>
        <div class="btn-row"><button class="btn ghost" id="ban">${u.banned ? 'Entsperren' : 'Sperren'}</button><button class="btn ghost" id="role">${u.role === 'admin' ? 'Admin entziehen' : 'Zum Admin'}</button></div>`);
      const post = async (body) => { try { await api(`/admin/users/${u.id}`, { method: 'POST', body }); toast('✅', 'ok'); m.close(); search(); } catch (e) { toastError(e); } };
      m.el.querySelector('#grant').addEventListener('click', () => post({ grantPremium: Number(m.el.querySelector('#gp').value), grantVideo: Number(m.el.querySelector('#gv').value) }));
      m.el.querySelector('#ban').addEventListener('click', () => post({ banned: !u.banned }));
      m.el.querySelector('#role').addEventListener('click', () => post({ role: u.role === 'admin' ? 'user' : 'admin' }));
    }));
  };
  c.querySelector('#s').addEventListener('click', search);
  c.querySelector('#q').addEventListener('keydown', (e) => { if (e.key === 'Enter') search(); });
  search();
}

async function reports(c) {
  const { reports: list } = await api('/admin/reports');
  c.innerHTML = list.length ? list.map((r) => `
    <div class="card" style="margin-top:12px"><div style="display:flex;justify-content:space-between"><b>${esc(r.title)}</b><span class="badge">${r.reports}× ${r.hidden ? '· versteckt' : ''}</span></div>
      <p class="small muted">von ${esc(r.display_name || '—')} · Gründe: ${esc(r.reasons)}</p>
      ${r.lines.map((l) => `<p class="small">🔥 ${esc(l)}</p>`).join('')}<p class="small"><b>🎤 ${esc(r.closing)}</b></p>
      <div class="btn-row three"><button class="btn sm ghost" data-a="restore" data-id="${esc(r.roast_id)}">✅ OK</button><button class="btn sm ghost" data-a="hide" data-id="${esc(r.roast_id)}">🙈 Verstecken</button><button class="btn sm" data-a="delete" data-id="${esc(r.roast_id)}">🗑️</button></div></div>`).join('')
    : '<div class="card center"><p>Keine offenen Meldungen 🎉</p></div>';
  c.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', async () => {
    try { await api(`/admin/reports/${b.dataset.id}`, { method: 'POST', body: { action: b.dataset.a } }); toast('✅', 'ok'); reports(c); } catch (e) { toastError(e); }
  }));
}

async function payments(c) {
  const { payments: list } = await api('/admin/payments');
  c.innerHTML = `<div class="card table-wrap"><table class="data"><tr><th>Datum</th><th>Produkt</th><th>Nutzer</th><th class="num">Betrag</th><th>Status</th></tr>
    ${list.map((p) => `<tr><td class="small">${esc(p.created_at)}</td><td>${esc(p.product)}</td><td class="small">${esc(p.email || 'gelöscht')}</td><td class="num">${fmtEur(p.amount_cents)}</td><td>${esc(p.status)}</td></tr>`).join('') || '<tr><td colspan="5">—</td></tr>'}</table></div>`;
}

async function challenges(c) {
  const { challenges: list } = await api('/admin/challenges');
  c.innerHTML = `<div class="card"><h3>Aktuelle Challenge überschreiben</h3>
      <select id="k"><option value="daily">Täglich</option><option value="weekly">Wöchentlich</option></select>
      <label class="field" style="margin-top:10px"><span>Thema (DE)</span><input type="text" id="de" maxlength="120"></label>
      <label class="field"><span>Theme (EN)</span><input type="text" id="en" maxlength="120"></label>
      <label class="field"><span>Hinweis für die KI</span><input type="text" id="h" maxlength="200"></label>
      <button class="btn violet" id="save">Speichern</button></div>
    <div class="card table-wrap"><table class="data"><tr><th>Art</th><th>Periode</th><th>Thema</th><th>Belohnt</th></tr>
      ${list.map((x) => `<tr><td>${x.kind}</td><td>${esc(x.period_key)}</td><td>${esc(x.theme_de)}<br><span class="small muted">${esc(x.theme_en)}</span></td><td>${x.rewarded ? '✅' : '—'}</td></tr>`).join('')}</table></div>`;
  c.querySelector('#save').addEventListener('click', async () => {
    try {
      await api('/admin/challenges', { method: 'POST', body: { kind: c.querySelector('#k').value, theme_de: c.querySelector('#de').value, theme_en: c.querySelector('#en').value, hint: c.querySelector('#h').value } });
      toast('✅', 'ok'); challenges(c);
    } catch (e) { toastError(e); }
  });
}

async function audit(c) {
  const { entries } = await api('/admin/audit');
  c.innerHTML = `<div class="card table-wrap"><table class="data"><tr><th>Zeit</th><th>Aktion</th><th>Ziel</th><th>Details</th></tr>
    ${entries.map((e) => `<tr><td class="small">${esc(e.created_at)}</td><td>${esc(e.action)}</td><td class="small">${esc(e.target || '')}</td><td class="small">${esc(e.meta || '')}</td></tr>`).join('') || '<tr><td colspan="4">—</td></tr>'}</table></div>`;
}
