-- Revive database for Supabase.
-- Run this once: Supabase dashboard → SQL Editor → New query → paste → Run. Running it again is safe.
--
-- What it sets up:
--   drawers  each signed-in person's drawer ("My household"). Only they can read or change it.
--   plans    saved handover plans. Anyone with the exact plan ID can open one through get_plan(),
--            like a share link, but nobody can list other people's plans. Only the owner can
--            change or delete a plan.
--   delete_my_account()  lets a signed-in person delete their own account. Their drawer and
--            plans are removed with it (on delete cascade).
--
-- Row level security (RLS) is what enforces this: the browser uses the public anon key, so every
-- rule has to hold even for someone calling the API directly.

-- ---------------------------------------------------------------- drawers
create table if not exists public.drawers (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  -- A drawer is a few KB; the cap stops one account from filling the database.
  constraint drawers_data_size check (pg_column_size(data) <= 1000000)
);

alter table public.drawers enable row level security;

drop policy if exists "drawers: owner can read" on public.drawers;
create policy "drawers: owner can read" on public.drawers
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "drawers: owner can create" on public.drawers;
create policy "drawers: owner can create" on public.drawers
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "drawers: owner can update" on public.drawers;
create policy "drawers: owner can update" on public.drawers
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "drawers: owner can delete" on public.drawers;
create policy "drawers: owner can delete" on public.drawers
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- plans
create table if not exists public.plans (
  -- Random IDs such as RV-7K3Q-9M2X, made in the browser.
  id         text primary key check (id ~ '^RV-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  constraint plans_data_size check (pg_column_size(data) <= 500000)
);

create index if not exists plans_owner_id_idx on public.plans (owner_id);

alter table public.plans enable row level security;

-- Owners can see and manage their own plans. Other people's plans never show up in a query;
-- they can only be opened one at a time, by exact ID, through get_plan() below.
drop policy if exists "plans: owner can read" on public.plans;
create policy "plans: owner can read" on public.plans
  for select to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists "plans: owner can create" on public.plans;
create policy "plans: owner can create" on public.plans
  for insert to authenticated with check ((select auth.uid()) = owner_id);

drop policy if exists "plans: owner can update" on public.plans;
create policy "plans: owner can update" on public.plans
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

drop policy if exists "plans: owner can delete" on public.plans;
create policy "plans: owner can delete" on public.plans
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- Open one plan by its exact ID, signed in or not. Returns null when there is no such plan.
-- security definer lets it read past the owner-only policy, but only for the one ID asked for.
create or replace function public.get_plan(plan_id text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select p.data from public.plans p where p.id = plan_id;
$$;

-- ---------------------------------------------------------------- delete my account
-- Deletes the signed-in person's login. Their drawer and plans go with it (on delete cascade).
-- The website asks for the password again before calling this.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- ---------------------------------------------------------------- who may call what
-- Signed-out visitors (anon) get no table access at all; signed-in people (authenticated) get
-- table access that the policies above narrow to their own rows.
revoke all on public.drawers, public.plans from anon;
grant select, insert, update, delete on public.drawers, public.plans to authenticated;

revoke all on function public.get_plan(text) from public;
grant execute on function public.get_plan(text) to anon, authenticated;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
