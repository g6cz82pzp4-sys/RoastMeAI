'use strict';
// End-to-End-Test der API. Die externe KI-API wird NUR im Test durch einen lokalen Mock ersetzt
// (ANTHROPIC_BASE_URL), Stripe-Webhooks werden mit echter Signaturprüfung getestet.
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'roastme-'));
let mockCalls = 0;
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    mockCalls++;
    const p = JSON.parse(body);
    const isVerdict = p.output_config?.format?.schema?.required?.includes('winner');
    const hasImage = p.messages[0].content.some((b) => b.type === 'image');
    const data = isVerdict
      ? { winner: 'opponent', headline: 'Knapper Sieg!', verdict: 'Mehr Stil, weniger Drama.', creator_score: 61, opponent_score: 74 }
      : { status: 'ok', reject_reason: 'none', title: `Spiegel-Selfie des Grauens ${mockCalls}`, lines: ['Zeile eins', 'Zeile zwei', 'Zeile drei'], closing: 'Mic drop.', burn_score: 55, tags: ['Spiegel', 'Pose'], emoji: '🔥', subject_description: 'Person mit Kapuzenpulli vor Spiegel.' };
    assert.ok(isVerdict || hasImage);
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: p.model, content: [{ type: 'text', text: JSON.stringify(data) }], stop_reason: 'end_turn', usage: { input_tokens: 1500, output_tokens: 300 } }));
  });
});

let base;
let server;
const WEBHOOK_SECRET = 'whsec_test_secret';

