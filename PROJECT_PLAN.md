# Shopify Product Integration Demo — Project Plan

## Brief and target outcome

Build a small web app with a React interface and a Node.js backend. A merchant chooses **Connect Shopify**, authorizes the app for product read access, then sees products from that store in a table. The demo should make the complete authorization and API data flow easy to explain in a code walkthrough.

The assignment transcript is in [Assignment.docx](./Assignment.docx).

## Proposed first version

- One connected development store at a time; no multi-tenant account management.
- A simple React page with connection status, a connect action, and a product table.
- A Node.js/Express backend that owns Shopify credentials, OAuth validation, token storage, and Admin API calls.
- Shopify Admin GraphQL API with the narrow `read_products` scope.
- Product columns: ID, title, status, vendor, product type, price range, and last updated time where available.
- Pagination handled on the backend so the app can fetch the complete catalog rather than silently stopping at the first page.
- Clear loading, empty, success, denied/failed authorization, and disconnected states.
- Local environment variables for credentials and callback URLs; no secrets or access tokens sent to React or committed to source control.

## Recommended architecture

Start with a small two-part app, likely a Vite React client and an Express server:

1. React calls `GET /api/shopify/connect` when the merchant clicks the connect button.
2. The backend validates the requested shop domain, creates and stores an OAuth `state` value, and redirects to Shopify’s authorization screen requesting `read_products`.
3. Shopify redirects to the backend callback. The backend verifies the HMAC and matching `state`, exchanges the authorization code for a shop access token, then stores the shop/token pair server-side.
4. The backend fetches products from the Shopify Admin GraphQL API using the token and cursor pagination.
5. React loads products from a backend endpoint and renders the results. The browser never calls the Admin API directly.

Use SQLite for local development. Use Supabase Postgres for Vercel because serverless function storage is ephemeral. Keep the persistence layer behind a small module so the same OAuth flow works locally and in a preview deployment.

## Build sequence

1. Create the Shopify developer account and development store; register the app in the Dev Dashboard. **Done.**
2. Finish the React and Node scaffold, environment example, local run guide, and Vercel configuration. **Done.**
3. Implement safe shop-domain validation and the OAuth start/callback flow. **Implemented and configured for the Preview URL; the connection attempt currently stops at Shopify's store-level two-factor-authentication requirement.**
4. Add token persistence and the Admin GraphQL product query with cursor pagination. **Implemented with local SQLite and hosted Postgres adapters; live token storage and product retrieval still need end-to-end verification after authorization.**
5. Connect the React UI to backend status/products endpoints and implement required states. **Implemented.**
6. Configure Supabase and private environment variables, complete Shopify authorization, verify with the development store, and prepare concise demo steps. **Preview environment variables are present; Shopify authorization is waiting on store-level two-factor authentication.**

## Confirmed decisions

- The Shopify developer account and dev store are set up. Store domain: `apex-motor-works-guzeopeh.myshopify.com`.
- The Shopify Dev Dashboard app version is released as a standalone app using the legacy install flow. Its App URL and callback target the stable Vercel Preview origin; it requests only `read_products` and is not embedded in Shopify Admin.
- Show all store products, including drafts and unpublished products, and include their status. No storefront-published-only filter.

## Implementation guidance

- The transcript specifically describes an app outside Shopify Admin, so the current Shopify path is the authorization code grant. Shopify CLI’s default managed-installation/token-exchange flow is for apps running inside Shopify Admin; it is a different setup.
- Request only `read_products`, validate both OAuth HMAC and `state`, validate `*.myshopify.com` shop names, and keep the client secret and access token server-side.
- Use the Admin GraphQL API rather than scraping the storefront or using the Storefront API: this is an authenticated merchant integration that reads the shop’s managed product catalog.
- Build the UI with a clear visual hierarchy, deliberate spacing, responsive layout, keyboard focus states, and reduced-motion-aware transitions. Keep it product-focused and avoid generic decorative dashboard treatments.
- Prefer semantic HTML, native browser behavior, and accessible table and status messaging. Add browser APIs or advanced CSS only where they improve this specific flow.
- Split the UI into small React components and keep API/state logic separate from presentation.

