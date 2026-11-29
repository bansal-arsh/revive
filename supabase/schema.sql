-- Revive database for Supabase.
-- Run this once: Supabase dashboard → SQL Editor → New query → paste → Run. Running it again is safe.
--
-- What it sets up:
--   drawers  each signed-in person's drawer ("My household"). Only they can read or change it.
--   plans    saved handover plans. Anyone with the exact plan ID can open one through get_plan(),
--            like a share link, but nobody can list other people's plans. Only the owner can
--            change or delete a plan.
--   delete_my_account()  lets a signed-in person delete their own account. Everything they own
--            (drawer, plans, profile, listings, favourites, messages) is removed with it (on delete cascade).
--   profiles, listings, favourites, messages and photo storage for Settings and the Marketplace:
--            see the second half of this file.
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
-- Deletes the signed-in person's login. Their drawer, plans, profile, listings, favourites and messages
-- go with it (on delete cascade). The website asks for the password again (or, for Google / Apple
-- accounts, for the email address) and removes the person's photos from Storage before calling this.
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

-- =====================================================================================================
-- Profiles, settings and the marketplace
-- =====================================================================================================
--   profiles     one row per account: name, @username, photo, comuna, language, notification choices.
--                Only the owner reads or changes it. Sellers' public fields reach other people only
--                through public_profiles() below.
--   listings     marketplace posts (sell, give away free, or damaged "for parts or repair").
--                Anyone can read them; only the owner can create, change or delete theirs.
--   favourites   each person's saved listings. Only they can see them.
--   messages     buyer <-> seller messages about one listing. Only the two people in it can read them.
--   Storage      public buckets "listing-images" and "avatars". People can only upload to, list or
--                delete from the folder named after their own user ID.

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text check (char_length(full_name) <= 80),
  username    text check (username ~ '^[a-z0-9_]{3,20}$'),
  avatar_url  text check (avatar_url ~ '^https://' and char_length(avatar_url) <= 600),
  comuna      text check (char_length(comuna) <= 60),
  lang        text check (lang in ('es', 'en')),
  notify      jsonb not null default '{"messages": true, "browser": false, "reminders": true}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint profiles_notify_size check (pg_column_size(notify) <= 2000)
);
create unique index if not exists profiles_username_key on public.profiles (username);

alter table public.profiles enable row level security;

drop policy if exists "profiles: owner can read" on public.profiles;
create policy "profiles: owner can read" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "profiles: owner can create" on public.profiles;
create policy "profiles: owner can create" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "profiles: owner can update" on public.profiles;
create policy "profiles: owner can update" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- A new account gets a profile straight away, with the name and photo Google or Apple shared (if any).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  nm  text := left(nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), ''), 80);
  pic text := coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture');
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (new.id, nm, case when pic ~ '^https://' and char_length(pic) <= 600 then pic end)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts made before this part existed get an empty profile.
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;

-- ---------------------------------------------------------------- listings
create table if not exists public.listings (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 3 and 80),
  description text not null default '' check (char_length(description) <= 2000),
  category    text not null check (category in ('phones', 'laptops', 'computers', 'tablets', 'accessories', 'gaming', 'other')),
  kind        text not null check (kind in ('sale', 'free', 'parts')),   -- for sale · free giveaway · for parts or repair
  condition   text not null check (condition in ('like_new', 'good', 'fair', 'damaged')),
  price       integer not null default 0 check (price between 0 and 50000000),   -- Chilean pesos (CLP)
  comuna      text not null check (char_length(btrim(comuna)) between 2 and 60),
  images      text[] not null default '{}' check (cardinality(images) <= 6),     -- paths in the listing-images bucket
  status      text not null default 'active' check (status in ('active', 'reserved', 'sold')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint listings_price_matches_kind check (
    (kind = 'free' and price = 0) or (kind = 'sale' and price > 0) or kind = 'parts'
  )
);
create index if not exists listings_browse_idx on public.listings (status, created_at desc);
create index if not exists listings_owner_idx on public.listings (owner_id);

alter table public.listings enable row level security;

drop policy if exists "listings: anyone can read" on public.listings;
create policy "listings: anyone can read" on public.listings
  for select to anon, authenticated using (true);

-- Photos must sit in the owner's own folder, so a listing can't point at someone else's uploads.
drop policy if exists "listings: owner can create" on public.listings;
create policy "listings: owner can create" on public.listings
  for insert to authenticated with check (
    (select auth.uid()) = owner_id
    and (select coalesce(bool_and(split_part(p, '/', 1) = (select auth.uid())::text), true) from unnest(images) as p)
  );

