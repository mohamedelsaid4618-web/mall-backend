// Run once (npm run stripe:setup) after setting STRIPE_SECRET_KEY in .env.
// Creates a "Storefront Rental" product and a $29/month recurring price,
// then prints the price ID to paste into .env as STRIPE_RENT_PRICE_ID.
require('dotenv').config();
const stripe = require('../src/stripe');

async function main() {
  if (!process.env.STRIPE_SECRET_KEY) {
    console.error('Set STRIPE_SECRET_KEY in .env first.');
    process.exit(1);
  }

  const product = await stripe.products.create({
    name: 'Storefront Rental',
    description: 'Monthly rental for a storefront in the mall'
  });

  const price = await stripe.prices.create({
    product: product.id,
    currency: 'usd',
    unit_amount: 2900, // $29.00/month
    recurring: { interval: 'month' }
  });

  console.log('Created product:', product.id);
  console.log('Created price:', price.id);
  console.log('');
  console.log('Add this to your .env file:');
  console.log('STRIPE_RENT_PRICE_ID="' + price.id + '"');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
