const express = require('express');
const prisma = require('../db');
const stripe = require('../stripe');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const BASE_URL = process.env.BASE_URL || 'http://localhost:4000';

// ---- store owner: pay monthly rent to activate a storefront ----

router.post('/rent-checkout', requireAuth, async (req, res) => {
  const { storeId } = req.body || {};
  if (!storeId) return res.status(400).json({ error: 'storeId is required' });

  const store = await prisma.store.findUnique({ where: { id: storeId } });
  if (!store) return res.status(404).json({ error: 'Store not found' });
  if (store.ownerId !== req.userId) {
    return res.status(403).json({ error: 'You do not own this store' });
  }

  if (!process.env.STRIPE_RENT_PRICE_ID) {
    return res.status(500).json({ error: 'STRIPE_RENT_PRICE_ID is not configured — run npm run stripe:setup first' });
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: process.env.STRIPE_RENT_PRICE_ID, quantity: 1 }],
      success_url: BASE_URL + '/billing/rent-success?store=' + store.id,
      cancel_url: BASE_URL + '/billing/rent-cancel',
      metadata: { kind: 'rent', storeId: store.id }
    });
    res.json({ url: session.url });
  } catch (err) {
    res.status(502).json({ error: 'Stripe error: ' + err.message });
  }
});

// ---- shopper: buy a specific item ----

router.post('/purchase-checkout', requireAuth, async (req, res) => {
  const { itemId } = req.body || {};
  if (!itemId) return res.status(400).json({ error: 'itemId is required' });

  const item = await prisma.item.findUnique({ where: { id: itemId } });
  if (!item) return res.status(404).json({ error: 'Item not found' });

  const order = await prisma.order.create({
    data: {
      userId: req.userId,
      itemId: item.id,
      storeId: item.storeId,
      priceCents: item.priceCents,
      status: 'pending'
    }
  });

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: item.name },
          unit_amount: item.priceCents
        },
        quantity: 1
      }],
      success_url: BASE_URL + '/billing/purchase-success?order=' + order.id,
      cancel_url: BASE_URL + '/billing/purchase-cancel',
      metadata: { kind: 'purchase', orderId: order.id }
    });
    await prisma.order.update({ where: { id: order.id }, data: { stripeSessionId: session.id } });
    res.json({ url: session.url });
  } catch (err) {
    res.status(502).json({ error: 'Stripe error: ' + err.message });
  }
});

// ---- shopper: order history ----

router.get('/orders/mine', requireAuth, async (req, res) => {
  const orders = await prisma.order.findMany({ where: { userId: req.userId } });
  res.json(orders);
});

// ---- simple landing pages so Checkout has somewhere to redirect to ----

function landingPage(title, message) {
  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>' + title +
    '</title><style>body{font-family:sans-serif;background:#12141a;color:#f1ede4;' +
    'display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}' +
    '.box{text-align:center;max-width:360px;padding:24px;}</style></head><body>' +
    '<div class="box"><h1>' + title + '</h1><p>' + message + '</p></div></body></html>';
}

router.get('/rent-success', (req, res) => {
  res.send(landingPage('Rent payment received', 'Your storefront will show as active shortly (once the webhook is processed). You can close this tab.'));
});
router.get('/rent-cancel', (req, res) => {
  res.send(landingPage('Payment canceled', 'No charge was made. You can close this tab and try again from the portal.'));
});
router.get('/purchase-success', (req, res) => {
  res.send(landingPage('Purchase complete', 'Your order will show as paid shortly (once the webhook is processed). You can close this tab.'));
});
router.get('/purchase-cancel', (req, res) => {
  res.send(landingPage('Purchase canceled', 'No charge was made. You can close this tab.'));
});

module.exports = router;
