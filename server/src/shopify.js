import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000;
const SHOP_RE = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;
const PRODUCTION_APP_URL = 'https://apex-motor-works-six.vercel.app';

export function getConfig() {
  const appUrlValue = process.env.VERCEL_ENV === 'production'
    ? process.env.SHOPIFY_PRODUCTION_APP_URL || PRODUCTION_APP_URL
    : process.env.SHOPIFY_APP_URL;
  const required = ['SHOPIFY_API_KEY', 'SHOPIFY_API_SECRET', 'SHOPIFY_SHOP_DOMAIN', 'SHOPIFY_TOKEN_ENCRYPTION_KEY'];
  const missing = required.filter((key) => !process.env[key]);
  if (!appUrlValue) missing.push('SHOPIFY_APP_URL');
  if (missing.length) throw configurationError(`Missing configuration: ${missing.join(', ')}`);
  const tokenKey = Buffer.from(process.env.SHOPIFY_TOKEN_ENCRYPTION_KEY, 'base64');
  if (tokenKey.length !== 32 || tokenKey.toString('base64') !== process.env.SHOPIFY_TOKEN_ENCRYPTION_KEY) {
    throw configurationError('SHOPIFY_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  }
  const shop = process.env.SHOPIFY_SHOP_DOMAIN.toLowerCase().trim();
  if (!SHOP_RE.test(shop)) throw configurationError('SHOPIFY_SHOP_DOMAIN must be a valid *.myshopify.com domain.');
  let appUrl;
  try {
    appUrl = new URL(appUrlValue);
  } catch {
    throw configurationError('SHOPIFY_APP_URL must be a valid URL.');
  }
  if (appUrl.protocol !== 'https:' && appUrl.hostname !== 'localhost') throw configurationError('SHOPIFY_APP_URL must use HTTPS.');
  if (process.env.VERCEL === '1') {
    const storageKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!process.env.SUPABASE_URL || !storageKey) {
      throw configurationError('Vercel deployments require Supabase settings for durable Shopify token storage.', 'STORAGE_CONFIGURATION_REQUIRED');
    }
  }
  return {
    apiKey: process.env.SHOPIFY_API_KEY,
    secret: process.env.SHOPIFY_API_SECRET,
    shop,
    appUrl: appUrl.origin,
    apiVersion: process.env.SHOPIFY_API_VERSION || '2026-10',
    scopes: process.env.SHOPIFY_SCOPES || 'read_products',
  };
}

function configurationError(message, code = 'CONFIGURATION_REQUIRED') {
  const error = new Error(message);
  error.code = code;
  return error;
}

export function createAuthorization() {
  const config = getConfig();
  const state = randomBytes(32).toString('hex');
  const authorize = new URL(`https://${config.shop}/admin/oauth/authorize`);
  authorize.searchParams.set('client_id', config.apiKey);
  authorize.searchParams.set('scope', config.scopes);
  authorize.searchParams.set('redirect_uri', `${config.appUrl}/api/shopify/callback`);
  authorize.searchParams.set('state', state);
  return { url: authorize.toString(), state };
}

function safeEqualHex(left, right) {
  if (!/^[a-f\d]+$/i.test(left) || !/^[a-f\d]+$/i.test(right)) return false;
  const a = Buffer.from(left, 'hex');
  const b = Buffer.from(right, 'hex');
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

export function validateCallback(params, cookieState) {
  const config = getConfig();
  const values = Object.fromEntries(params.entries());
  const state = values.state || '';
  if (!cookieState || !state || state !== cookieState) throw new Error('OAuth state validation failed. Start the connection again.');

  const shop = (values.shop || '').toLowerCase();
  if (shop !== config.shop || !SHOP_RE.test(shop)) throw new Error('The authorization response came from an unexpected store.');
  const timestamp = Number(values.timestamp);
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > STATE_TTL_MS / 1000) throw new Error('The Shopify authorization response has expired. Start again.');

  const message = [...params.entries()]
    .filter(([key]) => key !== 'hmac' && key !== 'signature')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
  const expectedHmac = createHmac('sha256', config.secret).update(message).digest('hex');
  if (!safeEqualHex(expectedHmac, values.hmac || '')) throw new Error('Shopify authorization signature could not be verified.');
  if (!values.code) throw new Error('Shopify did not return an authorization code.');
  return { config, shop, code: values.code };
}

function tokenRequestUrl(shop) {
  return `https://${shop}/admin/oauth/access_token`;
}

async function readTokenResponse(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.access_token) {
    const error = new Error('Shopify could not issue an access token. Check the app settings and try again.');
    error.code = response.status === 401 || (response.status === 400 && ['invalid_grant', 'invalid_request'].includes(payload.error))
      ? 'REAUTH_REQUIRED'
      : 'SHOPIFY_TOKEN_ERROR';
    throw error;
  }
  return payload;
}

