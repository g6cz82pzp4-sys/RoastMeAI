'use strict';
const express = require('express');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { one, all, run, tx } = require('../db');
const { id, HttpError, clean } = require('../util');
const { requireUser, isVip } = require('../auth');
const ai = require('../services/ai');
const tts = require('../services/tts');
const credits = require('../services/credits');
const challenges = require('../services/challenges');

const router = express.Router();

// Fotos werden ausschließlich im Arbeitsspeicher verarbeitet – nie auf Festplatte geschrieben.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.limits.maxUploadBytes, files: 1, fields: 10 },
});

const roastLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.ROAST_RATE_PER_MIN || 6),
  handler: (req, res) => res.status(429).json({ error: 'too_many' }),
  keyGenerator: (req) => req.user?.id || rateLimit.ipKeyGenerator(req.ip),
  standardHeaders: true,
  legacyHeaders: false,
});

function serialize(r, { owner = false } = {}) {
  return {
    id: r.id,
    level: r.level,
    lang: r.lang,
    title: r.title,
    lines: JSON.parse(r.lines),
    closing: r.closing,
    burnScore: r.burn_score,
    tags: JSON.parse(r.tags || '[]'),
    emoji: r.emoji,
    isPremium: Boolean(r.is_premium),
    published: Boolean(r.published),
    votes: r.votes,
    battleId: r.battle_id,
    challengeId: r.challenge_id,
    createdAt: r.created_at,
    ...(owner ? { videoUnlocked: Boolean(r.video_unlocked), costType: r.cost_type, ttsLeft: Math.max(0, 5 - r.tts_count) } : {}),
  };
}

/**
 * Gemeinsame Roast-Logik (auch von Battles genutzt).
 * Bucht erst NACH erfolgreicher KI-Antwort ab – fehlgeschlagene oder abgelehnte Fotos kosten nichts.
 */
