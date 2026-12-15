import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

let backendPromise;
let cachedTokenKey;

function tokenEncryptionKey() {
  if (cachedTokenKey) return cachedTokenKey;
  const encodedKey = process.env.SHOPIFY_TOKEN_ENCRYPTION_KEY || '';
  const key = Buffer.from(encodedKey, 'base64');
  if (key.length !== 32 || key.toString('base64') !== encodedKey) {
    throw new Error('SHOPIFY_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
  }
  cachedTokenKey = key;
  return cachedTokenKey;
}

function encryptToken(value) {
  if (!value) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', tokenEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${ciphertext.toString('base64')}`;
}

function decryptToken(value) {
  if (!value) return null;
  const [version, encodedIv, encodedTag, encodedCiphertext] = value.split(':');
  if (version !== 'v1' || !encodedIv || !encodedTag || !encodedCiphertext) {
    throw new Error('A stored Shopify token is not encrypted. Reconnect the store to replace it safely.');
  }
  const decipher = createDecipheriv('aes-256-gcm', tokenEncryptionKey(), Buffer.from(encodedIv, 'base64'));
  decipher.setAuthTag(Buffer.from(encodedTag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(encodedCiphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

async function getBackend() {
  backendPromise ??= createBackend();
  return backendPromise;
}

async function createBackend() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl || supabaseKey) {
    if (!supabaseUrl || !supabaseKey) {
      const error = new Error('Both SUPABASE_URL and SUPABASE_SECRET_KEY are required for hosted storage.');
      error.code = 'STORAGE_CONFIGURATION_REQUIRED';
      throw error;
    }
    const { createClient } = await import('@supabase/supabase-js');
    const client = createClient(supabaseUrl, supabaseKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    return { kind: 'supabase', client };
  }

  if (process.env.VERCEL === '1') {
    const error = new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required in Vercel; local SQLite is not durable there.');
    error.code = 'STORAGE_CONFIGURATION_REQUIRED';
    throw error;
  }
  const filename = resolve(process.env.SHOP_DATA_PATH || fileURLToPath(new URL('../data/shop.sqlite', import.meta.url)));
  mkdirSync(dirname(filename), { recursive: true });
  const { DatabaseSync } = await import('node:sqlite');
  const database = new DatabaseSync(filename);
  database.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS shop_installation (
      shop TEXT PRIMARY KEY,
      access_token TEXT NOT NULL,
      refresh_token TEXT,
      scope TEXT NOT NULL,
      access_expires_at INTEGER,
      refresh_expires_at INTEGER,
      installed_at TEXT NOT NULL
    );`);
  return { kind: 'sqlite', database };
}

function throwSupabaseError(action, error) {
  if (error) {
    const missingTable = error.code === '42P01' || error.code === 'PGRST205';
    const setupError = new Error(missingTable
      ? 'The Supabase shop_installation table is missing. Apply supabase/schema.sql before connecting the store.'
      : `Supabase ${action} failed. Check the Preview storage settings and try again.`);
    setupError.code = missingTable ? 'STORAGE_SCHEMA_REQUIRED' : 'STORAGE_UNAVAILABLE';
    setupError.storageCode = typeof error.code === 'string' && /^[A-Z0-9_]{1,32}$/i.test(error.code) ? error.code : 'unknown';
    throw setupError;
  }
}

export async function saveInstallation({ shop, accessToken, refreshToken, scope, accessExpiresAt, refreshExpiresAt }) {
  const encryptedAccessToken = encryptToken(accessToken);
  const encryptedRefreshToken = encryptToken(refreshToken);
  const backend = await getBackend();
  if (backend.kind === 'supabase') {
    const { error } = await backend.client.from('shop_installation').upsert({
      shop,
      access_token: encryptedAccessToken,
      refresh_token: encryptedRefreshToken,
      scope,
      access_expires_at: accessExpiresAt,
      refresh_expires_at: refreshExpiresAt,
      installed_at: new Date().toISOString(),
    }, { onConflict: 'shop' });
    throwSupabaseError('installation write', error);
    return;
  }
  backend.database.prepare(`INSERT INTO shop_installation
    (shop, access_token, refresh_token, scope, access_expires_at, refresh_expires_at, installed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(shop) DO UPDATE SET
    access_token=excluded.access_token, refresh_token=excluded.refresh_token,
    scope=excluded.scope, access_expires_at=excluded.access_expires_at,
    refresh_expires_at=excluded.refresh_expires_at, installed_at=excluded.installed_at`)
    .run(shop, encryptedAccessToken, encryptedRefreshToken, scope, accessExpiresAt, refreshExpiresAt, new Date().toISOString());
}

export async function getInstallation(shop) {
  const backend = await getBackend();
  let row;
  if (backend.kind === 'supabase') {
    const { data, error } = await backend.client.from('shop_installation')
      .select('shop, access_token, refresh_token, scope, access_expires_at, refresh_expires_at')
      .eq('shop', shop)
      .maybeSingle();
    throwSupabaseError('installation read', error);
    row = data && {
      shop: data.shop,
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      scope: data.scope,
      accessExpiresAt: data.access_expires_at,
      refreshExpiresAt: data.refresh_expires_at,
    };
  } else {
    row = backend.database.prepare(`SELECT shop, access_token AS accessToken, refresh_token AS refreshToken, scope,
      access_expires_at AS accessExpiresAt, refresh_expires_at AS refreshExpiresAt
      FROM shop_installation WHERE shop = ?`).get(shop);
  }
  if (!row) return null;
  return {
    ...row,
    accessToken: decryptToken(row.accessToken),
    refreshToken: decryptToken(row.refreshToken),
    accessExpiresAt: row.accessExpiresAt == null ? null : Number(row.accessExpiresAt),
    refreshExpiresAt: row.refreshExpiresAt == null ? null : Number(row.refreshExpiresAt),
  };
}

export async function deleteInstallation(shop) {
  const backend = await getBackend();
  if (backend.kind === 'supabase') {
    const { error } = await backend.client.from('shop_installation').delete().eq('shop', shop);
    throwSupabaseError('installation delete', error);
  } else {
    backend.database.prepare('DELETE FROM shop_installation WHERE shop = ?').run(shop);
  }
}
