-- Clave del Hub: permite a los agentes de Claude Duet cambiar el estado de sus gatitos.
-- Solo se guarda el hash SHA-256 de la clave: quien lea la tabla no puede usarla.
-- Se puede ejecutar más de una vez.
create table if not exists public.hub_keys (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

alter table public.hub_keys enable row level security;
alter table public.hub_keys force row level security;

revoke all on public.hub_keys from public, anon, authenticated;
grant select, insert, update, delete on public.hub_keys to authenticated;

drop policy if exists "hub_keys_select_own" on public.hub_keys;
create policy "hub_keys_select_own" on public.hub_keys
for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "hub_keys_insert_own" on public.hub_keys;
create policy "hub_keys_insert_own" on public.hub_keys
for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "hub_keys_update_own" on public.hub_keys;
create policy "hub_keys_update_own" on public.hub_keys
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "hub_keys_delete_own" on public.hub_keys;
create policy "hub_keys_delete_own" on public.hub_keys
for delete to authenticated
using ((select auth.uid()) = user_id);
