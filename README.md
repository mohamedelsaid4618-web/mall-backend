# Phase 5 — Accounts & Character Persistence

A small Express + Prisma API covering the roadmap's Phase 5: user accounts
and saving/loading avatar characters. Verified end to end (register → login
→ save character → fetch character) before being handed over.

## Setup

```bash
npm install
cp .env.example .env      # then edit JWT_SECRET to a real random string
npx prisma migrate dev --name init
npm run seed               # populates the 5 mall stores + sample catalog
npm run dev
```

The API listens on `http://localhost:4000` by default.

## Data model

- **User** — email, hashed password (bcrypt), role (`shopper` | `store_owner` | `admin`)
- **Character** — belongs to a user; `name` + `appearance` (the avatar
  creator's full state object — height, build, skin, face, hair, top,
  bottom, shoes — saved as JSON, matching the Phase 1–3 prototypes exactly)
- **Store** — name, category, accent color, position along the mall walkway
  (matches the Phase 4 mall prototype's 5 placeholder storefronts exactly)
- **Item** — belongs to a store; category/style/color match the avatar's
  own clothing options one-to-one, so a future "try this on" action can set
  the avatar's state directly from an item record

Dev/demo uses SQLite (zero setup). For production, per the project spec,
swap `prisma/schema.prisma`'s datasource to `postgresql` and point
`DATABASE_URL` at the real database — no route code changes needed.

## Endpoints

| Method | Path                | Auth | Body                          | Notes                        |
|--------|---------------------|------|--------------------------------|-------------------------------|
| POST   | /auth/register      | no   | `{ email, password, role? }`  | role defaults to `shopper`   |
| POST   | /auth/login         | no   | `{ email, password }`         |                                |
| GET    | /characters         | yes  | —                              | current user's characters    |
| GET    | /characters/:id     | yes  | —                              | 404 if not owned by caller   |
| POST   | /characters         | yes  | `{ name, appearance }`        | appearance = avatar state    |
| PUT    | /characters/:id     | yes  | `{ name?, appearance? }`      | partial update                |
| GET    | /stores             | no   | —                              | ordered left-to-right by position |
| GET    | /stores/:id         | no   | —                              | 404 if not found              |
| GET    | /stores/:id/items   | no   | —                              | that store's product catalog  |
| GET    | /stores/mine        | yes  | —                              | current user's own stores     |
| POST   | /stores             | yes  | `{ name, category, accentColor }` | role must be `store_owner`/`admin`; auto-assigns walkway position |
| PUT    | /stores/:id         | yes  | `{ name?, category?, accentColor? }` | 403 if not the owner       |
| POST   | /stores/:id/items   | yes  | `{ name, category, style, color, price }` | 403 if not the owner |
| PUT    | /stores/:id/items/:itemId | yes | `{ name?, category?, style?, color?, price? }` | 403 if not the owner |
| DELETE | /stores/:id/items/:itemId | yes | —                        | 403 if not the owner, else 204 |
| POST   | /billing/rent-checkout | yes | `{ storeId }`             | store owner only; creates a Stripe subscription Checkout session |
| POST   | /billing/purchase-checkout | yes | `{ itemId }`          | creates a pending Order + a Stripe payment Checkout session |
| GET    | /billing/orders/mine | yes | —                          | current user's order history |
| POST   | /webhooks/stripe    | no (Stripe-signed) | Stripe event    | activates a store on rent payment, marks an order paid |

Auth routes return `{ token, user }`. Send the token on every character
request as `Authorization: Bearer <token>`. Store/item browsing needs no
token — window shopping is public. Creating or managing a store needs a
`store_owner` (or `admin`) account and ownership of that store. New
stores start as `"pending_payment"` and are hidden from public browsing
until their rent Checkout session completes.

## Store owner portal

`store-owner-portal.html` (standalone, same pattern as the avatar app) lets
a store_owner account register/log in, create a storefront, pay its rent
via Stripe Checkout, and manage its product catalog. Full admin approval of
new storefronts (a separate `"pending"` review state) is deferred — a store
goes straight from `"pending_payment"` to `"active"` once rent is paid.

## Deploying to Render

This backend also serves the frontend (`public/avatar.html`, `public/mall.html`,
`public/store-portal.html`) as static files, so one Render web service hosts
everything — no separate frontend deployment needed.

1. **Push this folder to a GitHub repo** (see step-by-step guidance if this
   is your first time with Git).
2. In Render: **New → PostgreSQL** — create a free database, then copy its
   "Internal Database URL."
3. In Render: **New → Web Service** — connect your GitHub repo. Set:
   - Build command: `npm run build`
   - Start command: `npm start`
4. Add environment variables in the Render dashboard (same names as
   `.env.example`): `DATABASE_URL` (the Postgres URL from step 2),
   `JWT_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_RENT_PRICE_ID`, `BASE_URL`
   (Render gives you this URL once the service exists — something like
   `https://mall-backend-xxxx.onrender.com`). Leave `STRIPE_WEBHOOK_SECRET`
   for the next step.
5. Deploy. `npm run build` runs `prisma generate && prisma migrate deploy`
   automatically, applying your schema to the new Postgres database.
6. From your own machine, temporarily point `DATABASE_URL` in a local
   `.env` at that same Render Postgres URL (use its "External Database
   URL" for this, not the internal one) and run `npm run seed` — this
   populates the 5 sample stores directly into the live database.
7. In the Stripe Dashboard (not the CLI this time): **Developers → Webhooks
   → Add endpoint**, URL = `https://your-render-url/webhooks/stripe`,
   event = `checkout.session.completed`. Copy the signing secret it gives
   you into Render's `STRIPE_WEBHOOK_SECRET` environment variable and
   redeploy. From this point on, `stripe listen` is no longer needed for
   this environment — Stripe talks to your live server directly.

## Payments (Stripe) — local development

1. `cp .env.example .env`, then fill in `STRIPE_SECRET_KEY` from your
   Stripe test-mode dashboard (Developers → API keys).
2. `npm run stripe:setup` — creates a "Storefront Rental" product and a
   $29/month recurring price, prints a price ID to paste into `.env` as
   `STRIPE_RENT_PRICE_ID`.
3. Install the [Stripe CLI](https://docs.stripe.com/stripe-cli) and run
   `stripe login`, then `stripe listen --forward-to localhost:4000/webhooks/stripe`
   — this forwards Stripe's webhook events to your local server and prints
   a signing secret (`whsec_...`) to paste into `.env` as
   `STRIPE_WEBHOOK_SECRET`. Keep this command running in its own window
   while testing — without it, payments succeed on Stripe's side but your
   local database never finds out.
4. Store rent is currently a flat $29/month subscription. Percentage-of-sales
   (via Stripe Connect) is a planned addition once this flat-fee flow is
   proven — see the project spec's open decisions.

**Verification note**: this backend's logic (session creation, webhook
handling, store activation, order status transitions) was tested end to
end using a fake Stripe client, since `api.stripe.com` is outside this
sandbox's network allowlist and real Stripe test-mode keys weren't
available during development. The actual Stripe API calls themselves —
and the Stripe CLI webhook forwarding — get their first real test on your
machine, with your real test keys.

## Wiring up the avatar prototype

The `appearance` object is exactly the `state` object already used in
`avatar-prototype-phase3.html` — the same shape can be POSTed as-is once
the creator has a "Save" button and a logged-in user.