async function createRoast({ user, file, level, lang, premium, challengeId, challengeTheme, context, battleId }) {
  if (!file?.buffer) throw new HttpError(400, 'photo_required');
  if (!ai.LEVELS[level]) throw new HttpError(400, 'invalid_level');
  if (!ai.detectImageType(file.buffer)) throw new HttpError(415, 'unsupported_image');
  if (level === 'apokalypse') premium = true;
  const costType = credits.planRoastPayment(user, premium);

  const recent = all('SELECT title FROM roasts WHERE user_id = ? ORDER BY created_at DESC LIMIT 6', user.id).map((r) => r.title);
  let result;
  try {
    result = await ai.roastImage({ userId: user.id, imageBuffer: file.buffer, level, lang, premium, avoidTitles: recent, challenge: challengeTheme, context });
  } finally {
    file.buffer.fill(0); // Bilddaten sofort aus dem Speicher entfernen
    file.buffer = null;
  }

  const roastId = id();
  tx(() => {
    run(`INSERT INTO roasts (id, user_id, level, lang, title, lines, closing, burn_score, tags, emoji, angle, is_premium, cost_type, challenge_id, battle_id)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      roastId, user.id, level, lang, result.title, JSON.stringify(result.lines), result.closing, result.burnScore,
      JSON.stringify(result.tags), result.emoji, result.angle, premium ? 1 : 0, costType, challengeId || null, battleId || null);
    credits.commitRoastPayment(user.id, costType, roastId);
  });
  credits.maybeRewardReferral(user.id);
  return { roast: one('SELECT * FROM roasts WHERE id = ?', roastId), description: result.description };
}

function requireConsent(body) {
  if (body.consentSelf !== '1') throw new HttpError(400, 'consent_self_required');
}

router.get('/quota', requireUser, (req, res) => {
  res.json(credits.quota(req.user));
});

router.post('/', requireUser, roastLimiter, upload.single('photo'), async (req, res) => {
  const b = req.body || {};
  requireConsent(b);
  const lang = b.lang === 'en' ? 'en' : 'de';
  let challengeId = null;
  let challengeTheme = null;
  if (b.challenge === 'daily' || b.challenge === 'weekly') {
    const c = challenges.current()[b.challenge];
    challengeId = c.id;
    challengeTheme = lang === 'en' ? c.theme_en : c.theme_de;
  }
  const { roast } = await createRoast({
    user: req.user, file: req.file, level: String(b.level || ''), lang, premium: b.premium === '1',
    challengeId, challengeTheme, context: clean(b.context, 140),
  });
  const user = one('SELECT * FROM users WHERE id = ?', req.user.id);
  res.status(201).json({ roast: serialize(roast, { owner: true }), quota: credits.quota(user) });
});

router.get('/', requireUser, (req, res) => {
  const limit = Math.min(50, Number(req.query.limit) || 20);
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const rows = all('SELECT * FROM roasts WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', req.user.id, limit, offset);
  res.json({ roasts: rows.map((r) => serialize(r, { owner: true })) });
});

router.get('/:id', (req, res) => {
  const r = one('SELECT * FROM roasts WHERE id = ?', req.params.id);
  if (!r) throw new HttpError(404, 'not_found');
  const owner = req.user && r.user_id === req.user.id;
  if (!owner && (!r.published || r.hidden)) throw new HttpError(404, 'not_found');
  res.json({ roast: serialize(r, { owner }) });
});

router.delete('/:id', requireUser, (req, res) => {
  const r = run('DELETE FROM roasts WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!r.changes) throw new HttpError(404, 'not_found');
  res.json({ ok: true });
});

/** Freiwillige Veröffentlichung in der "Hall of Flame" (nur Text, niemals das Foto). */
router.post('/:id/publish', requireUser, (req, res) => {
  const r = one('SELECT * FROM roasts WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!r) throw new HttpError(404, 'not_found');
  const publish = req.body?.publish === true;
  if (publish && req.body?.confirmRules !== true) throw new HttpError(400, 'rules_required');
  run('UPDATE roasts SET published = ?, published_at = CASE WHEN ? = 1 THEN datetime(\'now\') ELSE published_at END WHERE id = ?',
    publish ? 1 : 0, publish ? 1 : 0, r.id);
  res.json({ roast: serialize(one('SELECT * FROM roasts WHERE id = ?', r.id), { owner: true }) });
});

function roastSpeechText(r) {
  return [r.title, ...JSON.parse(r.lines), r.closing].join(' \n');
}

/** KI-Sprachausgabe – für Premium-Roasts und freigeschaltete Videos. */
router.post('/:id/voice', requireUser, async (req, res) => {
  const r = one('SELECT * FROM roasts WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!r) throw new HttpError(404, 'not_found');
  if (!r.is_premium && !r.video_unlocked && !isVip(req.user)) throw new HttpError(402, 'premium_required');
  const voice = tts.VOICES.includes(req.body?.voice) ? req.body.voice : 'announcer';
  const upd = run('UPDATE roasts SET tts_count = tts_count + 1 WHERE id = ? AND tts_count < 5', r.id);
  if (!upd.changes) throw new HttpError(429, 'tts_limit');
  try {
    const audio = await tts.synthesize({ userId: req.user.id, text: roastSpeechText(r), voice });
    res.set('content-type', 'audio/mpeg').set('cache-control', 'private, no-store').send(audio);
  } catch (e) {
    run('UPDATE roasts SET tts_count = tts_count - 1 WHERE id = ?', r.id);
    throw e;
  }
});

/** Schaltet das animierte 9:16-Video frei (verbraucht Video-Guthaben bzw. VIP-Kontingent). */
router.post('/:id/video', requireUser, (req, res) => {
  const r = one('SELECT * FROM roasts WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
  if (!r) throw new HttpError(404, 'not_found');
  if (!r.video_unlocked) {
    credits.consumeVideo(req.user, r.id);
    run('UPDATE roasts SET video_unlocked = 1 WHERE id = ?', r.id);
  }
  const user = one('SELECT * FROM users WHERE id = ?', req.user.id);
  res.json({ unlocked: true, quota: credits.quota(user), tts: config.features.tts });
});

module.exports = { router, createRoast, serialize, upload, roastLimiter, requireConsent };
