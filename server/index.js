'use strict';
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const config = require('./config');
const { one } = require('./db');
const { loadUser, csrfGuard } = require('./auth');
const { HttpError } = require('./util');
const payments = require('./routes/payments');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', Number(process.env.TRUST_PROXY || 1));

const adsHosts = config.features.ads
  ? ['https://pagead2.googlesyndication.com', 'https://*.googlesyndication.com', 'https://*.doubleclick.net', 'https://*.google.com', 'https://*.gstatic.com', 'https://*.adtrafficquality.google']
  : [];

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'", 'https://accounts.google.com/gsi/client', ...adsHosts],
      'style-src': ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style', 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'media-src': ["'self'", 'blob:', 'data:'],
      'connect-src': ["'self'", 'https://accounts.google.com', ...adsHosts],
      'frame-src': ['https://accounts.google.com', ...adsHosts],
      'worker-src': ["'self'", 'blob:'],
      'upgrade-insecure-requests': config.isProd ? [] : null,
    },
  },
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // für Google-Login-Popup
  crossOriginEmbedderPolicy: false,
}));
app.use((req, res, next) => {
  res.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=(self)');
  next();
});

// Stripe-Webhook braucht den unveränderten Body für die Signaturprüfung → vor express.json().
app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }), payments.webhook);

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(loadUser);
app.use('/api', csrfGuard);
app.use('/api', (req, res, next) => {
  res.set('cache-control', 'no-store');
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/config', (req, res) => {
  res.json({
    features: config.features,
    googleClientId: config.google.clientId || null,
    ads: config.features.ads ? { client: config.ads.client, slot: config.ads.slot } : null,
    minAge: config.minAge,
    freeRoastsPerDay: config.limits.freeRoastsPerDay,
    company: config.company,
    baseUrl: config.baseUrl,
  });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/me', require('./routes/account').router);
app.use('/api/roasts', require('./routes/roasts').router);
app.use('/api/battles', require('./routes/battles'));
app.use('/api/payments', payments.router);
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/community'));
app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));

// Digital Asset Links für die Google-Play-Veröffentlichung als Trusted Web Activity.
app.get('/.well-known/assetlinks.json', (req, res) => {
  if (!config.android.packageName) return res.json([]);
  res.json([{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: config.android.packageName, sha256_cert_fingerprints: config.android.sha256 },
  }]);
});

// Teilbare Roast-Links mit Vorschau (Open Graph) – nur für freiwillig veröffentlichte Roasts.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
app.get('/r/:id', (req, res) => {
  const r = one('SELECT * FROM roasts WHERE id = ? AND published = 1 AND hidden = 0', req.params.id);
  const ref = /^[A-Z0-9]{4,10}$/.test(String(req.query.ref || '')) ? `?ref=${req.query.ref}` : '';
  const target = `/${ref}#/roast/${encodeURIComponent(req.params.id)}`;
  const title = r ? `${r.emoji} ${r.title} – ROAST ME AI` : 'ROAST ME AI';
  const desc = r ? `${JSON.parse(r.lines)[0]} 🔥 Burn-Score ${r.burn_score}/100` : 'Dein Selfie. Deine Entscheidung. Dein Untergang.';
  res.set('cache-control', 'public, max-age=300').type('html').send(`<!doctype html><html lang="de"><head><meta charset="utf-8">
<title>${esc(title)}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${config.baseUrl}/icons/og.png"><meta property="og:type" content="website">
<meta property="og:url" content="${config.baseUrl}/r/${esc(req.params.id)}"><meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${esc(target)}"></head><body style="background:#07030b;color:#fff;font-family:sans-serif">
<a href="${esc(target)}" style="color:#ff2d55">ROAST ME AI öffnen</a></body></html>`);
});

const pub = path.join(__dirname, '..', 'public');
app.use(express.static(pub, {
  index: false,
  setHeaders(res, file) {
    if (file.endsWith('sw.js') || file.endsWith('.webmanifest')) res.set('cache-control', 'no-cache');
    else if (/\.(js|css)$/.test(file)) res.set('cache-control', 'public, max-age=3600');
    else res.set('cache-control', 'public, max-age=86400');
  },
}));
app.get('/{*splat}', (req, res) => {
  res.set('cache-control', 'no-cache').sendFile(path.join(pub, 'index.html'));
});

// Zentrale Fehlerbehandlung
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'file_too_large' : 'upload_error' });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.code, ...(err.extra || {}) });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid_json' });
  if (err?.type === 'StripeInvalidRequestError' || err?.rawType === 'invalid_request_error') {
    console.error('[stripe]', err.message);
    return res.status(502).json({ error: 'payment_provider_error' });
  }
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`🔥 ROAST ME AI läuft auf ${config.baseUrl} (Port ${config.port})`);
    const missing = Object.entries(config.features).filter(([, v]) => !v).map(([k]) => k);
    if (missing.length) console.log(`ℹ️  Nicht konfiguriert: ${missing.join(', ')} – siehe .env.example`);
  });
}

module.exports = app;
