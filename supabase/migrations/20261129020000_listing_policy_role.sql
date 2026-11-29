-- "participants see their listing" looks up conversations, which guests can't read,
-- so it made every guest read of listings fail. It only matters to signed-in people.
alter policy "participants see their listing" on public.listings to authenticated;
