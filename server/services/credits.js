'use strict';
const config = require('../config');
const { one, run, tx } = require('../db');
const { startOfLocalDayUtc, sqlTime, HttpError } = require('../util');
const { isVip } = require('../auth');

function freeUsedToday(userId) {
  return one(`SELECT COUNT(*) AS n FROM roasts WHERE user_id = ? AND cost_type = 'free' AND created_at >= ?`,
    userId, startOfLocalDayUtc()).n;
}

function vipUsedToday(userId) {
  return one(`SELECT COUNT(*) AS n FROM roasts WHERE user_id = ? AND cost_type = 'vip' AND created_at >= ?`,
    userId, startOfLocalDayUtc()).n;
}

function vipVideosThisMonth(userId) {
  const start = sqlTime(new Date(Date.now() - 30 * 86400000));
  return one(`SELECT COUNT(*) AS n FROM credit_ledger WHERE user_id = ? AND reason = 'vip_video' AND created_at >= ?`,
    userId, start).n;
}

function quota(user) {
  const freeUsed = freeUsedToday(user.id);
  return {
    freePerDay: config.limits.freeRoastsPerDay,
    freeLeft: Math.max(0, config.limits.freeRoastsPerDay - freeUsed),
    premiumCredits: user.premium_credits,
    videoCredits: user.video_credits,
    vip: isVip(user),
    vipLeftToday: isVip(user) ? Math.max(0, config.limits.vipRoastsPerDay - vipUsedToday(user.id)) : 0,
    vipVideosLeft: isVip(user) ? Math.max(0, config.limits.vipVideosPerMonth - vipVideosThisMonth(user.id)) : 0,
  };
}

/**
 * Bestimmt, womit ein Roast bezahlt wird – OHNE abzubuchen.
 * premium=true verlangt Premium (VIP oder Premium-Guthaben).
 */
function planRoastPayment(user, premium) {
  const q = quota(user);
  if (premium) {
    if (q.vip && q.vipLeftToday > 0) return 'vip';
    if (user.premium_credits > 0) return 'premium';
    throw new HttpError(402, 'premium_required');
  }
  if (q.freeLeft > 0) return 'free';
  if (q.vip && q.vipLeftToday > 0) return 'vip';
  if (user.premium_credits > 0) return 'premium';
  throw new HttpError(402, 'free_limit_reached');
}

/** Bucht nach erfolgreicher KI-Antwort ab (atomar, verhindert negatives Guthaben). */
function commitRoastPayment(userId, costType, roastId) {
  if (costType !== 'premium') return;
  const r = run('UPDATE users SET premium_credits = premium_credits - 1 WHERE id = ? AND premium_credits > 0', userId);
  if (r.changes !== 1) throw new HttpError(402, 'premium_required');
  run('INSERT INTO credit_ledger (user_id, delta_premium, reason, ref) VALUES (?,?,?,?)', userId, -1, 'roast', roastId);
}

function grant(userId, { premium = 0, video = 0 }, reason, ref) {
  tx(() => {
    run('UPDATE users SET premium_credits = premium_credits + ?, video_credits = video_credits + ? WHERE id = ?', premium, video, userId);
    run('INSERT INTO credit_ledger (user_id, delta_premium, delta_video, reason, ref) VALUES (?,?,?,?,?)', userId, premium, video, reason, ref || null);
  });
}

/** Video freischalten: VIP-Kontingent oder Video-Guthaben. */
function consumeVideo(user, roastId) {
  return tx(() => {
    const q = quota(user);
    if (q.vip && q.vipVideosLeft > 0) {
      run('INSERT INTO credit_ledger (user_id, reason, ref) VALUES (?,?,?)', user.id, 'vip_video', roastId);
      return 'vip';
    }
    const r = run('UPDATE users SET video_credits = video_credits - 1 WHERE id = ? AND video_credits > 0', user.id);
    if (r.changes !== 1) throw new HttpError(402, 'video_required');
    run('INSERT INTO credit_ledger (user_id, delta_video, reason, ref) VALUES (?,?,?,?)', user.id, -1, 'video', roastId);
    return 'credit';
  });
}

/** Empfehlungsbonus nach dem ersten Roast des Eingeladenen (erschwert Fake-Accounts). */
function maybeRewardReferral(refereeId) {
  const ref = one('SELECT * FROM referrals WHERE referee_id = ? AND rewarded = 0', refereeId);
  if (!ref) return;
  const count = one('SELECT COUNT(*) AS n FROM referrals WHERE referrer_id = ? AND rewarded = 1', ref.referrer_id).n;
  run('UPDATE referrals SET rewarded = 1 WHERE referee_id = ?', refereeId);
  const bonus = config.limits.referralBonusCredits;
  grant(refereeId, { premium: bonus }, 'referral_welcome', ref.referrer_id);
  if (count < config.limits.maxReferralsRewarded) grant(ref.referrer_id, { premium: bonus }, 'referral', refereeId);
}

module.exports = { quota, planRoastPayment, commitRoastPayment, grant, consumeVideo, maybeRewardReferral };
