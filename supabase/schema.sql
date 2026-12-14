-- Server-only storage for the single connected Shopify development store.
-- The React app uses no Supabase credentials or direct database access.

create table if not exists public.shop_installation (
  shop text primary key
    check (shop ~ '^[a-z0-9][a-z0-9-]*\.myshopify\.com$'),
  access_token text not null,
  refresh_token text,
  scope text not null,
  access_expires_at bigint,
  refresh_expires_at bigint,
  installed_at timestamptz not null default now()
);

alter table public.shop_installation enable row level security;
revoke all on table public.shop_installation from anon, authenticated;
grant all on table public.shop_installation to service_role;
