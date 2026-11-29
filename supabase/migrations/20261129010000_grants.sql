-- Table access for the API roles. New Supabase projects don't grant the data API
-- access to new tables, so each role gets exactly what the row level security
-- policies in 20261129000000_init.sql expect. RLS still decides which rows.

-- Guests (the anon role) can browse: active listings and sellers' public profiles.
grant select on public.listings, public.profiles to anon;

-- Signed-in people.
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.drawers to authenticated;
grant select, insert, update, delete on public.plans to authenticated;
grant select, insert, update, delete on public.listings to authenticated;
grant select, insert on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
-- messages.id is an identity column; inserting needs its sequence.
grant usage on all sequences in schema public to authenticated;

-- Functions can be run by everyone by default; narrow that.
revoke execute on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
revoke execute on function public.get_plan(text) from public;
grant execute on function public.get_plan(text) to anon, authenticated;
