'use strict';
// Tägliche & wöchentliche Challenges – rotieren automatisch, können im Admin überschrieben werden.
const { one, run, all } = require('../db');
const { localDate, isoWeek } = require('../util');
const credits = require('./credits');

const DAILY = [
  ['Dein bestes Montagsgesicht', 'Your best Monday face', 'Müdigkeit, Kaffee, Montagsstimmung'],
  ['Spiegel-Selfie im Badezimmer', 'Bathroom mirror selfie', 'Spiegel, Badezimmer, Pose'],
  ['Dein Outfit von heute', "Today's outfit", 'Kleidung, Styling, Modebewusstsein'],
  ['Selfie mit deinem Frühstück', 'Selfie with your breakfast', 'Essen, Frühstück, Morgenroutine'],
  ['Die dramatischste Pose', 'The most dramatic pose', 'Drama, Pose, Theatralik'],
  ['Selfie bei der Arbeit / in der Uni', 'Selfie at work / uni', 'Arbeitsplatz, Schreibtisch, Produktivität'],
  ['Dein Gym-Selfie', 'Your gym selfie', 'Fitness, Muskeln zeigen, Motivation'],
  ['Selfie mit Sonnenbrille', 'Selfie with sunglasses', 'Coolness, Sonnenbrille, Attitüde'],
  ['Dein Auto-Selfie', 'Your car selfie', 'Auto, Fahrersitz, Gurt'],
  ['Selfie mit Haustier (oder Kuscheltier)', 'Selfie with a pet (or plushie)', 'Tier, Kuscheln, wer ist süßer'],
  ['Dein Gaming-Setup', 'Your gaming setup', 'Gaming, RGB, Headset'],
  ['Selfie im Bett', 'Selfie in bed', 'Faulheit, Bett, Sonntag'],
  ['Duckface-Revival', 'Duckface revival', 'Duckface, 2012, Nostalgie'],
  ['Selfie beim Kochen', 'Selfie while cooking', 'Küche, Kochkünste, Chaos'],
];

const WEEKLY = [
  ['Woche der Urlaubsfotos', 'Vacation photo week', 'Urlaub, Strand, Tourist'],
  ['Woche der Business-Selfies', 'Business selfie week', 'Anzug, LinkedIn, Karriere'],
  ['Woche der Festival-Looks', 'Festival look week', 'Festival, Glitzer, Outfit'],
  ['Woche der Retro-Styles', 'Retro style week', '80er, 90er, Retro'],
  ['Woche der Winter-Selfies', 'Winter selfie week', 'Mütze, Schal, Kälte'],
  ['Woche der Filter-Verbrechen', 'Filter crime week', 'Filter, Beauty-Modus, Bildbearbeitung'],
];

function hashIndex(key, len) {
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % len;
}

function ensure(kind, key) {
  let row = one('SELECT * FROM challenges WHERE kind = ? AND period_key = ?', kind, key);
  if (!row) {
    const list = kind === 'daily' ? DAILY : WEEKLY;
    const [de, en, hint] = list[hashIndex(key, list.length)];
    run('INSERT OR IGNORE INTO challenges (kind, period_key, theme_de, theme_en, hint, reward_credits) VALUES (?,?,?,?,?,?)',
      kind, key, de, en, hint, kind === 'daily' ? 1 : 5);
    row = one('SELECT * FROM challenges WHERE kind = ? AND period_key = ?', kind, key);
  }
  return row;
}

function current() {
  return { daily: ensure('daily', localDate()), weekly: ensure('weekly', isoWeek()) };
}

/** Belohnt die Top-3 abgeschlossener Challenges (einmalig, idempotent). */
function rewardFinished() {
  const today = localDate();
  const week = isoWeek();
  const open = [
    ...all(`SELECT * FROM challenges WHERE rewarded = 0 AND kind = 'daily' AND period_key < ?`, today),
    ...all(`SELECT * FROM challenges WHERE rewarded = 0 AND kind = 'weekly' AND period_key < ?`, week),
  ];
  for (const c of open) {
    const winners = all(`SELECT user_id, MAX(votes) AS v FROM roasts
      WHERE challenge_id = ? AND published = 1 AND hidden = 0 AND votes > 0 AND user_id IS NOT NULL
      GROUP BY user_id ORDER BY v DESC LIMIT 3`, c.id);
    run('UPDATE challenges SET rewarded = 1 WHERE id = ?', c.id);
    winners.forEach((w, i) => {
      const amount = Math.max(1, Math.round(c.reward_credits / (i + 1)));
      credits.grant(w.user_id, { premium: amount }, `challenge_${c.kind}_top${i + 1}`, String(c.id));
    });
  }
}

module.exports = { current, ensure, rewardFinished };
