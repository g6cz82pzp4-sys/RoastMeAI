'use strict';
// Roast-Battles: zwei Personen nehmen freiwillig teil. Fotos werden NICHT gespeichert –
// vom ersten Selfie bleibt nur eine neutrale Textbeschreibung bis zum Battle-Ende.
const express = require('express');
const config = require('../config');
const { one, all, run } = require('../db');
const { id, code, sqlTime, HttpError } = require('../util');
const { requireUser } = require('../auth');
const ai = require('../services/ai');
const { createRoast, serialize, upload, roastLimiter, requireConsent } = require('./roasts');

const router = express.Router();

function view(b, user) {
  const creator = one('SELECT display_name, avatar_emoji FROM users WHERE id = ?', b.creator_id);
  const opponent = b.opponent_id ? one('SELECT display_name, avatar_emoji FROM users WHERE id = ?', b.opponent_id) : null;
  const isParticipant = user && (user.id === b.creator_id || user.id === b.opponent_id);
  const out = {
    id: b.id,
    code: b.code,
    level: b.level,
    lang: b.lang,
    status: b.status === 'waiting' && b.expires_at < sqlTime() ? 'expired' : b.status,
    creator: creator ? { name: creator.display_name, emoji: creator.avatar_emoji } : null,
    opponent: opponent ? { name: opponent.display_name, emoji: opponent.avatar_emoji } : null,
    role: !user ? null : user.id === b.creator_id ? 'creator' : user.id === b.opponent_id ? 'opponent' : null,
    link: `${config.baseUrl}/#/battle/${b.code}`,
    createdAt: b.created_at,
    expiresAt: b.expires_at,
  };
  if (b.status === 'done' && isParticipant) {
    const cr = b.creator_roast_id && one('SELECT * FROM roasts WHERE id = ?', b.creator_roast_id);
    const or = b.opponent_roast_id && one('SELECT * FROM roasts WHERE id = ?', b.opponent_roast_id);
    out.creatorRoast = cr ? serialize(cr) : null;
    out.opponentRoast = or ? serialize(or) : null;
    out.verdict = b.verdict ? JSON.parse(b.verdict) : null;
    out.winner = b.winner;
  }
  return out;
}

router.get('/', requireUser, (req, res) => {
  const rows = all('SELECT * FROM battles WHERE creator_id = ? OR opponent_id = ? ORDER BY created_at DESC LIMIT 30', req.user.id, req.user.id);
  res.json({ battles: rows.map((b) => view(b, req.user)) });
});

router.post('/', requireUser, roastLimiter, upload.single('photo'), async (req, res) => {
  const b = req.body || {};
  requireConsent(b);
  if (b.consentBattle !== '1') throw new HttpError(400, 'consent_battle_required');
  const level = ['sanft', 'brutal', 'endgegner'].includes(b.level) ? b.level : 'brutal';
  const lang = b.lang === 'en' ? 'en' : 'de';
  const battleId = id();
  let battleCode;
  do battleCode = code(6); while (one('SELECT 1 FROM battles WHERE code = ?', battleCode));
  run('INSERT INTO battles (id, code, creator_id, level, lang, status, expires_at) VALUES (?,?,?,?,?,?,?)',
    battleId, battleCode, req.user.id, level, lang, 'creating', sqlTime(new Date(Date.now() + 72 * 3600000)));
  try {
    const { roast, description } = await createRoast({ user: req.user, file: req.file, level, lang, premium: false, battleId });
    run(`UPDATE battles SET status = 'waiting', creator_roast_id = ?, creator_description = ? WHERE id = ?`, roast.id, description, battleId);
  } catch (e) {
    run('DELETE FROM battles WHERE id = ?', battleId);
    throw e;
  }
  res.status(201).json({ battle: view(one('SELECT * FROM battles WHERE id = ?', battleId), req.user) });
});

router.get('/:code', (req, res) => {
  const b = one('SELECT * FROM battles WHERE code = ?', String(req.params.code).toUpperCase());
  if (!b || b.status === 'creating') throw new HttpError(404, 'not_found');
  res.json({ battle: view(b, req.user) });
});

router.post('/:code/join', requireUser, roastLimiter, upload.single('photo'), async (req, res) => {
  const b = one('SELECT * FROM battles WHERE code = ?', String(req.params.code).toUpperCase());
  if (!b) throw new HttpError(404, 'not_found');
  if (b.creator_id === req.user.id) throw new HttpError(400, 'own_battle');
  if (b.status !== 'waiting' || b.expires_at < sqlTime()) throw new HttpError(409, 'battle_closed');
  requireConsent(req.body || {});
  if (req.body?.consentBattle !== '1') throw new HttpError(400, 'consent_battle_required');

  // Battle reservieren, damit nicht zwei Personen gleichzeitig beitreten.
  const lock = run(`UPDATE battles SET status = 'judging', opponent_id = ? WHERE id = ? AND status = 'waiting'`, req.user.id, b.id);
  if (!lock.changes) throw new HttpError(409, 'battle_closed');
  try {
    const { roast, description } = await createRoast({ user: req.user, file: req.file, level: b.level, lang: b.lang, premium: false, battleId: b.id });
    const cr = one('SELECT * FROM roasts WHERE id = ?', b.creator_roast_id);
    const verdict = await ai.judgeBattle({
      userId: req.user.id,
      lang: b.lang,
      creator: { description: b.creator_description || '', lines: JSON.parse(cr.lines), closing: cr.closing },
      opponent: { description, lines: JSON.parse(roast.lines), closing: roast.closing },
    });
    run(`UPDATE battles SET status = 'done', opponent_roast_id = ?, verdict = ?, winner = ?, creator_description = NULL WHERE id = ?`,
      roast.id, JSON.stringify(verdict), verdict.winner, b.id);
  } catch (e) {
    run(`UPDATE battles SET status = 'waiting', opponent_id = NULL WHERE id = ? AND status = 'judging'`, b.id);
    throw e;
  }
  res.json({ battle: view(one('SELECT * FROM battles WHERE id = ?', b.id), req.user) });
});

module.exports = router;