drop policy if exists "listings: owner can update" on public.listings;
create policy "listings: owner can update" on public.listings
  for update to authenticated using ((select auth.uid()) = owner_id) with check (
    (select auth.uid()) = owner_id
    and (select coalesce(bool_and(split_part(p, '/', 1) = (select auth.uid())::text), true) from unnest(images) as p)
  );

drop policy if exists "listings: owner can delete" on public.listings;
create policy "listings: owner can delete" on public.listings
  for delete to authenticated using ((select auth.uid()) = owner_id);

-- ---------------------------------------------------------------- favourites
create table if not exists public.favourites (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  listing_id  uuid not null references public.listings (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, listing_id)
);

alter table public.favourites enable row level security;

drop policy if exists "favourites: owner can read" on public.favourites;
create policy "favourites: owner can read" on public.favourites
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "favourites: owner can add" on public.favourites;
create policy "favourites: owner can add" on public.favourites
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "favourites: owner can remove" on public.favourites;
create policy "favourites: owner can remove" on public.favourites
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------- messages
create table if not exists public.messages (
  id           bigint generated always as identity primary key,
  listing_id   uuid not null references public.listings (id) on delete cascade,
  sender_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  body         text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at   timestamptz not null default now(),
  read_at      timestamptz,
  constraint messages_not_to_self check (sender_id <> recipient_id)
);
create index if not exists messages_recipient_idx on public.messages (recipient_id, read_at);
create index if not exists messages_sender_idx on public.messages (sender_id);
create index if not exists messages_listing_idx on public.messages (listing_id);

alter table public.messages enable row level security;

drop policy if exists "messages: people in the conversation can read" on public.messages;
create policy "messages: people in the conversation can read" on public.messages
  for select to authenticated using ((select auth.uid()) in (sender_id, recipient_id));

-- Anyone signed in can write to a listing's owner. The owner can only reply to people who wrote first.
drop policy if exists "messages: write to a seller, or reply to a buyer" on public.messages;
create policy "messages: write to a seller, or reply to a buyer" on public.messages
  for insert to authenticated with check (
    (select auth.uid()) = sender_id
    and exists (
      select 1 from public.listings l
      where l.id = messages.listing_id
        and (
          l.owner_id = messages.recipient_id
          or (
            l.owner_id = (select auth.uid())
            and exists (
              select 1 from public.messages m
              where m.listing_id = messages.listing_id
                and m.sender_id = messages.recipient_id
                and m.recipient_id = (select auth.uid())
            )
          )
        )
    )
  );

-- The recipient can mark messages as read. Only read_at can change (see the grants below).
drop policy if exists "messages: recipient can mark read" on public.messages;
create policy "messages: recipient can mark read" on public.messages
  for update to authenticated using ((select auth.uid()) = recipient_id) with check ((select auth.uid()) = recipient_id);

-- ---------------------------------------------------------------- public seller details
-- Name, @username, photo and comuna of people who have posted a listing, or who are in a conversation
-- with the caller. Language and notification choices are never returned.
create or replace function public.public_profiles(ids uuid[])
returns table (id uuid, full_name text, username text, avatar_url text, comuna text, member_since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.username, p.avatar_url, p.comuna, p.created_at
  from public.profiles p
  where p.id = any (ids[1:100])
    and (
      exists (select 1 from public.listings l where l.owner_id = p.id)
      or exists (
        select 1 from public.messages m
        where (m.sender_id = p.id and m.recipient_id = auth.uid())
           or (m.recipient_id = p.id and m.sender_id = auth.uid())
      )
    );
$$;

-- ---------------------------------------------------------------- photo storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listing-images', 'listing-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars',        'avatars',        true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Public buckets serve photos to everyone by URL. These rules decide who can add, list and remove
-- files: only the owner, only inside "<their user id>/".
drop policy if exists "revive photos: owner can upload" on storage.objects;
create policy "revive photos: owner can upload" on storage.objects
  for insert to authenticated with check (
    bucket_id in ('listing-images', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "revive photos: owner can list" on storage.objects;
create policy "revive photos: owner can list" on storage.objects
  for select to authenticated using (
    bucket_id in ('listing-images', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "revive photos: owner can delete" on storage.objects;
create policy "revive photos: owner can delete" on storage.objects
  for delete to authenticated using (
    bucket_id in ('listing-images', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------- who may call what (marketplace)
revoke all on public.profiles, public.listings, public.favourites, public.messages from anon, authenticated;

grant select on public.listings to anon;
grant select, insert, update, delete on public.listings to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, delete on public.favourites to authenticated;
grant select, insert on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;

revoke all on function public.public_profiles(uuid[]) from public;
grant execute on function public.public_profiles(uuid[]) to anon, authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
