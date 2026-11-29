-- Community: people share what they made from old tech (a screenless laptop turned
-- into a home server, an old phone as a security camera...), with photos, likes
-- and comments. Anyone can read; signed-in people post, like and comment, and can
-- delete only their own posts, likes and comments.

-- ---------------------------------------------------------------- posts
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 80),
  -- What the old device was.
  device_type text not null check (device_type in (
    'phone', 'tablet', 'laptop', 'desktop', 'monitor', 'small_appliance', 'cable_charger', 'battery_pack', 'other'
  )),
  body text not null default '' check (char_length(body) <= 2000),
  -- Paths in the post-photos bucket, "<author id>/<file>". Up to 4.
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  created_at timestamptz not null default now()
);
create index posts_newest on public.posts (created_at desc);

alter table public.posts enable row level security;

create policy "anyone reads posts" on public.posts for select to anon, authenticated using (true);
create policy "people post as themselves" on public.posts for insert to authenticated
  with check (author_id = auth.uid());
create policy "authors delete their posts" on public.posts for delete to authenticated
  using (author_id = auth.uid());

-- ---------------------------------------------------------------- likes
create table public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_likes_user on public.post_likes (user_id);

alter table public.post_likes enable row level security;

create policy "anyone reads likes" on public.post_likes for select to anon, authenticated using (true);
create policy "people like as themselves" on public.post_likes for insert to authenticated
  with check (user_id = auth.uid());
create policy "people unlike their own likes" on public.post_likes for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------- comments
create table public.post_comments (
  id bigint generated always as identity primary key,
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index post_comments_post on public.post_comments (post_id, created_at);

alter table public.post_comments enable row level security;

create policy "anyone reads comments" on public.post_comments for select to anon, authenticated using (true);
create policy "people comment as themselves" on public.post_comments for insert to authenticated
  with check (author_id = auth.uid());
create policy "authors delete their comments" on public.post_comments for delete to authenticated
  using (author_id = auth.uid());

-- ---------------------------------------------------------------- access
grant select on public.posts, public.post_likes, public.post_comments to anon;
grant select, insert, delete on public.posts, public.post_likes, public.post_comments to authenticated;
grant usage on sequence public.post_comments_id_seq to authenticated;

-- ---------------------------------------------------------------- photos
-- Public bucket like listing-photos: anyone can view, people upload and delete
-- only in their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-photos', 'post-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "upload own post photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own post photos" on storage.objects for delete to authenticated
  using (bucket_id = 'post-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "list own post photos" on storage.objects for select to authenticated
  using (bucket_id = 'post-photos' and (storage.foldername(name))[1] = auth.uid()::text);
