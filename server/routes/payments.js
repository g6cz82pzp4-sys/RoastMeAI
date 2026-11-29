'use strict';
// Sichere Zahlungsabwicklung über Stripe Checkout (PCI-DSS-konform, Kartendaten berühren nie unseren Server).
// Gutschriften erfolgen ausschließlich über signierte Webhooks – nie über den Client.
const express = require('express');
const Stripe = require('stripe');
const config = require('../config');
const { one, run, tx } = require('../db');
const { sqlTime, HttpError } = require('../util');
const { requireUser } = require('../auth');
const credits = require('../services/credits');

const stripe = config.features.payments ? new Stripe(config.stripe.secretKey) : null;
const router = express.Router();

function requireStripe() {
  if (!stripe) throw new HttpError(503, 'payments_not_configured');
}

router.get('/products', (req, res) => {
  const lang = req.query.lang === 'en' ? 'en' : 'de';
  res.json({
    enabled: config.features.payments,
    currency: config.stripe.currency,
    products: Object.entries(config.products).map(([key, p]) => ({
      key, amount: p.amount, mode: p.mode, name: p.name[lang], premium: p.premium, video: p.video,
    })),
  });
});

async function ensureCustomer(user) {
  if (user.stripe_customer_id) return user.stripe_customer_id;
  const customer = await stripe.customers.create({
    email: user.email || undefined,
    name: user.display_name,
    metadata: { userId: user.id },
  });
  run('UPDATE users SET stripe_customer_id = ? WHERE id = ?', customer.id, user.id);
  return customer.id;
}

router.post('/checkout', requireUser, async (req, res) => {
  requireStripe();
  const key = String(req.body?.product || '');
  const product = config.products[key];
  if (!product) throw new HttpError(400, 'invalid_product');
  // Widerrufsrecht bei digitalen Inhalten (§ 356 Abs. 5 BGB): ausdrückliche Zustimmung zur sofortigen Ausführung.
  if (req.body?.waiveWithdrawal !== true) throw new HttpError(400, 'withdrawal_waiver_required');
  if (product.mode === 'subscription' && req.user.vip_until && req.user.vip_until > sqlTime() && req.user.stripe_subscription_id) {
    throw new HttpError(409, 'already_vip');
  }
  const lang = req.user.lang === 'en' ? 'en' : 'de';
  const customer = await ensureCustomer(req.user);
  const metadata = { userId: req.user.id, product: key, waiver: '1' };
  const session = await stripe.checkout.sessions.create({
    mode: product.mode,
    customer,
    client_reference_id: req.user.id,
    locale: lang,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: config.stripe.currency,
        unit_amount: product.amount,
        product_data: { name: `ROAST ME AI – ${product.name[lang]}` },
        ...(product.mode === 'subscription' ? { recurring: { interval: 'month' } } : {}),
      },
    }],
    metadata,
    ...(product.mode === 'subscription' ? { subscription_data: { metadata } } : { payment_intent_data: { metadata } }),
    success_url: `${config.baseUrl}/#/shop?status=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${config.baseUrl}/#/shop?status=cancel`,
  });
  res.json({ url: session.url });
});

router.post('/portal', requireUser, async (req, res) => {
  requireStripe();
  if (!req.user.stripe_customer_id) throw new HttpError(400, 'no_customer');
  const session = await stripe.billingPortal.sessions.create({ customer: req.user.stripe_customer_id, return_url: `${config.baseUrl}/#/profile` });
  res.json({ url: session.url });
});

// ---------- Webhook ----------

function periodEnd(sub) {
  const ts = sub.current_period_end || sub.items?.data?.[0]?.current_period_end;
  return ts ? sqlTime(new Date(ts * 1000)) : null;
}

function recordPayment(userId, ref, product, amount, currency, status, waiver) {
  const r = run(`INSERT OR IGNORE INTO payments (user_id, stripe_ref, product, amount_cents, currency, status, withdrawal_waiver)
                 VALUES (?,?,?,?,?,?,?)`, userId, ref, product, amount, currency, status, waiver ? 1 : 0);
  return r.changes === 1;
}