export async function exchangeCode({ config, shop, code }) {
  const body = new URLSearchParams({
    client_id: config.apiKey,
    client_secret: config.secret,
    code,
    expiring: '1',
  });
  const response = await fetch(tokenRequestUrl(shop), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body,
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await readTokenResponse(response);
  return toStoredToken(payload, config.scopes);
}

export async function refreshAccessToken(installation, config) {
  if (!installation.refreshToken) {
    const error = new Error('The Shopify session has expired. Reconnect the store.');
    error.code = 'REAUTH_REQUIRED';
    throw error;
  }
  const body = new URLSearchParams({
    client_id: config.apiKey,
    client_secret: config.secret,
    grant_type: 'refresh_token',
    refresh_token: installation.refreshToken,
  });
  const response = await fetch(tokenRequestUrl(installation.shop), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body,
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await readTokenResponse(response);
  return toStoredToken(payload, installation.scope);
}

function toStoredToken(payload, fallbackScope) {
  const now = Date.now();
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    scope: payload.scope || fallbackScope,
    accessExpiresAt: Number(payload.expires_in) > 0 ? now + Number(payload.expires_in) * 1000 : null,
    refreshExpiresAt: Number(payload.refresh_token_expires_in) > 0 ? now + Number(payload.refresh_token_expires_in) * 1000 : null,
  };
}

export async function fetchAllProducts({ shop, accessToken, apiVersion }) {
  const endpoint = `https://${shop}/admin/api/${apiVersion}/graphql.json`;
  const products = [];
  let cursor = null;
  let hasNextPage = false;
  let pages = 0;
  do {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
      body: JSON.stringify({
        query: `query ProductCatalog($after: String) {
          products(first: 250, after: $after) {
            edges { cursor node {
              id title status vendor productType updatedAt totalInventory tracksInventory
              featuredImage { url altText }
              priceRangeV2 { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } }
            } }
            pageInfo { hasNextPage endCursor }
          }
        }`,
        variables: { after: cursor },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.errors?.length) {
      const codes = (payload.errors || []).map((item) => item.extensions?.code).filter((code) => typeof code === 'string' && /^[A-Z0-9_]{1,40}$/.test(code));
      console.error('Shopify catalog GraphQL failed:', { status: response.status, codes });
      const unauthorized = response.status === 401 || payload.errors?.some((item) => item.extensions?.code === 'UNAUTHENTICATED');
      const error = new Error(unauthorized
        ? 'Shopify access has expired. Connect the store again.'
        : 'Shopify could not return products. Confirm the read_products access and try again.');
      if (unauthorized) error.code = 'REAUTH_REQUIRED';
      throw error;
    }
    const connection = payload.data?.products;
    if (!connection) throw new Error('Shopify returned an unexpected product response.');
    products.push(...connection.edges.map(({ node }) => ({
      id: node.id.split('/').pop(),
      title: node.title,
      status: node.status,
      vendor: node.vendor,
      productType: node.productType,
      updatedAt: node.updatedAt,
      inventory: node.tracksInventory && Number.isFinite(node.totalInventory) ? String(node.totalInventory) : 'Not tracked',
      price: formatPrice(node.priceRangeV2),
      imageUrl: node.featuredImage?.url || null,
      imageAlt: node.featuredImage?.altText || node.title,
    })));
    cursor = connection.pageInfo.endCursor;
    hasNextPage = connection.pageInfo.hasNextPage;
    pages += 1;
    if (pages > 100) throw new Error('Catalog exceeds the demo request limit.');
  } while (hasNextPage && cursor);
  return products;
}

function formatPrice(range) {
  const min = range?.minVariantPrice;
  const max = range?.maxVariantPrice;
  if (!min) return '';
  const format = (value) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: value.currencyCode }).format(Number(value.amount));
  return min.amount === max?.amount ? format(min) : `${format(min)} – ${format(max)}`;
}

export function stateCookieOptions() {
  return { httpOnly: true, sameSite: 'lax', secure: cookieIsSecure(), path: '/api/shopify', maxAge: STATE_TTL_MS };
}

export function sessionCookieOptions() {
  return { httpOnly: true, sameSite: 'lax', secure: cookieIsSecure(), path: '/api', maxAge: 30 * 24 * 60 * 60 * 1000 };
}

function cookieIsSecure() {
  if (process.env.COOKIE_SECURE) return process.env.COOKIE_SECURE === 'true';
  return process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
}

export function createShopSession(shop, secret = getConfig().secret) {
  const signature = createHmac('sha256', secret).update(`catalog-session:${shop}`).digest('hex');
  return `${shop}.${signature}`;
}

export function verifyShopSession(value, secret = getConfig().secret) {
  const separator = value?.lastIndexOf('.') ?? -1;
  if (separator <= 0) return null;
  const shop = value.slice(0, separator);
  const signature = value.slice(separator + 1);
  if (!SHOP_RE.test(shop)) return null;
  const expected = createHmac('sha256', secret).update(`catalog-session:${shop}`).digest('hex');
  return safeEqualHex(expected, signature) ? shop : null;
}
