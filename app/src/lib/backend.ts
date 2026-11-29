// Revive <-> Supabase: accounts (a username and a password), the signed-in
// person's drawer. Replaces lib/firebase.ts with the same shape, so
// lib/store.ts works as before. Same tables as the website
// (public/supabase-app.js); see supabase/migrations.
import { configured, supabase } from '@/lib/supabase';

export type User = { uid: string; email: string | null; name: string };

// Usernames: 3 to 20 lowercase letters, numbers or _. Supabase Auth needs an email,
// so each username becomes "<username>@users.revive.invalid". .invalid can never be
// a real address and email confirmation is off, so no email is ever sent.
export const USERNAME = /^[a-z0-9_]{3,20}$/;
export const cleanUsername = (u: string) => u.trim().toLowerCase();
const toEmail = (username: string) => cleanUsername(username) + '@users.revive.invalid';
export type DrawerData = Record<string, unknown>;
type AuthListener = (user: User | null, cloud: DrawerData | null) => void;
type SyncErrorListener = () => void;

// Errors the screens understand: {code, message}.
const fail = (code: string, message?: string) => Object.assign(new Error(message || code), { code });

export const revive = {
  configured,
  user: null as User | null,
  signUp: async (_username: string, _password: string) => {},
  logIn: async (_username: string, _password: string) => {},
  logOut: async () => {},
  deleteAccount: async () => {},
  saveDrawer: (_data: DrawerData) => {},
  onAuth: null as AuthListener | null,
  onSyncError: null as SyncErrorListener | null,
};

if (supabase) {
  const sb = supabase;
  const uid = () => revive.user?.uid || null;

  // ---------- accounts ----------
  // Errors come back as {code}: 'username_taken', 'bad_login', 'weak_password' or 'server'.
  revive.signUp = async (username, password) => {
    const { data, error } = await sb.auth.signUp({ email: toEmail(username), password, options: { data: { username: cleanUsername(username) } } });
    if (error) {
      if (/already/i.test(error.message)) throw fail('username_taken');
      if (/password/i.test(error.message)) throw fail('weak_password', error.message);
      throw fail('server', error.message);
    }
    // Supabase answers a taken address with a user that has no identities, instead of an error.
    if (data.user && !data.user.identities?.length) throw fail('username_taken');
  };
  revive.logIn = async (username, password) => {
    const { error } = await sb.auth.signInWithPassword({ email: toEmail(username), password });
    if (error) throw fail(/invalid/i.test(error.message) ? 'bad_login' : 'server', error.message);
  };

  revive.logOut = async () => {
    await sb.auth.signOut();
  };

  // Deletes the person's listing and community photos through Storage (SQL can't),
  // then the account and, by cascade, the profile, drawer, listings, conversations,
  // messages, community posts, comments and likes. Same as the website.
  revive.deleteAccount = async () => {
    const me = uid();
    if (!me) throw fail('auth/no-current-user');
    for (const name of ['listing-photos', 'post-photos']) {
      const bucket = sb.storage.from(name);
      const { data: files } = await bucket.list(me, { limit: 1000 });
      if (files?.length) await bucket.remove(files.map((f) => me + '/' + f.name));
    }
    const { error } = await sb.rpc('delete_me');
    if (error) throw fail('server', error.message);
    await sb.auth.signOut();
  };

  // ---------- the signed-in person's drawer ----------
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  let pending: DrawerData | null = null;
  revive.saveDrawer = (data) => {
    if (!uid()) return;
    pending = data;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const body = pending;
      pending = null;
      const { error } = await sb.from('drawers').upsert({ user_id: uid(), data: JSON.parse(JSON.stringify(body)) });
      if (error) {
        console.warn('[Revive] could not save drawer', error.message);
        revive.onSyncError?.();
      }
    }, 700);
  };
  const loadDrawer = async (id: string) => {
    const { data, error } = await sb.from('drawers').select('data').eq('user_id', id).maybeSingle();
    if (error) console.warn('[Revive] could not load drawer', error.message);
    return (data?.data as DrawerData) || null;
  };

  // ---------- auth state ----------
  // Only react when the person changes, not on every token refresh.
  let lastUid: string | null | undefined;
  sb.auth.onAuthStateChange((_event, session) => {
    const u = session?.user || null;
    const id = u?.id || null;
    if (id === lastUid) return;
    lastUid = id;
    revive.user = u ? { uid: u.id, email: null, name: String(u.user_metadata?.username || (u.email || '').split('@')[0]) } : null;
    // Supabase asks not to await its own calls inside this callback.
    setTimeout(async () => {
      const drawer = id ? await loadDrawer(id) : null;
      revive.onAuth?.(revive.user, drawer);
    }, 0);
  });
}