## Current implementation and deployment path

- The React catalog uses a compact, responsive product table with search and status filters for Active, Draft, Archived, and Unlisted products. It displays product image, title, vendor, Shopify product ID, price range, inventory, type, status, and last-updated date.
- The Express API starts Shopify OAuth, checks the callback signature and state cookie, exchanges the code for expiring offline credentials, refreshes credentials when needed, and reads the complete product list through the Admin GraphQL API. Access and refresh tokens are encrypted with AES-256-GCM before database writes.
- The browser receives only a signed, HTTP-only session cookie. Shopify tokens stay encrypted in the server-side database; local development uses SQLite and Vercel uses Supabase Postgres with a private secret key.
- Vercel serves the built React client and Express API from the same origin. The active Preview origin is `https://apex-motor-works-git-previe-a33378-harshhalani89-2762s-projects.vercel.app`, with `/api/shopify/callback` configured as the Shopify redirect URI.
- The Vercel Preview project has the required Shopify and Supabase environment-variable names configured. The user supplied a screenshot confirming the entries; secret values are not inspected or copied into the repository. Supabase schema readiness has not yet been verified by a successful token write.

## Remaining setup decisions and actions

1. The source is published to `preview/apex-catalog-bridge`. Its Preview deployment is Ready and the stable Preview URL serves the React catalog. `origin/main` remains at the existing Production commit; this project work has not changed Production.
2. The user confirmed the Shopify and Supabase variables are configured for the Preview environment. Never copy their values into chat or source control.
3. The released Shopify app version points to the stable Preview origin and its `/api/shopify/callback` redirect. Starting OAuth reaches the intended dev store with the `read_products` scope.
4. Shopify currently returns `[TFA] Unauthorized Access. This store requires two-factor authentication.` The user must resolve the store/account authentication requirement before the OAuth grant can continue. Stop before approving any app installation or access grant and verify the scope with the user at that point.
5. After authorization, confirm that the callback stores encrypted tokens in Supabase and that the UI loads the complete catalog, including active, draft, archived, and out-of-stock products. If the token-table schema is missing, ask the user to apply `supabase/schema.sql` in the Supabase SQL Editor before retrying.
6. Keep all app work and credentials in Preview for this demo. Do not change Vercel Production or `main` unless the user explicitly requests a Production release.

## Shopify account and store setup

1. Sign in or create a Shopify developer account at [dev.shopify.com/dashboard](https://dev.shopify.com/dashboard).
2. In the Dev Dashboard, open **Stores → Create store → Dev**, enter a memorable name, and create the store. The `myshopify.com` address chosen at creation cannot be changed later.
3. Populate the store with demo data if offered, or add a few sample products in Shopify Admin. Dev stores are for development and testing.
4. In the Dev Dashboard, create a development app for the integration. **Done:** the app version is released with the stable Preview origin, the matching OAuth callback, standalone behavior, and `read_products`.
5. Keep the app's client ID and secret private. They are configured in Vercel Preview by the user and must stay out of chat and source control. The store's `myshopify.com` domain is safe to use in the app's local configuration.

Shopify documents development stores and the Dev Dashboard app setup in [Create a development store](https://shopify.dev/docs/apps/build/stores/development-stores) and [Create apps using the Dev Dashboard](https://shopify.dev/docs/apps/build/dev-dashboard/create-apps-using-dev-dashboard).

## Useful references

- [Shopify app authentication overview](https://shopify.dev/docs/apps/build/authentication-authorization)
- [Authenticate a standalone or API-only app](https://shopify.dev/docs/apps/build/authentication-authorization/authenticate-standalone-apps?lang=node)
- [Manage access scopes](https://shopify.dev/docs/apps/build/authentication-authorization/manage-access-scopes)
- [Admin GraphQL `products` query](https://shopify.dev/docs/api/admin-graphql/latest/queries/products)
- [unslop](https://github.com/heydamir/unslop) — UI critique and refinement guidance.
- [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance) — modern browser, CSS, accessibility, and performance guidance.
