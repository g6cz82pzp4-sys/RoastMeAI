'use strict';
// Administrationsbereich: Nutzer, Umsätze, KI-Kosten, Moderation und Statistiken.
const express = require('express');
const { one, all, run } = require('../db');
const { HttpError, clean, sqlTime, localDate, isoWeek } = require('../util');
const { requireAdmin } = require('../auth');
const credits = require('../services/credits');
const challenges = require('../services/challenges');

const router = express.Router();
router.use(requireAdmin);
const USD_EUR = Number(process.env.USD_EUR_RATE || '0.92');

function audit(req, action, target, meta) {
  run('INSERT INTO audit_log (actor_id, action, target, meta) VALUES (?,?,?,?)', req.user.id, action, target || null, meta ? JSON.stringify(meta) : null);
}

router.get('/stats', (req, res) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
  const since = sqlTime(new Date(Date.now() - days * 86400000));
  const day = sqlTime(new Date(Date.now() - 86400000));
  const n = (sql, ...p) => one(sql, ...p).n;

  const revenueTotal = n(`SELECT COALESCE(SUM(amount_cents),0) AS n FROM payments WHERE status = 'paid'`);
  const revenuePeriod = n(`SELECT COALESCE(SUM(amount_cents),0) AS n FROM payments WHERE status = 'paid' AND created_at >= ?`, since);
  const aiTotal = n(`SELECT COALESCE(SUM(cost_usd),0) AS n FROM ai_usage`);
  const aiPeriod = n(`SELECT COALESCE(SUM(cost_usd),0) AS n FROM ai_usage WHERE created_at >= ?`, since);

  const series = all(`
    WITH RECURSIVE d(x) AS (SELECT date('now', ?) UNION ALL SELECT date(x, '+1 day') FROM d WHERE x < date('now'))
    SELECT d.x AS day,
      (SELECT COUNT(*) FROM users WHERE date(created_at) = d.x) AS signups,
      (SELECT COUNT(*) FROM roasts WHERE date(created_at) = d.x) AS roasts,
      (SELECT COALESCE(SUM(amount_cents),0) FROM payments WHERE status='paid' AND date(created_at) = d.x) AS revenue_cents,
      (SELECT COALESCE(SUM(cost_usd),0) FROM ai_usage WHERE date(created_at) = d.x) AS ai_cost_usd
    FROM d`, `-${days - 1} days`);

  res.json({
    usdToEur: USD_EUR,
    totals: {
      users: n('SELECT COUNT(*) AS n FROM users'),
      newUsers24h: n('SELECT COUNT(*) AS n FROM users WHERE created_at >= ?', day),
      activeUsers24h: n('SELECT COUNT(*) AS n FROM users WHERE last_seen_at >= ?', day),
      vipActive: n('SELECT COUNT(*) AS n FROM users WHERE vip_until > ?', sqlTime()),
      roasts: n('SELECT COUNT(*) AS n FROM roasts'),
      roasts24h: n('SELECT COUNT(*) AS n FROM roasts WHERE created_at >= ?', day),
      published: n('SELECT COUNT(*) AS n FROM roasts WHERE published = 1'),
      openReports: n('SELECT COUNT(*) AS n FROM reports WHERE resolved = 0'),
      battles: n(`SELECT COUNT(*) AS n FROM battles WHERE status = 'done'`),
      revenueTotalCents: revenueTotal,
      revenuePeriodCents: revenuePeriod,
      aiCostTotalUsd: aiTotal,
      aiCostPeriodUsd: aiPeriod,
      marginPeriodEur: revenuePeriod / 100 - aiPeriod * USD_EUR,
      referrals: n('SELECT COUNT(*) AS n FROM referrals'),
    },
    series,
    levels: all('SELECT level, COUNT(*) AS n FROM roasts WHERE created_at >= ? GROUP BY level', since),
    costTypes: all('SELECT cost_type, COUNT(*) AS n FROM roasts WHERE created_at >= ? GROUP BY cost_type', since),
    aiByKind: all(`SELECT kind, status, COUNT(*) AS calls, SUM(input_tokens) AS input_tokens, SUM(output_tokens) AS output_tokens,
                   SUM(chars) AS chars, SUM(cost_usd) AS cost_usd FROM ai_usage WHERE created_at >= ? GROUP BY kind, status ORDER BY kind`, since),
    products: all(`SELECT product, COUNT(*) AS n, SUM(amount_cents) AS cents FROM payments WHERE status='paid' AND created_at >= ? GROUP BY product`, since),
  });
});

