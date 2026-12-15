import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createAuthorization, getConfig, validateCallback } from '../src/shopify.js';

process.env.SHOPIFY_API_KEY = 'test-client';
process.env.SHOPIFY_API_SECRET = 'test-secret';
process.env.SHOPIFY_SHOP_DOMAIN = 'example.myshopify.com';
process.env.SHOPIFY_TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 1).toString('base64');
process.env.SHOPIFY_APP_URL = 'https://preview.example.com';
delete process.env.SHOPIFY_PRODUCTION_APP_URL;

test('Production authorization and callback stay on the production domain', () => {
  process.env.VERCEL_ENV = 'production';
  const { url, state } = createAuthorization();
  const redirect = 'https://apex-motor-works-six.vercel.app/api/shopify/callback';
  assert.equal(new URL(url).searchParams.get('redirect_uri'), redirect);
  const params = new URLSearchParams({
    code: 'test-code', shop: 'example.myshopify.com', state, timestamp: String(Math.floor(Date.now() / 1000)),
  });
  const message = [...params.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, value]) => `${key}=${value}`).join('&');
  params.set('hmac', createHmac('sha256', 'test-secret').update(message).digest('hex'));
  assert.equal(validateCallback(params, state).config.appUrl, 'https://apex-motor-works-six.vercel.app');
});

test('Preview retains its configured origin', () => {
  process.env.VERCEL_ENV = 'preview';
  assert.equal(getConfig().appUrl, 'https://preview.example.com');
  assert.equal(new URL(createAuthorization().url).searchParams.get('redirect_uri'), 'https://preview.example.com/api/shopify/callback');
});
