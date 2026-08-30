require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const characterRoutes = require('./routes/characters');
const storeRoutes = require('./routes/stores');
const billingRoutes = require('./routes/billing');
const webhookRoutes = require('./routes/webhooks');

const app = express();
app.use(cors());

// Stripe webhook needs the raw body for signature verification, so it is
// mounted BEFORE the global JSON parser — order of app.use() matters here.
app.use('/webhooks', express.raw({ type: 'application/json' }), webhookRoutes);

app.use(express.json());

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/auth', authRoutes);
app.use('/characters', characterRoutes);
app.use('/stores', storeRoutes);
app.use('/billing', billingRoutes);

// Serve the frontend (avatar.html, mall.html, store-portal.html) from the
// same service as the API — this is what makes the "same-origin" API_BASE
// auto-detection in those files work once deployed, with no config needed.
app.use(express.static(path.join(__dirname, '..', 'public')));
app.get('/', (req, res) => res.redirect('/avatar.html'));

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log('API listening on port ' + port);
});
