'use strict';
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const rateLimit = require('express-rate-limit');
const { OAuth2Client } = require('google-auth-library');
const config = require('../config');
const { one, run, tx } = require('../db');
const { id, code, sha256, sqlTime, ageFromBirthdate, HttpError, clean } = require('../util');
const { createSession, destroySession, publicUser } = require('../auth');
const mailer = require('../services/mailer');

const router = express.Router();
const googleClient = config.features.google ? new OAuth2Client(config.google.clientId) : null;
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
router.use(limiter);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validateSignupBasics(body) {
  const birthdate = String(body.birthdate || '');
  const age = ageFromBirthdate(birthdate);
  if (age < 0 || age > 120) throw new HttpError(400, 'invalid_birthdate');
  if (age < config.minAge) throw new HttpError(403, 'too_young', undefined, { minAge: config.minAge });
  if (body.acceptTerms !== true) throw new HttpError(400, 'terms_required');
  if (body.acceptAi !== true) throw new HttpError(400, 'ai_consent_required');
  return birthdate;
}

function insertUser({ email, emailVerified, passwordHash, googleSub, displayName, birthdate, lang, referral, marketing }) {
  return tx(() => {
    const userId = id();
    let refCode;
    do refCode = code(7); while (one('SELECT 1 FROM users WHERE referral_code = ?', refCode));
    const role = email && config.adminEmails.includes(email.toLowerCase()) ? 'admin' : 'user';
    const now = sqlTime();
    const referrer = referral ? one('SELECT id FROM users WHERE referral_code = ?', String(referral).toUpperCase()) : null;
    run(`INSERT INTO users (id, email, email_verified, password_hash, google_sub, display_name, birthdate, lang, role,
           referral_code, referred_by, consent_terms_at, consent_ai_at, marketing_opt_in)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      userId, email, emailVerified ? 1 : 0, passwordHash || null, googleSub || null, displayName, birthdate,
      lang === 'en' ? 'en' : 'de', role, refCode, referrer?.id || null, now, now, marketing ? 1 : 0);
    if (referrer) run('INSERT INTO referrals (referee_id, referrer_id) VALUES (?,?)', userId, referrer.id);
    return userId;
  });
}

async function sendToken(user, purpose) {
  const token = crypto.randomBytes(32).toString('base64url');
  const hours = purpose === 'verify' ? 48 : 1;
  run('DELETE FROM email_tokens WHERE user_id = ? AND purpose = ?', user.id, purpose);
  run('INSERT INTO email_tokens (token_hash, user_id, purpose, expires_at) VALUES (?,?,?,?)',
    sha256(token), user.id, purpose, sqlTime(new Date(Date.now() + hours * 3600000)));
  const link = `${config.baseUrl}/#/${purpose === 'verify' ? 'verify' : 'reset'}?token=${token}`;
  await mailer.send(purpose, user.email, user.lang, link);
}

router.post('/register', async (req, res) => {
  const b = req.body || {};
  const email = clean(b.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'invalid_email');
  const password = String(b.password || '');
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'weak_password');
  const displayName = clean(b.displayName, 40) || email.split('@')[0].slice(0, 40);
  const birthdate = validateSignupBasics(b);
  if (one('SELECT 1 FROM users WHERE email = ?', email)) throw new HttpError(409, 'email_taken');
  const passwordHash = await bcrypt.hash(password, 12);
  const userId = insertUser({ email, passwordHash, displayName, birthdate, lang: b.lang, referral: b.referral, marketing: b.marketing === true });
  const user = one('SELECT * FROM users WHERE id = ?', userId);
  await sendToken(user, 'verify').catch((e) => console.error('[mail]', e.message));
  createSession(res, userId, req.get('user-agent'));
  res.status(201).json({ user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const email = clean(req.body?.email, 254).toLowerCase();
  const user = one('SELECT * FROM users WHERE email = ?', email);
  const ok = user?.password_hash && (await bcrypt.compare(String(req.body?.password || ''), user.password_hash));
  if (!ok) throw new HttpError(401, 'invalid_credentials');
  if (user.banned) throw new HttpError(403, 'banned');
  createSession(res, user.id, req.get('user-agent'));
  res.json({ user: publicUser(user) });
});

/** Google-Anmeldung: verifiziert das ID-Token von Google Identity Services serverseitig. */
router.post('/google', async (req, res) => {
  if (!googleClient) throw new HttpError(503, 'google_not_configured');
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: String(req.body?.credential || ''), audience: config.google.clientId });
    payload = ticket.getPayload();
  } catch {
    throw new HttpError(401, 'google_invalid');
  }
  if (!payload?.sub) throw new HttpError(401, 'google_invalid');
  const email = payload.email_verified ? String(payload.email).toLowerCase() : null;
  let user = one('SELECT * FROM users WHERE google_sub = ?', payload.sub) || (email ? one('SELECT * FROM users WHERE email = ?', email) : null);

  if (!user) {
    // Neues Konto: Altersprüfung & Einwilligungen werden im selben Schritt verlangt.
    if (!req.body?.birthdate) {
      return res.status(428).json({ error: 'signup_details_required', name: payload.given_name || payload.name || '' });
    }
    const birthdate = validateSignupBasics(req.body);
    const userId = insertUser({
      email, emailVerified: Boolean(email), googleSub: payload.sub,
      displayName: clean(req.body.displayName || payload.given_name || payload.name || 'Roastie', 40),
      birthdate, lang: req.body.lang, referral: req.body.referral, marketing: req.body.marketing === true,
    });
    user = one('SELECT * FROM users WHERE id = ?', userId);
  } else if (!user.google_sub) {
    run('UPDATE users SET google_sub = ?, email_verified = 1 WHERE id = ?', payload.sub, user.id);
    user = one('SELECT * FROM users WHERE id = ?', user.id);
  }
  if (user.banned) throw new HttpError(403, 'banned');
  createSession(res, user.id, req.get('user-agent'));
  res.json({ user: publicUser(user) });
});

router.post('/logout', (req, res) => {
  destroySession(req, res);
  res.json({ ok: true });
});

router.post('/verify', (req, res) => {
  const t = one(`SELECT * FROM email_tokens WHERE token_hash = ? AND purpose = 'verify' AND expires_at > ?`, sha256(String(req.body?.token || '')), sqlTime());
  if (!t) throw new HttpError(400, 'invalid_token');
  run('UPDATE users SET email_verified = 1 WHERE id = ?', t.user_id);
  run('DELETE FROM email_tokens WHERE token_hash = ?', t.token_hash);
  res.json({ ok: true });
});

router.post('/resend-verification', async (req, res) => {
  if (!req.user) throw new HttpError(401, 'auth_required');
  if (req.user.email && !req.user.email_verified) await sendToken(req.user, 'verify');
  res.json({ ok: true });
});

router.post('/forgot', async (req, res) => {
  const email = clean(req.body?.email, 254).toLowerCase();
  const user = one('SELECT * FROM users WHERE email = ?', email);
  if (user) await sendToken(user, 'reset').catch((e) => console.error('[mail]', e.message));
  res.json({ ok: true }); // Immer gleiche Antwort – keine Konto-Enumeration.
});

router.post('/reset', async (req, res) => {
  const password = String(req.body?.password || '');
  if (password.length < 8 || password.length > 200) throw new HttpError(400, 'weak_password');
  const t = one(`SELECT * FROM email_tokens WHERE token_hash = ? AND purpose = 'reset' AND expires_at > ?`, sha256(String(req.body?.token || '')), sqlTime());
  if (!t) throw new HttpError(400, 'invalid_token');
  const hash = await bcrypt.hash(password, 12);
  tx(() => {
    run('UPDATE users SET password_hash = ?, email_verified = 1 WHERE id = ?', hash, t.user_id);
    run('DELETE FROM email_tokens WHERE user_id = ?', t.user_id);
    run('DELETE FROM sessions WHERE user_id = ?', t.user_id);
  });
  res.json({ ok: true });
});

module.exports = router;
