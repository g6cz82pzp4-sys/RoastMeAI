'use strict';
const crypto = require('node:crypto');
const config = require('./config');

const id = (bytes = 12) => crypto.randomBytes(bytes).toString('base64url');
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const code = (len = 8) => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
};

/** Datum (YYYY-MM-DD) in der App-Zeitzone. */
function localDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** ISO-Kalenderwoche, z. B. "2026-W48". */
function isoWeek(d = new Date()) {
  const [y, m, day] = localDate(d).split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, day));
  const dayNum = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t - yearStart) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** UTC-Zeitstempel ("YYYY-MM-DD HH:MM:SS") des Beginns des heutigen Tages in der App-Zeitzone. */
function startOfLocalDayUtc(d = new Date()) {
  const date = localDate(d);
  // Offset der Zeitzone bestimmen
  const probe = new Date(`${date}T00:00:00Z`);
  const tzName = new Intl.DateTimeFormat('en-US', { timeZone: config.timezone, timeZoneName: 'longOffset' })
    .formatToParts(probe).find((p) => p.type === 'timeZoneName').value; // "GMT+01:00"
  const m = tzName.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  let offsetMin = 0;
  if (m) offsetMin = (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0));
  return sqlTime(new Date(probe.getTime() - offsetMin * 60000));
}

const sqlTime = (d = new Date()) => d.toISOString().replace('T', ' ').slice(0, 19);

function ageFromBirthdate(birthdate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdate || '');
  if (!m) return -1;
  const now = new Date();
  let age = now.getUTCFullYear() - Number(m[1]);
  const md = (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
  if (md < Number(m[2]) * 100 + Number(m[3])) age--;
  return age;
}

class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const clean = (s, max = 200) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

module.exports = { id, sha256, code, localDate, isoWeek, startOfLocalDayUtc, sqlTime, ageFromBirthdate, HttpError, clean };
