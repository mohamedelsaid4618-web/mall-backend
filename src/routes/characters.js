const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

function serialize(character) {
  return {
    id: character.id,
    name: character.name,
    appearance: JSON.parse(character.appearance),
    createdAt: character.createdAt,
    updatedAt: character.updatedAt
  };
}

// List the current user's characters
router.get('/', async (req, res) => {
  const characters = await prisma.character.findMany({
    where: { userId: req.userId },
    orderBy: { updatedAt: 'desc' }
  });
  res.json(characters.map(serialize));
});

// Fetch one of the current user's characters
router.get('/:id', async (req, res) => {
  const character = await prisma.character.findFirst({
    where: { id: req.params.id, userId: req.userId }
  });
  if (!character) return res.status(404).json({ error: 'Character not found' });
  res.json(serialize(character));
});

// Save a new character (appearance = the avatar creator's state object)
router.post('/', async (req, res) => {
  const { name, appearance } = req.body || {};
  if (!name || !appearance) {
    return res.status(400).json({ error: 'name and appearance are required' });
  }
  const character = await prisma.character.create({
    data: {
      userId: req.userId,
      name,
      appearance: JSON.stringify(appearance)
    }
  });
  res.status(201).json(serialize(character));
});

// Update an existing character
router.put('/:id', async (req, res) => {
  const existing = await prisma.character.findFirst({
    where: { id: req.params.id, userId: req.userId }
  });
  if (!existing) return res.status(404).json({ error: 'Character not found' });

  const { name, appearance } = req.body || {};
  const character = await prisma.character.update({
    where: { id: existing.id },
    data: {
      name: name ?? existing.name,
      appearance: appearance ? JSON.stringify(appearance) : existing.appearance
    }
  });
  res.json(serialize(character));
});

module.exports = router;
