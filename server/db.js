'use strict';
// SQLite über das in Node eingebaute Modul `node:sqlite` (keine nativen Abhängigkeiten).
// Für hohe Last: dieselben Tabellen lassen sich 1:1 nach PostgreSQL übertragen (siehe docs/SCALING.md).
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const config = require('./config');

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
const db = new DatabaseSync(config.dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

const MIGRATIONS = [
  // 1 – Grundschema
  `
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE,
    email_verified INTEGER NOT NULL DEFAULT 0,
    password_hash TEXT,
    google_sub TEXT UNIQUE,
    display_name TEXT NOT NULL,
    avatar_emoji TEXT NOT NULL DEFAULT '💀',
    lang TEXT NOT NULL DEFAULT 'de',
    birthdate TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    referral_code TEXT NOT NULL UNIQUE,
    referred_by TEXT,
    premium_credits INTEGER NOT NULL DEFAULT 0,
    video_credits INTEGER NOT NULL DEFAULT 0,
    vip_until TEXT,
    stripe_customer_id TEXT,
    stripe_subscription_id TEXT,
    banned INTEGER NOT NULL DEFAULT 0,
    consent_terms_at TEXT NOT NULL,
    consent_ai_at TEXT NOT NULL,
    marketing_opt_in INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_seen_at TEXT
  );

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_agent TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL
  );
  CREATE INDEX idx_sessions_user ON sessions(user_id);

  CREATE TABLE email_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE challenges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL CHECK (kind IN ('daily','weekly')),
    period_key TEXT NOT NULL,
    theme_de TEXT NOT NULL,
    theme_en TEXT NOT NULL,
    hint TEXT NOT NULL,
    reward_credits INTEGER NOT NULL DEFAULT 0,
    rewarded INTEGER NOT NULL DEFAULT 0,
    UNIQUE(kind, period_key)
  );

  CREATE TABLE battles (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    creator_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    opponent_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    level TEXT NOT NULL,
    lang TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting',
    creator_roast_id TEXT,
    opponent_roast_id TEXT,
    creator_description TEXT,
    verdict TEXT,
    winner TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL
  );

  CREATE TABLE roasts (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    level TEXT NOT NULL,
    lang TEXT NOT NULL,
    title TEXT NOT NULL,
    lines TEXT NOT NULL,
    closing TEXT NOT NULL,
    burn_score INTEGER NOT NULL,
    tags TEXT NOT NULL DEFAULT '[]',
    emoji TEXT NOT NULL DEFAULT '🔥',
    angle TEXT,
    is_premium INTEGER NOT NULL DEFAULT 0,
    cost_type TEXT NOT NULL,
    challenge_id INTEGER REFERENCES challenges(id) ON DELETE SET NULL,
    battle_id TEXT REFERENCES battles(id) ON DELETE SET NULL,
    video_unlocked INTEGER NOT NULL DEFAULT 0,
    tts_count INTEGER NOT NULL DEFAULT 0,
    published INTEGER NOT NULL DEFAULT 0,
    published_at TEXT,
    votes INTEGER NOT NULL DEFAULT 0,
    reports INTEGER NOT NULL DEFAULT 0,
    hidden INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_roasts_user ON roasts(user_id, created_at);
  CREATE INDEX idx_roasts_public ON roasts(published, hidden, votes);
  CREATE INDEX idx_roasts_challenge ON roasts(challenge_id, published, votes);

  CREATE TABLE votes (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    roast_id TEXT NOT NULL REFERENCES roasts(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, roast_id)
  );

  CREATE TABLE reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    roast_id TEXT NOT NULL REFERENCES roasts(id) ON DELETE CASCADE,
    reporter_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(roast_id, reporter_id)
  );

  -- KI-Kosten: user_id wird bei Kontolöschung anonymisiert (NULL), damit Statistiken erhalten bleiben.
  CREATE TABLE ai_usage (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    kind TEXT NOT NULL,
    model TEXT,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    chars INTEGER NOT NULL DEFAULT 0,
    cost_usd REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_ai_usage_created ON ai_usage(created_at);

  -- Zahlungen: bleiben aus handels-/steuerrechtlichen Aufbewahrungspflichten anonymisiert erhalten.
  CREATE TABLE payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    stripe_ref TEXT NOT NULL UNIQUE,
    product TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    currency TEXT NOT NULL,
    status TEXT NOT NULL,
    withdrawal_waiver INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE credit_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    delta_premium INTEGER NOT NULL DEFAULT 0,
    delta_video INTEGER NOT NULL DEFAULT 0,
    reason TEXT NOT NULL,
    ref TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_ledger_user ON credit_ledger(user_id, created_at);

  CREATE TABLE referrals (
    referee_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    referrer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rewarded INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_referrals_referrer ON referrals(referrer_id);

  CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_id TEXT,
    action TEXT NOT NULL,
    target TEXT,
    meta TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE stripe_events (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  `,
];

db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)');
const row = db.prepare('SELECT version FROM schema_version').get();
let version = row ? row.version : 0;
if (!row) db.prepare('INSERT INTO schema_version (version) VALUES (0)').run();
for (let i = version; i < MIGRATIONS.length; i++) {
  db.exec('BEGIN');
  try {
    db.exec(MIGRATIONS[i]);
    db.prepare('UPDATE schema_version SET version = ?').run(i + 1);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

/** Führt fn in einer Transaktion aus (synchron). */
function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

const one = (sql, ...p) => db.prepare(sql).get(...p);
const all = (sql, ...p) => db.prepare(sql).all(...p);
const run = (sql, ...p) => db.prepare(sql).run(...p);

module.exports = { db, tx, one, all, run };