router.get('/users', (req, res) => {
  const q = `%${clean(req.query.q, 100)}%`;
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const rows = all(`SELECT u.id, u.email, u.display_name, u.role, u.premium_credits, u.video_credits, u.vip_until, u.banned, u.created_at, u.last_seen_at,
                    (SELECT COUNT(*) FROM roasts r WHERE r.user_id = u.id) AS roasts,
                    (SELECT COALESCE(SUM(amount_cents),0) FROM payments p WHERE p.user_id = u.id AND p.status='paid') AS spent_cents
                    FROM users u WHERE u.email LIKE ? OR u.display_name LIKE ? OR u.id = ?
                    ORDER BY u.created_at DESC LIMIT 50 OFFSET ?`, q, q, clean(req.query.q, 100), offset);
  res.json({ users: rows });
});

router.post('/users/:id', (req, res) => {
  const u = one('SELECT * FROM users WHERE id = ?', req.params.id);
  if (!u) throw new HttpError(404, 'not_found');
  const b = req.body || {};
  const premium = Math.trunc(Number(b.grantPremium) || 0);
  const video = Math.trunc(Number(b.grantVideo) || 0);
  if (Math.abs(premium) > 1000 || Math.abs(video) > 1000) throw new HttpError(400, 'too_many');
  if (premium || video) {
    credits.grant(u.id, { premium, video }, 'admin_grant', req.user.id);
    run('UPDATE users SET premium_credits = MAX(0, premium_credits), video_credits = MAX(0, video_credits) WHERE id = ?', u.id);
    audit(req, 'grant', u.id, { premium, video });
  }
  if (typeof b.banned === 'boolean' && u.id !== req.user.id) {
    run('UPDATE users SET banned = ? WHERE id = ?', b.banned ? 1 : 0, u.id);
    if (b.banned) run('DELETE FROM sessions WHERE user_id = ?', u.id);
    audit(req, b.banned ? 'ban' : 'unban', u.id);
  }
  if ((b.role === 'admin' || b.role === 'user') && u.id !== req.user.id) {
    run('UPDATE users SET role = ? WHERE id = ?', b.role, u.id);
    audit(req, 'role', u.id, { role: b.role });
  }
  res.json({ ok: true });
});

router.get('/reports', (req, res) => {
  const rows = all(`SELECT r.id AS roast_id, r.title, r.lines, r.closing, r.hidden, r.reports, u.display_name, u.id AS user_id,
                    GROUP_CONCAT(rep.reason, ' | ') AS reasons, MAX(rep.created_at) AS last_report
                    FROM reports rep JOIN roasts r ON r.id = rep.roast_id LEFT JOIN users u ON u.id = r.user_id
                    WHERE rep.resolved = 0 GROUP BY r.id ORDER BY last_report DESC LIMIT 100`);
  res.json({ reports: rows.map((r) => ({ ...r, lines: JSON.parse(r.lines) })) });
});

router.post('/reports/:roastId', (req, res) => {
  const action = req.body?.action;
  const id = req.params.roastId;
  if (action === 'restore') run('UPDATE roasts SET hidden = 0, reports = 0 WHERE id = ?', id);
  else if (action === 'hide') run('UPDATE roasts SET hidden = 1 WHERE id = ?', id);
  else if (action === 'delete') run('DELETE FROM roasts WHERE id = ?', id);
  else throw new HttpError(400, 'invalid_action');
  run('UPDATE reports SET resolved = 1 WHERE roast_id = ?', id);
  audit(req, `report_${action}`, id);
  res.json({ ok: true });
});

router.get('/payments', (req, res) => {
  res.json({ payments: all(`SELECT p.*, u.email FROM payments p LEFT JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 100`) });
});

router.get('/challenges', (req, res) => {
  challenges.current();
  res.json({ challenges: all('SELECT * FROM challenges ORDER BY id DESC LIMIT 30') });
});

router.post('/challenges', (req, res) => {
  const kind = req.body?.kind === 'weekly' ? 'weekly' : 'daily';
  const key = kind === 'daily' ? localDate() : isoWeek();
  const de = clean(req.body?.theme_de, 120);
  const en = clean(req.body?.theme_en, 120);
  if (!de || !en) throw new HttpError(400, 'theme_required');
  challenges.ensure(kind, key);
  run('UPDATE challenges SET theme_de = ?, theme_en = ?, hint = ? WHERE kind = ? AND period_key = ?', de, en, clean(req.body?.hint, 200) || de, kind, key);
  audit(req, 'challenge_set', `${kind}:${key}`, { de, en });
  res.json({ ok: true });
});

router.get('/audit', (req, res) => {
  res.json({ entries: all('SELECT * FROM audit_log ORDER BY id DESC LIMIT 100') });
});

module.exports = router;
