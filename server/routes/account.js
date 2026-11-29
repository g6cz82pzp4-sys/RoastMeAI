'use strict';
// Profil, Empfehlungen, Datenexport (Art. 15/20 DSGVO) und vollständige Kontolöschung (Art. 17 DSGVO).
const express = require('express');
const bcrypt = require('bcryptjs');
const config = require('../config');
const { one, all, run, tx } = require('../db');
const { HttpError, clean } = require('../util');
const { requireUser, publicUser, destroySession } = require('../auth');
const credits = require('../services/credits');
const { cancelSubscriptionFor } = require('./payments');

const router = express.Router();
const EMOJIS = ['💀', '🔥', '😈', '🤡', '👽', '🤖', '🦄', '🐸', '😎', '🥶', '🫠', '👑', '🍕', '🌶️', '🧨', '🦖'];

router.get('/', (req, res) => {
  if (!req.user) return res.json({ user: null });
  res.json({ user: publicUser(req.user), quota: credits.quota(req.user) });
});

router.patch('/', requireUser, async (req, res) => {
  const b = req.body || {};
  const u = req.user;
  const displayName = b.displayName !== undefined ? clean(b.displayName, 40) || u.display_name : u.display_name;
  const avatar = EMOJIS.includes(b.avatarEmoji) ? b.avatarEmoji : u.avatar_emoji;
  const lang = b.lang === 'en' || b.lang === 'de' ? b.lang : u.lang;
  const marketing = b.marketingOptIn !== undefined ? (b.marketingOptIn ? 1 : 0) : u.marketing_opt_in;
  if (b.newPassword) {
    const np = String(b.newPassword);
    if (np.length < 8 || np.length > 200) throw new HttpError(400, 'weak_password');
    if (u.password_hash && !(await bcrypt.compare(String(b.currentPassword || ''), u.password_hash))) throw new HttpError(401, 'invalid_credentials');
    run('UPDATE users SET password_hash = ? WHERE id = ?', await bcrypt.hash(np, 12), u.id);
  }
  run('UPDATE users SET display_name = ?, avatar_emoji = ?, lang = ?, marketing_opt_in = ? WHERE id = ?', displayName, avatar, lang, marketing, u.id);
  res.json({ user: publicUser(one('SELECT * FROM users WHERE id = ?', u.id)) });
});

router.get('/referrals', requireUser, (req, res) => {
  const stats = one(`SELECT COUNT(*) AS invited, COALESCE(SUM(rewarded),0) AS rewarded FROM referrals WHERE referrer_id = ?`, req.user.id);
  res.json({
    code: req.user.referral_code,
    link: `${config.baseUrl}/?ref=${req.user.referral_code}`,
    invited: stats.invited,
    rewarded: stats.rewarded,
    bonusPerFriend: config.limits.referralBonusCredits,
    max: config.limits.maxReferralsRewarded,
  });
});

router.get('/ledger', requireUser, (req, res) => {
  res.json({ entries: all('SELECT delta_premium, delta_video, reason, created_at FROM credit_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 50', req.user.id) });
});

router.get('/export', requireUser, (req, res) => {
  const uid = req.user.id;
  const { password_hash: _ph, ...user } = req.user;
  const data = {
    exportedAt: new Date().toISOString(),
    notice: 'Fotos werden von ROAST ME AI nicht gespeichert und sind daher nicht enthalten.',
    user,
    roasts: all('SELECT id, level, lang, title, lines, closing, burn_score, tags, emoji, is_premium, cost_type, published, votes, created_at FROM roasts WHERE user_id = ?', uid),
    battles: all('SELECT id, code, level, status, winner, created_at FROM battles WHERE creator_id = ? OR opponent_id = ?', uid, uid),
    votes: all('SELECT roast_id, created_at FROM votes WHERE user_id = ?', uid),
    reports: all('SELECT roast_id, reason, created_at FROM reports WHERE reporter_id = ?', uid),
    payments: all('SELECT product, amount_cents, currency, status, created_at FROM payments WHERE user_id = ?', uid),
    creditLedger: all('SELECT delta_premium, delta_video, reason, created_at FROM credit_ledger WHERE user_id = ?', uid),
    referrals: all('SELECT referee_id, rewarded, created_at FROM referrals WHERE referrer_id = ?', uid),
    sessions: all('SELECT user_agent, created_at, expires_at FROM sessions WHERE user_id = ?', uid),
  };
  res.set('content-disposition', 'attachment; filename="roast-me-ai-export.json"');
  res.json(data);
});

/**
 * Vollständige Löschung: Konto, Roasts, Votes, Sessions, Battles.
 * Zahlungsbelege bleiben wegen gesetzlicher Aufbewahrungspflichten anonymisiert (ohne Personenbezug) erhalten.
 */
router.delete('/', requireUser, async (req, res) => {
  if (req.body?.confirm !== 'DELETE' && req.body?.confirm !== 'LÖSCHEN') throw new HttpError(400, 'confirm_required');
  const u = req.user;
  await cancelSubscriptionFor(u);
  tx(() => {
    run('DELETE FROM roasts WHERE user_id = ?', u.id);
    run('DELETE FROM battles WHERE creator_id = ?', u.id);
    run('UPDATE battles SET opponent_id = NULL WHERE opponent_id = ?', u.id);
    run('UPDATE payments SET user_id = NULL WHERE user_id = ?', u.id);
    run('UPDATE ai_usage SET user_id = NULL WHERE user_id = ?', u.id);
    run('INSERT INTO audit_log (actor_id, action, target) VALUES (NULL, ?, NULL)', 'account_deleted');
    run('DELETE FROM users WHERE id = ?', u.id);
  });
  destroySession(req, res);
  res.json({ ok: true });
});

module.exports = { router, EMOJIS };
