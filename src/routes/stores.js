const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function serializeStore(store) {
  return {
    id: store.id,
    name: store.name,
    category: store.category,
    accentColor: store.accentColor,
    positionX: store.positionX,
    status: store.status,
    ownerId: store.ownerId
  };
}

function serializeItem(item) {
  return {
    id: item.id,
    storeId: item.storeId,
    name: item.name,
    category: item.category,
    style: item.style,
    color: item.color,
    price: (item.priceCents / 100).toFixed(2)
  };
}

async function nextPositionX() {
  const last = await prisma.store.findFirst({ orderBy: { positionX: 'desc' } });
  return last ? last.positionX + 4 : 0;
}

async function requireOwnedStore(req, res) {
  const store = await prisma.store.findUnique({ where: { id: req.params.id } });
  if (!store) {
    res.status(404).json({ error: 'Store not found' });
    return null;
  }
  if (store.ownerId !== req.userId) {
    res.status(403).json({ error: 'You do not own this store' });
    return null;
  }
  return store;
}

// ---- public browsing (no auth) ----

router.get('/', async (req, res) => {
  const stores = await prisma.store.findMany({ where: { status: 'active' }, orderBy: { positionX: 'asc' } });
  res.json(stores.map(serializeStore));
});

// ---- store-owner management (auth required) — declared before "/:id" ----

router.get('/mine', requireAuth, async (req, res) => {
  const stores = await prisma.store.findMany({ where: { ownerId: req.userId } });
  res.json(stores.map(serializeStore));
});

router.post('/', requireAuth, async (req, res) => {
  if (req.userRole !== 'store_owner' && req.userRole !== 'admin') {
    return res.status(403).json({ error: 'Only store_owner accounts can create a store' });
  }
  const { name, category, accentColor } = req.body || {};
  if (!name || !category || !accentColor) {
    return res.status(400).json({ error: 'name, category and accentColor are required' });
  }
  const positionX = await nextPositionX();
  const store = await prisma.store.create({
    data: { name, category, accentColor, positionX, ownerId: req.userId, status: 'pending_payment' }
  });
  res.status(201).json(serializeStore(store));
});

router.put('/:id', requireAuth, async (req, res) => {
  const store = await requireOwnedStore(req, res);
  if (!store) return;
  const { name, category, accentColor } = req.body || {};
  const updated = await prisma.store.update({
    where: { id: store.id },
    data: {
      name: name ?? store.name,
      category: category ?? store.category,
      accentColor: accentColor ?? store.accentColor
    }
  });
  res.json(serializeStore(updated));
});

router.post('/:id/items', requireAuth, async (req, res) => {
  const store = await requireOwnedStore(req, res);
  if (!store) return;
  const { name, category, style, color, price } = req.body || {};
  if (!name || !category || !style || !color || price === undefined) {
    return res.status(400).json({ error: 'name, category, style, color and price are required' });
  }
  const item = await prisma.item.create({
    data: {
      storeId: store.id,
      name,
      category,
      style,
      color,
      priceCents: Math.round(Number(price) * 100)
    }
  });
  res.status(201).json(serializeItem(item));
});

router.put('/:id/items/:itemId', requireAuth, async (req, res) => {
  const store = await requireOwnedStore(req, res);
  if (!store) return;
  const existing = await prisma.item.findFirst({ where: { id: req.params.itemId, storeId: store.id } });
  if (!existing) return res.status(404).json({ error: 'Item not found' });
  const { name, category, style, color, price } = req.body || {};
  const updated = await prisma.item.update({
    where: { id: existing.id },
    data: {
      name: name ?? existing.name,
      category: category ?? existing.category,
      style: style ?? existing.style,
      color: color ?? existing.color,
      priceCents: price !== undefined ? Math.round(Number(price) * 100) : existing.priceCents
    }
  });
  res.json(serializeItem(updated));
});

router.delete('/:id/items/:itemId', requireAuth, async (req, res) => {
  const store = await requireOwnedStore(req, res);
  if (!store) return;
  const existing = await prisma.item.findFirst({ where: { id: req.params.itemId, storeId: store.id } });
  if (!existing) return res.status(404).json({ error: 'Item not found' });
  await prisma.item.delete({ where: { id: existing.id } });
  res.status(204).send();
});

// ---- public browsing continued (parameterized, declared after "/mine") ----

router.get('/:id', async (req, res) => {
  const store = await prisma.store.findUnique({ where: { id: req.params.id } });
  if (!store) return res.status(404).json({ error: 'Store not found' });
  res.json(serializeStore(store));
});

router.get('/:id/items', async (req, res) => {
  const store = await prisma.store.findUnique({ where: { id: req.params.id } });
  if (!store) return res.status(404).json({ error: 'Store not found' });
  const items = await prisma.item.findMany({ where: { storeId: req.params.id } });
  res.json(items.map(serializeItem));
});

module.exports = router;
