// Populates the 5 placeholder stores from the Phase 4 mall prototype, each
// with a small catalog. Item category/style/color values match the avatar
// creator's own clothing options exactly, so a future "try this on" button
// can set the avatar's state directly from an item record.
const prisma = require('../src/db');

const STORES = [
  {
    name: 'Thread & Co.',
    category: 'clothing',
    accentColor: '#E2725B',
    positionX: -8,
    items: [
      { name: 'Classic Tee', category: 'top', style: 'tshirt', color: '#F1EDE4', priceCents: 1800 },
      { name: 'Weekend Jacket', category: 'top', style: 'jacket', color: '#2C3E67', priceCents: 6500 },
      { name: 'Everyday Chino', category: 'bottom', style: 'pants', color: '#8A7B5C', priceCents: 4200 }
    ]
  },
  {
    name: 'Sole Story',
    category: 'shoes',
    accentColor: '#3FA796',
    positionX: -4,
    items: [
      { name: 'Court Sneaker', category: 'shoes', style: 'sneakers', color: '#F1EDE4', priceCents: 7900 },
      { name: 'Trail Boot', category: 'shoes', style: 'boots', color: '#6B4226', priceCents: 9500 },
      { name: 'Summer Sandal', category: 'shoes', style: 'sandals', color: '#8A8F98', priceCents: 3400 }
    ]
  },
  {
    name: 'Vantage',
    category: 'clothing',
    accentColor: '#2C3E67',
    positionX: 0,
    items: [
      { name: 'Structured Blazer', category: 'top', style: 'jacket', color: '#1C1C1E', priceCents: 12000 },
      { name: 'Tailored Trouser', category: 'bottom', style: 'pants', color: '#2B2E36', priceCents: 5800 },
      { name: 'Silk Tank', category: 'top', style: 'tanktop', color: '#F1EDE4', priceCents: 3600 }
    ]
  },
  {
    name: 'Glow Bar',
    category: 'accessories',
    accentColor: '#D9A441',
    positionX: 4,
    items: [
      { name: 'Sunset Top', category: 'top', style: 'tanktop', color: '#E1A730', priceCents: 2600 },
      { name: 'Beach Short', category: 'bottom', style: 'shorts', color: '#D9A441', priceCents: 2400 },
      { name: 'Slide Sandal', category: 'shoes', style: 'sandals', color: '#F1EDE4', priceCents: 2200 }
    ]
  },
  {
    name: 'Denim House',
    category: 'clothing',
    accentColor: '#6B4E71',
    positionX: 8,
    items: [
      { name: 'Signature Denim', category: 'bottom', style: 'pants', color: '#3B4A6B', priceCents: 6900 },
      { name: 'Denim Skirt', category: 'bottom', style: 'skirt', color: '#3B4A6B', priceCents: 4800 },
      { name: 'Long Sleeve Tee', category: 'top', style: 'longsleeve', color: '#4F5A3A', priceCents: 3200 }
    ]
  }
];

async function main() {
  for (const storeData of STORES) {
    const { items, ...storeFields } = storeData;
    const existing = await prisma.store.findFirst({ where: { name: storeFields.name } });
    if (existing) {
      await prisma.store.update({
        where: { id: existing.id },
        data: { positionX: storeFields.positionX, category: storeFields.category, accentColor: storeFields.accentColor }
      });
      console.log('Updated "' + storeFields.name + '" (already seeded — refreshed position/style).');
      continue;
    }
    const store = await prisma.store.create({ data: storeFields });
    for (const item of items) {
      await prisma.item.create({ data: { ...item, storeId: store.id } });
    }
    console.log('Seeded "' + store.name + '" with ' + items.length + ' items.');
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
