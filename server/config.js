'use strict';
// Zentrale Konfiguration. Alle Geheimnisse kommen ausschließlich aus Umgebungsvariablen
// und verlassen niemals den Server.
const fs = require('node:fs');
const path = require('node:path');

// Minimaler .env-Loader (keine zusätzliche Abhängigkeit).
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    process.env[m[1]] = v;
  }
}

const env = (k, d = '') => (process.env[k] ?? d).trim();
const isProd = env('NODE_ENV') === 'production';

const config = {
  isProd,
  port: Number(env('PORT', '3000')),
  baseUrl: (env('BASE_URL') || env('RENDER_EXTERNAL_URL') || 'http://localhost:3000').replace(/\/$/, ''),
  dbPath: env('DB_PATH', path.join(__dirname, '..', 'data', 'roastme.db')),
  timezone: env('APP_TIMEZONE', 'Europe/Berlin'),
  minAge: Number(env('MIN_AGE', '18')),
  adminEmails: env('ADMIN_EMAILS').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),

  company: {
    name: env('COMPANY_NAME', '[Firmenname eintragen]'),
    address: env('COMPANY_ADDRESS', '[Anschrift eintragen]'),
    email: env('COMPANY_EMAIL', 'support@example.com'),
    representative: env('COMPANY_REPRESENTATIVE', '[Vertretungsberechtigte Person]'),
    vatId: env('COMPANY_VAT_ID', ''),
  },

  ai: {
    apiKey: env('ANTHROPIC_API_KEY'),
    model: env('AI_MODEL', 'claude-opus-5-5'),
    effort: env('AI_EFFORT', 'medium'),
    // USD pro 1 Mio. Tokens – für die Kostenstatistik im Adminbereich.
    prices: {
      'claude-opus-5-5': { in: 4, out: 20 },
      'claude-opus-5': { in: 5, out: 25 },
      'claude-opus-4-8': { in: 5, out: 25 },
      'claude-sonnet-5-5': { in: 2, out: 10 },
      'claude-sonnet-5': { in: 2, out: 10 },
      'claude-haiku-5-5': { in: 0.1, out: 0.5 },
    },
  },

  tts: {
    // ElevenLabs Text-to-Speech (optional). Ohne Schlüssel nutzt die App die Gerätestimme.
    apiKey: env('ELEVENLABS_API_KEY'),
    model: env('ELEVENLABS_MODEL', 'eleven_multilingual_v2'),
    usdPer1kChars: Number(env('ELEVENLABS_USD_PER_1K_CHARS', '0.18')),
    voices: {
      // Basisstimmen – die "lustigen" Varianten entstehen zusätzlich durch Audioeffekte im Client.
      announcer: env('VOICE_ANNOUNCER', 'pNInz6obpgDQGcFmaJgB'),
      diva: env('VOICE_DIVA', '21m00Tcm4TlvDq8ikWAM'),
      villain: env('VOICE_VILLAIN', 'VR6AewLTigWG4xSOukaG'),
      grandpa: env('VOICE_GRANDPA', 'TxGEqnHWrfWFTfGW9XjX'),
    },
  },

  stripe: {
    secretKey: env('STRIPE_SECRET_KEY'),
    webhookSecret: env('STRIPE_WEBHOOK_SECRET'),
    currency: 'eur',
  },

  google: { clientId: env('GOOGLE_CLIENT_ID') },

  smtp: {
    host: env('SMTP_HOST'),
    port: Number(env('SMTP_PORT', '587')),
    user: env('SMTP_USER'),
    pass: env('SMTP_PASS'),
    from: env('SMTP_FROM', 'ROAST ME AI <no-reply@example.com>'),
  },

  ads: { client: env('ADSENSE_CLIENT'), slot: env('ADSENSE_SLOT') },

  android: {
    packageName: env('ANDROID_PACKAGE_NAME'),
    sha256: env('ANDROID_SHA256_FINGERPRINTS').split(',').map((s) => s.trim()).filter(Boolean),
  },

  limits: {
    freeRoastsPerDay: Number(env('FREE_ROASTS_PER_DAY', '3')),
    vipRoastsPerDay: Number(env('VIP_FAIR_USE_PER_DAY', '50')),
    vipVideosPerMonth: Number(env('VIP_VIDEOS_PER_MONTH', '20')),
    referralBonusCredits: Number(env('REFERRAL_BONUS', '1')),
    maxReferralsRewarded: Number(env('MAX_REFERRALS_REWARDED', '50')),
    maxUploadBytes: 6 * 1024 * 1024,
  },
};

// Produkte – Preise sind serverseitig fest definiert und werden niemals vom Client übernommen.
config.products = {
  premium_1: { amount: 99, premium: 1, video: 0, mode: 'payment', name: { de: 'Premium-Roast', en: 'Premium Roast' } },
  video_1: { amount: 199, premium: 0, video: 1, mode: 'payment', name: { de: 'Animiertes Roast-Video', en: 'Animated Roast Video' } },
  premium_10: { amount: 499, premium: 10, video: 0, mode: 'payment', name: { de: '10 Premium-Roasts', en: '10 Premium Roasts' } },
  vip_monthly: { amount: 699, premium: 0, video: 0, mode: 'subscription', name: { de: 'VIP-Mitgliedschaft', en: 'VIP Membership' } },
};

config.features = {
  ai: Boolean(config.ai.apiKey),
  tts: Boolean(config.tts.apiKey),
  payments: Boolean(config.stripe.secretKey),
  google: Boolean(config.google.clientId),
  email: Boolean(config.smtp.host),
  ads: Boolean(config.ads.client && config.ads.slot),
};

module.exports = config;
