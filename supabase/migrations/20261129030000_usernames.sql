-- Accounts are a username and a password; no email, no Google/Apple/Microsoft.
-- Supabase Auth still needs an email, so the app and website sign people up as
-- "<username>@users.revive.invalid" (.invalid can never be a real address, and
-- email confirmation is off, so nothing is ever sent).
--
-- Profiles now hang off the username: it's unique, can't change, and is how
-- people are shown on listings, in the inbox and in chats ("Name · @username").
-- display_name starts as the username and can be changed in Settings. The
-- avatar from the earlier Google/Apple/Microsoft sign-in is gone.

alter table public.profiles add column username text;

-- Accounts made before this migration get the username from their address.
update public.profiles p
set username = lower(split_part(u.email, '@', 1))
from auth.users u
where u.id = p.id and lower(split_part(u.email, '@', 1)) ~ '^[a-z0-9_]{3,20}$';

alter table public.profiles
  add constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$'),
  add constraint profiles_username_key unique (username),
  drop column avatar_url;

-- New account -> profile named after its username (from the sign-up metadata).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  uname text := lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)));
begin
  insert into public.profiles (id, username, display_name)
  values (new.id, case when uname ~ '^[a-z0-9_]{3,20}$' then uname end, left(uname, 80));
  return new;
end;
$$;

-- The username can't be changed after sign-up (it's also the sign-in name).
create function public.keep_username() returns trigger
language plpgsql as $$
begin
  if new.username is distinct from old.username then
    raise exception 'username can''t be changed';
  end if;
  return new;
end;
$$;

create trigger profiles_keep_username before update on public.profiles
  for each row execute function public.keep_username();
