'use strict';
// Hall of Flame (freiwillig veröffentlichte Roasts), Votes, Meldungen und Challenges.
const express = require('express');
const rateLimit = require('express-rate-limit');
const { one, all, run, tx } = require('../db');
const { HttpError, clean, sqlTime } = require('../util');
const { requireUser } = require('../auth');
const challenges = require('../services/challenges');

const router = express.Router();
const REPORT_HIDE_THRESHOLD = 3;
const reportLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

function feedItem(r, votedSet) {
  return {
    id: r.id,
    level: r.level,
    lang: r.lang,
    title: r.title,
    lines: JSON.parse(r.lines),
    closing: r.closing,
    burnScore: r.burn_score,
    emoji: r.emoji,
    votes: r.votes,
    voted: votedSet.has(r.id),
    author: { name: r.display_name || '???', emoji: r.avatar_emoji || '💀' },
    publishedAt: r.published_at,
  };
}

function votedSetFor(user, ids) {
  if (!user || !ids.length) return new Set();
  const rows = all(`SELECT roast_id FROM votes WHERE user_id = ? AND roast_id IN (${ids.map(() => '?').join(',')})`, user.id, ...ids);
  return new Set(rows.map((r) => r.roast_id));
}

router.get('/feed', (req, res) => {
  const sort = req.query.sort === 'new' ? 'new' : 'top';
  const limit = Math.min(30, Number(req.query.limit) || 20);
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const params = [];
  let where = 'r.published = 1 AND r.hidden = 0';
  if (req.query.challenge) {
    where += ' AND r.challenge_id = ?';
    params.push(Number(req.query.challenge));
  } else if (sort === 'top' && req.query.period !== 'all') {
    where += ' AND r.published_at >= ?';
    params.push(sqlTime(new Date(Date.now() - 7 * 86400000)));
  }
  const order = sort === 'new' ? 'r.published_at DESC' : 'r.votes DESC, r.published_at DESC';
  const rows = all(`SELECT r.*, u.display_name, u.avatar_emoji FROM roasts r LEFT JOIN users u ON u.id = r.user_id
                    WHERE ${where} ORDER BY ${order} LIMIT ? OFFSET ?`, ...params, limit, offset);
  const voted = votedSetFor(req.user, rows.map((r) => r.id));
  res.json({ items: rows.map((r) => feedItem(r, voted)) });
});

router.post('/feed/:id/vote', requireUser, (req, res) => {
  const r = one('SELECT id FROM roasts WHERE id = ? AND published = 1 AND hidden = 0', req.params.id);
  if (!r) throw new HttpError(404, 'not_found');
  const result = tx(() => {
    const existing = one('SELECT 1 FROM votes WHERE user_id = ? AND roast_id = ?', req.user.id, r.id);
    if (existing) {
      run('DELETE FROM votes WHERE user_id = ? AND roast_id = ?', req.user.id, r.id);
      run('UPDATE roasts SET votes = MAX(0, votes - 1) WHERE id = ?', r.id);
    } else {
      run('INSERT INTO votes (user_id, roast_id) VALUES (?,?)', req.user.id, r.id);
      run('UPDATE roasts SET votes = votes + 1 WHERE id = ?', r.id);
    }
    return { voted: !existing, votes: one('SELECT votes FROM roasts WHERE id = ?', r.id).votes };
  });
  res.json(result);
});

/** Schutz vor Mobbing: Jeder kann melden; ab 3 Meldungen wird automatisch ausgeblendet bis zur Prüfung. */
router.post('/feed/:id/report', requireUser, reportLimiter, (req, res) => {
  const r = one('SELECT id FROM roasts WHERE id = ? AND published = 1', req.params.id);
  if (!r) throw new HttpError(404, 'not_found');
  const reasons = ['bullying', 'not_me', 'hate', 'minor', 'other'];
  const reason = reasons.includes(req.body?.reason) ? req.body.reason : 'other';
  const note = clean(req.body?.note, 300);
  const ins = run('INSERT OR IGNORE INTO reports (roast_id, reporter_id, reason) VALUES (?,?,?)', r.id, req.user.id, note ? `${reason}: ${note}` : reason);
  if (ins.changes) {
    run('UPDATE roasts SET reports = reports + 1 WHERE id = ?', r.id);
    // "not_me" / "minor" sind besonders kritisch → sofort ausblenden
    run('UPDATE roasts SET hidden = 1 WHERE id = ? AND (reports >= ? OR ? IN (\'not_me\',\'minor\'))', r.id, REPORT_HIDE_THRESHOLD, reason);
  }
  res.json({ ok: true });
});

router.get('/challenges', (req, res) => {
  challenges.rewardFinished();
  const { daily, weekly } = challenges.current();
  const top = (c) => {
    const rows = all(`SELECT r.*, u.display_name, u.avatar_emoji FROM roasts r LEFT JOIN users u ON u.id = r.user_id
                      WHERE r.challenge_id = ? AND r.published = 1 AND r.hidden = 0 ORDER BY r.votes DESC, r.published_at ASC LIMIT 10`, c.id);
    const voted = votedSetFor(req.user, rows.map((r) => r.id));
    return rows.map((r) => feedItem(r, voted));
  };
  const fmt = (c) => ({
    id: c.id, kind: c.kind, period: c.period_key, theme: { de: c.theme_de, en: c.theme_en }, reward: c.reward_credits,
    participants: one('SELECT COUNT(DISTINCT user_id) AS n FROM roasts WHERE challenge_id = ?', c.id).n,
    joined: req.user ? Boolean(one('SELECT 1 FROM roasts WHERE challenge_id = ? AND user_id = ?', c.id, req.user.id)) : false,
    top: top(c),
  });
  res.json({ daily: fmt(daily), weekly: fmt(weekly) });
});

module.exports = router;
