# Apex Catalog Bridge walkthrough

## Demo sequence

1. Open the [Preview](https://apex-motor-works-git-previe-a33378-harshhalani89-2762s-projects.vercel.app/). Show the disconnected state and choose **Connect Shopify**.
2. Sign in to the development store if Shopify prompts you. Review the product read permission and approve the app installation.
3. On return, show the connected store and the product table. Compare a product ID, title, price and status against Shopify Admin.
4. Search for a product, switch status filters, then clear the search and refresh the catalog. Show the narrow screen layout if time permits.

## Explain the code

1. `client/src/App.tsx` calls `/api/products` and renders the catalog. Search and status filters operate on the returned products.
2. `server/src/shopify.js` constructs the Shopify authorization URL with a random state value. The callback validates state, the shop domain, timestamp and Shopify HMAC before exchanging the code for tokens.
3. `server/src/store.js` encrypts tokens with AES-256-GCM before saving them to Supabase on Vercel or SQLite locally. The browser receives an HTTP-only signed session cookie.
4. `server/src/app.js` verifies the session, refreshes expiring access tokens when needed and returns the catalog. `fetchAllProducts` in `shopify.js` follows GraphQL cursors until the final page.
5. `api/` exposes the backend routes as Vercel functions. The Vite build supplies the React files in `public/`.

## Before recording

The original Preview connection was confirmed with 17 sample products. Shopify now contains 12 Apex automotive parts. Before recording, open the Preview and refresh the catalog. If storage reports a missing table, apply `supabase/schema.sql` in the Supabase SQL Editor. Keep credentials and passkey prompts out of the recording.
