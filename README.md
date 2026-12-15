# Apex Catalog Bridge

For a recording outline and code explanation, see [Demo walkthrough](./DEMO_WALKTHROUGH.md).

A small Shopify product catalog integration for Apex Motor Works. The React app connects to Shopify through a Node.js/Express backend, then shows products across active, draft, archived, and unlisted statuses.

## What it does

- Starts Shopify's authorization-code OAuth flow and validates the callback signature and state.
- Requests only the `read_products` permission.
- Keeps Shopify credentials on the server and stores encrypted tokens in local SQLite or Supabase Postgres on Vercel.
- Refreshes expiring offline tokens and reads products through Shopify Admin GraphQL pagination.
- Presents product status, price, inventory, type, vendor, product ID, image, and last-updated date with search and status filters.

## Local setup

Requirements: Node.js 22 or newer and npm.

1. Install dependencies from the repository root:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env`, generate a fresh encryption key, and fill in the Shopify app key and secret. Keep `.env` private; it is ignored by Git. Generate a 32-byte base64 key with:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
   ```

   Put the output in `SHOPIFY_TOKEN_ENCRYPTION_KEY`. Save the same key securely for the deployment; changing it makes already stored tokens unreadable.

   ```dotenv
   SHOPIFY_API_KEY=your-app-client-id
   SHOPIFY_API_SECRET=your-app-client-secret
   SHOPIFY_TOKEN_ENCRYPTION_KEY=your-generated-base64-key
   SHOPIFY_SHOP_DOMAIN=apex-motor-works-guzeopeh.myshopify.com
   SHOPIFY_APP_URL=https://your-public-https-origin
   SHOPIFY_API_VERSION=2026-10
   SHOPIFY_SCOPES=read_products
   COOKIE_SECURE=true
   SUPABASE_URL=
   SUPABASE_SECRET_KEY=
   PORT=3001
   ```

   For local HTTP-only development, use `SHOPIFY_APP_URL=http://localhost:5173` and `COOKIE_SECURE=false`. Shopify OAuth needs a reachable HTTPS callback, so local OAuth requires a secure tunnel; alternatively use a Vercel preview URL.

3. In the Shopify Dev Dashboard app version, set **App URL** to the same origin as `SHOPIFY_APP_URL`, set the allowed redirect URL to `<origin>/api/shopify/callback`, and request `read_products`. Keep **Embed app in Shopify admin** unchecked. Enable **Use legacy install flow** because this standalone frontend uses Shopify's authorization-code OAuth callback. The URL must match exactly. Save/publish the app version before connecting the development store.

4. Start both local services:

   ```sh
   npm run dev
   ```

   Open `http://localhost:5173`. The Vite development server forwards `/api` requests to Express on port 3001. Local SQLite is created under `server/data/`.

5. Create a production bundle with `npm run build`.

## Vercel preview deployment

The repository is configured as a Vite static frontend with Express-backed Vercel functions under `api/`. The built React client is published from `public/`. Vercel functions have ephemeral filesystems, so **SQLite is only for local use**. Use the Supabase project for durable Postgres storage. The server uses Supabase's JavaScript client with the project's secret key, which must remain private and server-side.

Configure these Vercel project environment variables for **Preview** (and only add Production if a production release is intended):

- `SHOPIFY_API_KEY`
- `SHOPIFY_API_SECRET`
- `SHOPIFY_TOKEN_ENCRYPTION_KEY` (the same persistent 32-byte key used to encrypt Shopify tokens)
- `SHOPIFY_SHOP_DOMAIN=apex-motor-works-guzeopeh.myshopify.com`
- `SHOPIFY_APP_URL=https://<your-preview-domain>`
- `SHOPIFY_API_VERSION=2026-10`
- `SHOPIFY_SCOPES=read_products`
- `COOKIE_SECURE=true`
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` (keep it private; do not use a publishable key here)

After the preview domain is known, set the Shopify app URL to that origin and add exactly `https://<your-preview-domain>/api/shopify/callback` as an allowed redirect URL. Redeploy after changing environment variables. Then open the preview and connect the dev store.

Before the first connection, open the Supabase SQL Editor and run [`supabase/schema.sql`](./supabase/schema.sql) to create the token table with row-level security enabled and public roles revoked. Use the Supabase URL and secret key from project settings as private Vercel Preview variables. The app encrypts access and refresh tokens before writing them to the table; keep `SHOPIFY_TOKEN_ENCRYPTION_KEY` stable so existing tokens can still be read.

Do not commit credentials, copy secrets into tickets or chat, or use the Production Vercel environment for this demo unless a production release is explicitly intended.

## API routes

- `GET /api/health` — server health response.
- `GET /api/shopify/connect` — begins Shopify authorization.
- `GET /api/shopify/callback` — validates OAuth and stores the installation.
- `GET /api/products` — returns products for the signed, connected browser session.

## Notes

- The single-store setting is explicit in the environment; this is a focused assignment demo, not a multi-merchant SaaS app.
- Shopify product data is read-only. The app does not create or update products.
- The Shopify Dev Dashboard app setup is separate from Vercel deployment. The callback cannot be finalized until the preview origin exists.
