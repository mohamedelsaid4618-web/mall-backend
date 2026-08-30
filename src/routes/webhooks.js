const express = require('express');
const prisma = require('../db');
const stripe = require('../stripe');

const router = express.Router();

// Mounted with express.raw() in server.js (before the global JSON parser) —
// Stripe's signature verification needs the exact raw request bytes.
router.post('/stripe', async (req, res) => {
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers['stripe-signature'],
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send('Webhook signature verification failed: ' + err.message);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const meta = session.metadata || {};

    if (meta.kind === 'rent' && meta.storeId) {
      await prisma.store.update({
        where: { id: meta.storeId },
        data: {
          status: 'active',
          stripeCustomerId: session.customer,
          stripeSubscriptionId: session.subscription
        }
      });
    } else if (meta.kind === 'purchase' && meta.orderId) {
      await prisma.order.update({
        where: { id: meta.orderId },
        data: { status: 'paid' }
      });
    }
  }

  res.json({ received: true });
});

module.exports = router;
