import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import {
  createAuthorization, createShopSession, exchangeCode, fetchAllProducts, getConfig,
  refreshAccessToken, sessionCookieOptions, stateCookieOptions, validateCallback, verifyShopSession,
} from './shopify.js';
import { deleteInstallation, getInstallation, saveInstallation } from './store.js';

const STATE_COOKIE = 'apex_shopify_oauth_state';
const SESSION_COOKIE = 'apex_catalog_session';

function readCookie(request, name) {
  const item = request.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!item) return '';
  try {
    return decodeURIComponent(item.slice(name.length + 1));
  } catch {
    return '';
  }
}

function clearSession(response) {
  response.clearCookie(SESSION_COOKIE, { path: '/api' });
}

export function configureApp(app = express()) {
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginOpenerPolicy: false, contentSecurityPolicy: false }));

  app.get('/api/health', (_request, response) => response.set('Cache-Control', 'no-store').json({ ok: true }));

  app.get('/api/products', async (request, response) => {
    response.set('Cache-Control', 'no-store');
    try {
      const { shop, apiVersion } = getConfig();
      const sessionShop = verifyShopSession(readCookie(request, SESSION_COOKIE));
      if (sessionShop !== shop) return response.json({ connection: { connected: false }, products: [] });

      let installation = await getInstallation(shop);
      if (!installation) {
        clearSession(response);
        return response.json({ connection: { connected: false }, products: [] });
      }

      if (!installation.accessExpiresAt || installation.accessExpiresAt <= Date.now() + 60_000) {
        try {
          const token = await refreshAccessToken(installation, getConfig());
          await saveInstallation({ shop, ...token });
          installation = { ...installation, ...token };
        } catch (error) {
          if (error.code === 'REAUTH_REQUIRED') {
            await deleteInstallation(shop);
            clearSession(response);
            return response.status(401).json({ code: 'REAUTH_REQUIRED', error: 'Shopify access expired. Connect the store again.' });
          }
          console.error('Shopify token refresh failed:', error.message);
          return response.status(502).json({ error: 'Shopify could not refresh access. Try again shortly.' });
        }
      }

      const products = await fetchAllProducts({ shop, accessToken: installation.accessToken, apiVersion });
      return response.json({ connection: { connected: true, shop }, products });
    } catch (error) {
      console.error('Catalog request failed:', error.message, { code: error.code || 'UNKNOWN', storageCode: error.storageCode });
      if (error.code === 'REAUTH_REQUIRED') {
        const { shop } = getConfig();
        await deleteInstallation(shop);
        clearSession(response);
        return response.status(401).json({ code: 'REAUTH_REQUIRED', error: 'Shopify access expired. Connect the store again.' });
      }
      const status = ['CONFIGURATION_REQUIRED', 'STORAGE_CONFIGURATION_REQUIRED', 'STORAGE_SCHEMA_REQUIRED'].includes(error.code) ? 503 : 502;
      const code = status === 503 ? error.code : error.code === 'STORAGE_UNAVAILABLE' ? error.code : 'CATALOG_UNAVAILABLE';
      return response.status(status).json({
        code,
        error: status === 503 || code === 'STORAGE_UNAVAILABLE' ? error.message : 'Shopify could not return the catalog. Try again shortly.',
      });
    }
  });

  app.get('/api/shopify/connect', (_request, response) => {
    try {
      const { url, state } = createAuthorization();
      response.cookie(STATE_COOKIE, state, stateCookieOptions());
      return response.redirect(url);
    } catch (error) {
      const reason = error.code === 'CONFIGURATION_REQUIRED'
        ? 'configuration'
        : error.code === 'STORAGE_CONFIGURATION_REQUIRED'
          ? 'storage_configuration'
          : 'authorization';
      return response.redirect(`/?error=${reason}`);
    }
  });

  app.get('/api/shopify/callback', async (request, response) => {
    const stateCookie = readCookie(request, STATE_COOKIE);
    response.clearCookie(STATE_COOKIE, { path: '/api/shopify' });
    try {
      const authorization = validateCallback(new URLSearchParams(request.originalUrl.split('?')[1] || ''), stateCookie);
      const token = await exchangeCode(authorization);
      await saveInstallation({ shop: authorization.shop, ...token });
      response.cookie(SESSION_COOKIE, createShopSession(authorization.shop), sessionCookieOptions());
      return response.redirect(`${authorization.config.appUrl}/?connected=1`);
    } catch (error) {
      console.error('Shopify callback failed:', error.message);
      if (error.code === 'STORAGE_CONFIGURATION_REQUIRED') return response.redirect('/?error=storage_configuration');
      if (error.code === 'STORAGE_SCHEMA_REQUIRED') return response.redirect('/?error=storage_schema');
      return response.redirect('/?error=authorization');
    }
  });

  app.use((_request, response) => response.status(404).json({ error: 'Not found.' }));

  return app;
}
