-- Revive on Supabase: accounts (profiles), each person's drawer, saved handover
-- plans, and the marketplace (listings, conversations, messages, listing photos).
-- Replaces Firebase Auth + Firestore (firestore.rules). Row level security is on
-- for every table: the public anon key in the app and website can only do what
-- these policies allow.

-- ---------------------------------------------------------------- profiles
-- One row per account, created from the OAuth sign-in (Google, Apple, Microsoft).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  avatar_url text,
  comuna text check (comuna in ('Santiago', 'La Florida', 'San Bernardo')),
  -- 'household' sells or gives away its own devices; 'reseller' buys and resells.
  kind text not null default 'household' check (kind in ('household', 'reseller')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Anyone can see a seller's public name, comuna and kind on a listing.
create policy "profiles are public" on public.profiles for select using (true);
create policy "edit own profile" on public.profiles for update
  using (auth.uid() = id) with check (auth.uid() = id);

-- New account -> profile, named from what the OAuth provider sent.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1), ''), 80),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- drawers
-- The signed-in person's "Mi hogar" drawer, as the app and website keep it
-- (devices, plan references, nextNum, myComuna). Only its owner can see it.
create table public.drawers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.drawers enable row level security;

create policy "own drawer" on public.drawers for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------- plans
-- Saved handover plans. Like the Firestore rules: anyone with the exact plan ID
-- can open it (get_plan below), nobody can list other people's plans, and only
-- the owner can create, change or delete one.
create table public.plans (
  id text primary key check (id ~ '^RV-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  owner_id uuid not null references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.plans enable row level security;

create policy "owner reads plans" on public.plans for select using (auth.uid() = owner_id);
create policy "owner adds plans" on public.plans for insert with check (auth.uid() = owner_id);
create policy "owner changes plans" on public.plans for update
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "owner deletes plans" on public.plans for delete using (auth.uid() = owner_id);

-- Open one plan by its ID, without being able to list plans.
create function public.get_plan(plan_id text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select data from public.plans where id = plan_id;
$$;

grant execute on function public.get_plan(text) to anon, authenticated;

-- ---------------------------------------------------------------- listings
-- A device for sale or to give away (price_clp null or 0 = free).
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  description text not null default '' check (char_length(description) <= 2000),
  -- Same device types as the drawer (lib/data.ts TYPES).
  category text not null check (category in (
    'phone', 'tablet', 'laptop', 'desktop', 'monitor', 'small_appliance', 'cable_charger', 'battery_pack', 'other')),
  condition text not null check (condition in ('works', 'partly_works', 'dead', 'unknown')),
  price_clp integer check (price_clp is null or price_clp between 0 and 100000000),
  comuna text not null check (comuna in ('Santiago', 'La Florida', 'San Bernardo')),
  -- Paths in the listing-photos bucket, "<seller id>/<file>". Up to 6.
  photos text[] not null default '{}' check (cardinality(photos) <= 6),
  status text not null default 'active' check (status in ('active', 'sold', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index listings_feed on public.listings (status, created_at desc);
create index listings_seller on public.listings (seller_id);

alter table public.listings enable row level security;

create policy "see active or own listings" on public.listings for select
  using (status = 'active' or auth.uid() = seller_id);
create policy "add own listings" on public.listings for insert
  with check (auth.uid() = seller_id);
create policy "change own listings" on public.listings for update
  using (auth.uid() = seller_id) with check (auth.uid() = seller_id);
create policy "delete own listings" on public.listings for delete
  using (auth.uid() = seller_id);

-- ---------------------------------------------------------------- conversations
-- One conversation per listing and buyer (or reseller), with the seller.
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  buyer_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  seller_id uuid not null references public.profiles (id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (listing_id, buyer_id),
  check (buyer_id <> seller_id)
);

create index conversations_buyer on public.conversations (buyer_id, last_message_at desc);
create index conversations_seller on public.conversations (seller_id, last_message_at desc);

alter table public.conversations enable row level security;

create policy "participants see conversations" on public.conversations for select
  using (auth.uid() in (buyer_id, seller_id));
-- Only the buyer starts one, about an active listing, with that listing's seller.
create policy "buyer starts conversation" on public.conversations for insert
  with check (
    auth.uid() = buyer_id
    and exists (
      select 1 from public.listings l
      where l.id = listing_id and l.seller_id = conversations.seller_id and l.status = 'active'
    )
  );

-- People in a conversation keep seeing its listing after it's sold or removed.
create policy "participants see their listing" on public.listings for select
  using (exists (
    select 1 from public.conversations c
    where c.listing_id = listings.id and auth.uid() in (c.buyer_id, c.seller_id)
  ));

-- ---------------------------------------------------------------- messages
create table public.messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index messages_thread on public.messages (conversation_id, created_at);

alter table public.messages enable row level security;

create policy "participants read messages" on public.messages for select
  using (exists (
    select 1 from public.conversations c
    where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id)
  ));
create policy "participants send messages" on public.messages for insert
  with check (
    auth.uid() = sender_id
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and auth.uid() in (c.buyer_id, c.seller_id)
    )
  );

-- Keep the inbox sorted by the latest message.
create function public.bump_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;

create trigger on_message_sent after insert on public.messages
  for each row execute function public.bump_conversation();

-- New messages arrive live in open chats (Supabase Realtime, still filtered by RLS).
alter publication supabase_realtime add table public.messages;

-- ---------------------------------------------------------------- updated_at
create function public.touch() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger listings_touch before update on public.listings for each row execute function public.touch();
create trigger drawers_touch before update on public.drawers for each row execute function public.touch();
create trigger plans_touch before update on public.plans for each row execute function public.touch();

-- ---------------------------------------------------------------- account deletion
-- "Delete my account": removes the person and, through the cascades, their
-- profile, drawer, plans, listings, conversations and messages. The app and
-- website delete the person's listing photos through the Storage API first
-- (Supabase doesn't allow deleting storage objects with SQL).
create function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_me() from anon;
grant execute on function public.delete_me() to authenticated;

-- ---------------------------------------------------------------- listing photos
-- Public bucket: anyone can view listing photos. People upload only into their
-- own folder ("<user id>/..."), up to 5 MB, JPEG/PNG/WebP.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "upload own listing photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own listing photos" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
-- Listing your own folder lets "Delete my account" find and remove your photos.
create policy "list own listing photos" on storage.objects for select to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