test.before(async () => {
  await new Promise((r) => mock.listen(0, r));
  process.env.ANTHROPIC_API_KEY = 'test-key';
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${mock.address().port}`;
  process.env.STRIPE_SECRET_KEY = 'sk_test_dummy';
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  process.env.DB_PATH = path.join(tmp, 'test.db');
  process.env.ADMIN_EMAILS = 'admin@example.com';
  process.env.ROAST_RATE_PER_MIN = '100';
  const app = require('../server/index.js');
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => { server?.close(); mock.close(); });

function client() {
  let cookie = '';
  return async (p, { method = 'GET', body, form, headers = {} } = {}) => {
    const h = { 'x-roast-client': '1', ...headers };
    if (cookie) h.cookie = cookie;
    let payload;
    if (form) payload = form; else if (body) { h['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(base + p, { method, headers: h, body: payload });
    const sc = res.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    const ct = res.headers.get('content-type') || '';
    return { status: res.status, data: ct.includes('json') ? await res.json() : await res.text() };
  };
}

const jpeg = () => new Blob([Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)])], { type: 'image/jpeg' });
function roastForm(extra = {}) {
  const f = new FormData();
  f.append('photo', jpeg(), 'a.jpg');
  f.append('level', 'brutal');
  f.append('lang', 'de');
  f.append('consentSelf', '1');
  for (const [k, v] of Object.entries(extra)) f.set(k, v);
  return f;
}
const signup = (c, email, extra = {}) => c('/api/auth/register', { method: 'POST', body: { email, password: 'supersecret1', displayName: email.split('@')[0], birthdate: '1995-05-05', acceptTerms: true, acceptAi: true, ...extra } });

test('CSRF-Schutz und Altersprüfung', async () => {
  const r = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(r.status, 403);
  const c = client();
  const young = await signup(c, 'kid@example.com', { birthdate: '2012-01-01' });
  assert.equal(young.status, 403);
  assert.equal(young.data.error, 'too_young');
  const noConsent = await signup(c, 'x@example.com', { acceptAi: false });
  assert.equal(noConsent.data.error, 'ai_consent_required');
});

test('Kompletter Roast-Ablauf inkl. Gratis-Limit, Premium, Video, Feed, Export, Löschung', async () => {
  const c = client();
  const reg = await signup(c, 'alice@example.com');
  assert.equal(reg.status, 201);
  const code = reg.data.user.referralCode;

  const noConsent = await c('/api/roasts', { method: 'POST', form: (() => { const f = roastForm(); f.delete('consentSelf'); return f; })() });
  assert.equal(noConsent.data.error, 'consent_self_required');

  for (let i = 0; i < 3; i++) {
    const r = await c('/api/roasts', { method: 'POST', form: roastForm() });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    assert.equal(r.data.roast.costType, 'free');
    assert.equal(r.data.quota.freeLeft, 2 - i);
  }
  const limit = await c('/api/roasts', { method: 'POST', form: roastForm() });
  assert.equal(limit.status, 402);
  assert.equal(limit.data.error, 'free_limit_reached');

  const apo = await c('/api/roasts', { method: 'POST', form: roastForm({ level: 'apokalypse' }) });
  assert.equal(apo.data.error, 'premium_required');

  // Ungültiges Bild
  const bad = new FormData(); bad.append('photo', new Blob(['hello']), 'x.txt'); bad.append('level', 'brutal'); bad.append('consentSelf', '1');
  const badRes = await c('/api/roasts', { method: 'POST', form: bad });
  assert.equal(badRes.data.error, 'unsupported_image', JSON.stringify(badRes));

  // Stripe-Webhook (signiert) schreibt 10 Premium + kauft Video gut
  const Stripe = require('stripe');
  const stripe = new Stripe('sk_test_dummy');
  const me = (await c('/api/me')).data.user;
  async function webhook(evt) {
    const payload = JSON.stringify(evt);
    const sig = stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET });
    return fetch(`${base}/api/payments/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': sig }, body: payload });
  }
  const evt = (id, product) => ({ id, type: 'checkout.session.completed', data: { object: { id: `cs_${id}`, mode: 'payment', payment_status: 'paid', amount_total: 499, currency: 'eur', client_reference_id: me.id, metadata: { userId: me.id, product, waiver: '1' } } } });
  assert.equal((await webhook(evt('evt_1', 'premium_10'))).status, 200);
  assert.equal((await webhook(evt('evt_1', 'premium_10'))).status, 200); // Duplikat → idempotent
  await webhook(evt('evt_2', 'video_1'));
  const forged = await fetch(`${base}/api/payments/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': 't=1,v1=deadbeef' }, body: JSON.stringify(evt('evt_3', 'premium_10')) });
  assert.equal(forged.status, 400);
  let q = (await c('/api/roasts/quota')).data;
  assert.equal(q.premiumCredits, 10);
  assert.equal(q.videoCredits, 1);

  const prem = await c('/api/roasts', { method: 'POST', form: roastForm({ level: 'apokalypse' }) });
  assert.equal(prem.status, 201);
  assert.equal(prem.data.roast.costType, 'premium');
  assert.equal(prem.data.quota.premiumCredits, 9);
  const rid = prem.data.roast.id;

  const vid = await c(`/api/roasts/${rid}/video`, { method: 'POST' });
  assert.equal(vid.data.unlocked, true);
  assert.equal(vid.data.quota.videoCredits, 0);
  assert.equal((await c(`/api/roasts/${rid}/video`, { method: 'POST' })).data.quota.videoCredits, 0); // kein Doppelabzug

  // TTS nicht konfiguriert → saubere Fehlermeldung
  assert.equal((await c(`/api/roasts/${rid}/voice`, { method: 'POST', body: { voice: 'diva' } })).data.error, 'tts_not_configured');

  // Veröffentlichen, Feed, Vote, Report
  assert.equal((await c(`/api/roasts/${rid}/publish`, { method: 'POST', body: { publish: true } })).data.error, 'rules_required');
  assert.equal((await c(`/api/roasts/${rid}/publish`, { method: 'POST', body: { publish: true, confirmRules: true } })).data.roast.published, true);
  const share = await fetch(`${base}/r/${rid}?ref=${code}`);
  assert.match(await share.text(), /og:title/);

  const bob = client();
  await signup(bob, 'bob@example.com', { referral: code });
  const feed = (await bob('/api/feed?sort=new')).data.items;
  assert.equal(feed[0].id, rid);
  assert.equal((await bob(`/api/feed/${rid}/vote`, { method: 'POST' })).data.votes, 1);
  assert.equal((await bob(`/api/feed/${rid}/report`, { method: 'POST', body: { reason: 'not_me' } })).status, 200);
  assert.equal((await bob('/api/feed?sort=new')).data.items.length, 0); // sofort ausgeblendet

  // Empfehlungsbonus nach Bobs erstem Roast
  await bob('/api/roasts', { method: 'POST', form: roastForm() });
  assert.equal((await bob('/api/roasts/quota')).data.premiumCredits, 1);
  assert.equal((await c('/api/me/referrals')).data.rewarded, 1);

  // Challenge-Teilnahme
  const ch = await bob('/api/roasts', { method: 'POST', form: roastForm({ challenge: 'daily' }) });
  assert.ok(ch.data.roast.challengeId);

  // Battle: Alice erstellt, Bob tritt bei
  const bf = roastForm({ consentBattle: '1' });
  const battle = await c('/api/battles', { method: 'POST', form: bf });
  assert.equal(battle.status, 201, JSON.stringify(battle.data));
  const bcode = battle.data.battle.code;
  assert.equal((await c(`/api/battles/${bcode}/join`, { method: 'POST', form: roastForm({ consentBattle: '1' }) })).data.error, 'own_battle');
  const joined = await bob(`/api/battles/${bcode}/join`, { method: 'POST', form: roastForm({ consentBattle: '1' }) });
  assert.equal(joined.status, 200, JSON.stringify(joined.data));
  assert.equal(joined.data.battle.status, 'done');
  assert.equal(joined.data.battle.winner, 'opponent');
  assert.ok(joined.data.battle.creatorRoast && joined.data.battle.opponentRoast);

  // Admin
  const admin = client();
  await signup(admin, 'admin@example.com');
  const stats = (await admin('/api/admin/stats')).data;
  assert.ok(stats.totals.users >= 3);
  assert.ok(stats.totals.aiCostTotalUsd > 0);
  assert.equal(stats.totals.revenueTotalCents, 998);
  assert.equal((await c('/api/admin/stats')).status, 403);
  const reports = (await admin('/api/admin/reports')).data.reports;
  assert.equal(reports.length, 1);
  await admin(`/api/admin/reports/${rid}`, { method: 'POST', body: { action: 'restore' } });
  assert.equal((await bob('/api/feed?sort=new')).data.items.length, 1);

  // Export & vollständige Löschung
  const exp = await c('/api/me/export');
  assert.ok(exp.data.roasts.length >= 4);
  assert.equal((await c('/api/me', { method: 'DELETE', body: { confirm: 'nein' } })).data.error, 'confirm_required');
  assert.equal((await c('/api/me', { method: 'DELETE', body: { confirm: 'LÖSCHEN' } })).data.ok, true);
  assert.equal((await c('/api/me')).data.user, null);
  assert.equal((await bob('/api/feed?sort=new')).data.items.length, 0);
  const statsAfter = (await admin('/api/admin/stats')).data;
  assert.equal(statsAfter.totals.revenueTotalCents, 998, 'Zahlungen bleiben anonymisiert erhalten');
});

test('Keine Fotos auf der Festplatte', () => {
  const files = fs.readdirSync(tmp);
  assert.deepEqual(files.filter((f) => !f.startsWith('test.db')), []);
});
