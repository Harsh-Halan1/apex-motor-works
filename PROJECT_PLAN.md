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
3. Implement safe shop-domain validation and the OAuth start/callback flow. **Implemented; real app credentials and callback URL still need configuration.**
4. Add token persistence and the Admin GraphQL product query with cursor pagination. **Implemented; local SQLite and hosted Postgres adapters are available.**
5. Connect the React UI to backend status/products endpoints and implement required states. **Implemented.**
6. Configure Supabase and private environment variables, complete Shopify authorization, verify with the development store, and prepare concise demo steps. **Vercel project exists; Shopify and Supabase credentials and app-version setup are pending.**

## Confirmed decisions

- The Shopify developer account and dev store are set up. Store domain: `apex-motor-works-guzeopeh.myshopify.com`.
- The Dev Dashboard app form is prepared as a standalone app using the legacy install flow. It has not been submitted; the callback URL depends on the Vercel preview domain.
- Show all store products, including drafts and unpublished products, and include their status. No storefront-published-only filter.

## Implementation guidance

- The transcript specifically describes an app outside Shopify Admin, so the current Shopify path is the authorization code grant. Shopify CLI’s default managed-installation/token-exchange flow is for apps running inside Shopify Admin; it is a different setup.
- Request only `read_products`, validate both OAuth HMAC and `state`, validate `*.myshopify.com` shop names, and keep the client secret and access token server-side.
- Use the Admin GraphQL API rather than scraping the storefront or using the Storefront API: this is an authenticated merchant integration that reads the shop’s managed product catalog.
- Build the UI with a clear visual hierarchy, deliberate spacing, responsive layout, keyboard focus states, and reduced-motion-aware transitions. Keep it product-focused and avoid generic decorative dashboard treatments.
- Prefer semantic HTML, native browser behavior, and accessible table and status messaging. Add browser APIs or advanced CSS only where they improve this specific flow.
- Split the UI into small React components and keep API/state logic separate from presentation.

## Current implementation and deployment path

- The React catalog uses a compact, responsive product table with search and status filters. It displays product image, title, vendor, Shopify product ID, price range, inventory, type, status, and last-updated date.
- The Express API starts Shopify OAuth, checks the callback signature and state cookie, exchanges the code for expiring offline credentials, refreshes credentials when needed, and reads the complete product list through the Admin GraphQL API. Access and refresh tokens are encrypted with AES-256-GCM before database writes.
- The browser receives only a signed, HTTP-only session cookie. Shopify tokens stay encrypted in the server-side database; local development uses SQLite and Vercel uses Supabase Postgres with a private secret key.
- Vercel serves the built React client and Express API from the same origin. The callback URI will be `https://<preview-domain>/api/shopify/callback`; configure the exact URI as an allowed redirect in the Shopify app version.
- The Vercel project needs private environment variables from `.env.example`, plus the Supabase schema and credentials. Do not commit `.env` or production credentials.

## Remaining setup decisions and actions

1. The source is published to `preview/apex-catalog-bridge`; `main` retains the previously approved app snapshot. Vercel tracks `main` as Production and all other branches as Preview. Preview verification showed that the API worked but Vite assets were not served through the Express catch-all, so the Vercel setup is being changed to static Vite output plus API functions.
2. Create the Supabase table by running `supabase/schema.sql`; configure the project URL and secret key privately in Vercel Preview. The user will add the credentials.
3. Add Shopify app key and secret and the persistent token-encryption key as private Vercel environment variables; set `SHOPIFY_APP_URL` to the preview origin, the known development store domain, `read_products`, and the selected API version. Keep these values out of chat and source control.
4. Update the Shopify app’s App URL and allowed redirect URL to the Vercel preview origin and callback. Then create/save the app version and authorize the dev store.
5. Load the preview, connect Shopify, and confirm active, draft, archived, and out-of-stock products are represented.
6. No Shopify or Supabase credentials have been added to Vercel. The existing deployment was initially triggered as Production before branch tracking was corrected; keep its public alias as a demo endpoint and do not add secrets there unless the user explicitly asks.

## Shopify account and store setup

1. Sign in or create a Shopify developer account at [dev.shopify.com/dashboard](https://dev.shopify.com/dashboard).
2. In the Dev Dashboard, open **Stores → Create store → Dev**, enter a memorable name, and create the store. The `myshopify.com` address chosen at creation cannot be changed later.
3. Populate the store with demo data if offered, or add a few sample products in Shopify Admin. Dev stores are for development and testing.
4. In the Dev Dashboard, create a development app for the integration. Configure its app URL and allowed redirect URL after we settle on a local HTTPS tunnel/callback address. The app form is open with a standalone home URL, legacy install flow, and `read_products` scope prepared.
5. Keep the app's client ID and secret private. When we reach configuration, put them in the local `.env` file. The store's `myshopify.com` domain is safe to use in the app's local configuration.

Shopify documents development stores and the Dev Dashboard app setup in [Create a development store](https://shopify.dev/docs/apps/build/stores/development-stores) and [Create apps using the Dev Dashboard](https://shopify.dev/docs/apps/build/dev-dashboard/create-apps-using-dev-dashboard).

## Useful references

- [Shopify app authentication overview](https://shopify.dev/docs/apps/build/authentication-authorization)
- [Authenticate a standalone or API-only app](https://shopify.dev/docs/apps/build/authentication-authorization/authenticate-standalone-apps?lang=node)
- [Manage access scopes](https://shopify.dev/docs/apps/build/authentication-authorization/manage-access-scopes)
- [Admin GraphQL `products` query](https://shopify.dev/docs/api/admin-graphql/latest/queries/products)
- [unslop](https://github.com/heydamir/unslop) — UI critique and refinement guidance.
- [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance) — modern browser, CSS, accessibility, and performance guidance.
