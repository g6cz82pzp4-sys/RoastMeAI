'use strict';
const nodemailer = require('nodemailer');
const config = require('../config');

const transport = config.features.email
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    })
  : null;

const T = {
  verify: {
    de: { subject: 'Bestätige deine E-Mail – ROAST ME AI', text: (l) => `Hey! Bestätige deine E-Mail-Adresse, damit wir dich ordentlich rösten können:\n\n${l}\n\nDer Link ist 48 Stunden gültig.` },
    en: { subject: 'Confirm your email – ROAST ME AI', text: (l) => `Hey! Confirm your email address so we can roast you properly:\n\n${l}\n\nThe link is valid for 48 hours.` },
  },
  reset: {
    de: { subject: 'Passwort zurücksetzen – ROAST ME AI', text: (l) => `Du hast ein neues Passwort angefordert:\n\n${l}\n\nDer Link ist 1 Stunde gültig. Wenn du das nicht warst, ignoriere diese E-Mail.` },
    en: { subject: 'Reset your password – ROAST ME AI', text: (l) => `You requested a new password:\n\n${l}\n\nThe link is valid for 1 hour. If this wasn't you, ignore this email.` },
  },
};

async function send(kind, to, lang, link) {
  const t = T[kind][lang === 'en' ? 'en' : 'de'];
  if (!transport) {
    // Entwicklungsmodus: Link in der Konsole ausgeben, damit der Ablauf testbar bleibt.
    console.log(`[mail:dev] ${kind} → ${to}: ${link}`);
    return;
  }
  await transport.sendMail({ from: config.smtp.from, to, subject: t.subject, text: t.text(link) });
}

module.exports = { send };
