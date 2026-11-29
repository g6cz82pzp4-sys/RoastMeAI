'use strict';
const crypto = require('node:crypto');
const config = require('./config');
const { one, run } = require('./db');
const { sha256, sqlTime, HttpError } = require('./util');

const COOKIE = 'rm_session';
const SESSION_DAYS = 60;

function createSession(res, userId, userAgent) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  run('INSERT INTO sessions (token_hash, user_id, user_agent, expires_at) VALUES (?,?,?,?)',
    sha256(token), userId, String(userAgent || '').slice(0, 200), sqlTime(expires));
  res.cookie(COOKIE, token, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'lax',
    expires,
    path: '/',
  });
}

function destroySession(req, res) {
  const token = req.cookies?.[COOKIE];
  if (token) run('DELETE FROM sessions WHERE token_hash = ?', sha256(token));
  res.clearCookie(COOKIE, { path: '/' });
}

function isVip(user) {
  return Boolean(user?.vip_until && user.vip_until > sqlTime());
}

/** Lädt den Benutzer aus dem Session-Cookie (falls vorhanden). */
function loadUser(req, _res, next) {
  const token = req.cookies?.[COOKIE];
  req.user = null;
  if (token) {
    const row = one(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
                     WHERE s.token_hash = ? AND s.expires_at > ?`, sha256(token), sqlTime());
    if (row && !row.banned) {
      req.user = row;
      if (!row.last_seen_at || row.last_seen_at < sqlTime(new Date(Date.now() - 5 * 60000))) {
        run('UPDATE users SET last_seen_at = ? WHERE id = ?', sqlTime(), row.id);
      }
    }
  }
  next();
}

function requireUser(req, _res, next) {
  if (!req.user) throw new HttpError(401, 'auth_required');
  next();
}

function requireAdmin(req, _res, next) {
  if (!req.user) throw new HttpError(401, 'auth_required');
  if (req.user.role !== 'admin') throw new HttpError(403, 'forbidden');
  next();
}

/** CSRF-Schutz: Zustandsändernde API-Aufrufe müssen per fetch mit eigenem Header kommen. */
function csrfGuard(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.path.startsWith('/api/payments/webhook')) return next();
  if (req.get('x-roast-client') !== '1') throw new HttpError(403, 'csrf');
  const origin = req.get('origin');
  if (origin && config.isProd && origin !== config.baseUrl) throw new HttpError(403, 'csrf_origin');
  next();
}

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    emailVerified: Boolean(u.email_verified),
    displayName: u.display_name,
    avatarEmoji: u.avatar_emoji,
    lang: u.lang,
    role: u.role,
    referralCode: u.referral_code,
    premiumCredits: u.premium_credits,
    videoCredits: u.video_credits,
    vip: isVip(u),
    vipUntil: u.vip_until,
    hasPassword: Boolean(u.password_hash),
    hasGoogle: Boolean(u.google_sub),
    marketingOptIn: Boolean(u.marketing_opt_in),
    createdAt: u.created_at,
  };
}

module.exports = { createSession, destroySession, loadUser, requireUser, requireAdmin, csrfGuard, publicUser, isVip, COOKIE };