async function fulfillCheckout(session) {
  const userId = session.metadata?.userId || session.client_reference_id;
  const key = session.metadata?.product;
  const product = config.products[key];
  const user = userId && one('SELECT * FROM users WHERE id = ?', userId);
  if (!product || !user) return;

  if (session.mode === 'payment') {
    if (session.payment_status !== 'paid') return; // asynchrone Zahlarten: async_payment_succeeded abwarten
    const isNew = recordPayment(user.id, session.id, key, session.amount_total, session.currency, 'paid', session.metadata?.waiver === '1');
    if (isNew) credits.grant(user.id, { premium: product.premium, video: product.video }, 'purchase', session.id);
  } else if (session.mode === 'subscription' && session.subscription) {
    const sub = await stripe.subscriptions.retrieve(session.subscription);
    run('UPDATE users SET stripe_subscription_id = ?, vip_until = ? WHERE id = ?', sub.id, periodEnd(sub), user.id);
  }
}

async function handleInvoicePaid(invoice) {
  const subId = invoice.subscription || invoice.parent?.subscription_details?.subscription;
  if (!subId) return;
  const user = one('SELECT * FROM users WHERE stripe_customer_id = ?', invoice.customer);
  if (!user) return;
  const sub = await stripe.subscriptions.retrieve(subId);
  tx(() => {
    run('UPDATE users SET stripe_subscription_id = ?, vip_until = ? WHERE id = ?', sub.id, periodEnd(sub), user.id);
    recordPayment(user.id, invoice.id, 'vip_monthly', invoice.amount_paid, invoice.currency, 'paid', true);
  });
}

function handleSubscriptionChange(sub) {
  const user = one('SELECT * FROM users WHERE stripe_customer_id = ?', sub.customer);
  if (!user) return;
  if (sub.status === 'canceled' || sub.status === 'incomplete_expired' || sub.status === 'unpaid') {
    run('UPDATE users SET vip_until = ?, stripe_subscription_id = NULL WHERE id = ?', sqlTime(), user.id);
  } else if (['active', 'trialing'].includes(sub.status)) {
    run('UPDATE users SET vip_until = ?, stripe_subscription_id = ? WHERE id = ?', periodEnd(sub), sub.id, user.id);
  }
}

function handleRefund(charge) {
  const piId = charge.payment_intent;
  if (!piId) return;
  // Rückerstattung: Zahlung markieren, nicht verbrauchtes Guthaben zurücknehmen.
  const meta = charge.metadata || {};
  const product = config.products[meta.product];
  if (!meta.userId || !product) return;
  run(`UPDATE payments SET status = 'refunded' WHERE user_id = ? AND product = ? AND status = 'paid' AND id = (
         SELECT id FROM payments WHERE user_id = ? AND product = ? AND status = 'paid' ORDER BY created_at DESC LIMIT 1)`,
    meta.userId, meta.product, meta.userId, meta.product);
  run(`UPDATE users SET premium_credits = MAX(0, premium_credits - ?), video_credits = MAX(0, video_credits - ?) WHERE id = ?`,
    product.premium, product.video, meta.userId);
  run('INSERT INTO credit_ledger (user_id, delta_premium, delta_video, reason, ref) VALUES (?,?,?,?,?)',
    meta.userId, -product.premium, -product.video, 'refund', charge.id);
}

async function webhook(req, res) {
  if (!stripe || !config.stripe.webhookSecret) return res.status(503).end();
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.get('stripe-signature'), config.stripe.webhookSecret);
  } catch (e) {
    console.warn('[stripe] invalid signature', e.message);
    return res.status(400).send('invalid signature');
  }
  if (one('SELECT 1 FROM stripe_events WHERE id = ?', event.id)) return res.json({ received: true, duplicate: true });
  try {
    const obj = event.data.object;
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await fulfillCheckout(obj);
        break;
      case 'invoice.paid':
        await handleInvoicePaid(obj);
        break;
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        handleSubscriptionChange(obj);
        break;
      case 'charge.refunded':
        handleRefund(obj);
        break;
      default:
        break;
    }
    run('INSERT OR IGNORE INTO stripe_events (id, type) VALUES (?,?)', event.id, event.type);
  } catch (e) {
    console.error('[stripe] webhook handling failed', e);
    return res.status(500).end(); // Stripe wiederholt den Webhook automatisch
  }
  res.json({ received: true });
}

async function cancelSubscriptionFor(user) {
  if (stripe && user.stripe_subscription_id) {
    try {
      await stripe.subscriptions.cancel(user.stripe_subscription_id);
    } catch (e) {
      console.error('[stripe] cancel failed', e.message);
    }
  }
}

module.exports = { router, webhook, cancelSubscriptionFor };
