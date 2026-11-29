// Revive <-> Supabase: accounts (Google, Apple or Microsoft sign-in), the signed-in
// person's drawer. Replaces lib/firebase.ts with the same shape, so
// lib/store.ts works as before. Same tables as the website
// (public/supabase-app.js); see supabase/migrations.
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { configured, supabase } from '@/lib/supabase';

// Closes the sign-in popup when the web version returns to the app.
WebBrowser.maybeCompleteAuthSession();

export type Provider = 'google' | 'apple' | 'azure'; // azure = Microsoft
export type User = { uid: string; email: string | null; name: string };
export type DrawerData = Record<string, unknown>;
type AuthListener = (user: User | null, cloud: DrawerData | null) => void;
type SyncErrorListener = () => void;

// Errors the screens understand: {code, message}.
const fail = (code: string, message?: string) => Object.assign(new Error(message || code), { code });

export const revive = {
  configured,
  user: null as User | null,
  signIn: async (_provider: Provider) => {},
  logOut: async () => {},
  deleteAccount: async () => {},
  saveDrawer: (_data: DrawerData) => {},
  onAuth: null as AuthListener | null,
  onSyncError: null as SyncErrorListener | null,
};

// Where the provider sends people back: revive://auth/callback in a build,
// exp://.../--/auth/callback in Expo Go, the same page on the web.
export const redirectUrl = () => Linking.createURL('auth/callback');

// Finish an OAuth sign-in from the URL it came back on (?code=... or ?error=...).
export async function finishSignIn(url: string) {
  if (!supabase) return;
  const q = new URL(url).searchParams;
  const err = q.get('error_description') || q.get('error');
  if (err) throw fail('oauth', err);
  const code = q.get('code');
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw fail('oauth', error.message);
  }
}

if (supabase) {
  const sb = supabase;
  const uid = () => revive.user?.uid || null;

  // ---------- accounts ----------
  revive.signIn = async (provider) => {
    const redirectTo = redirectUrl();
    // Microsoft only sends the email address when asked for it.
    const scopes = provider === 'azure' ? 'email' : undefined;
    if (Platform.OS === 'web') {
      // The browser leaves for the provider and comes back with ?code=..., which the client reads.
      const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin + '/settings', scopes } });
      if (error) throw fail('oauth', error.message);
      return;
    }
    const { data, error } = await sb.auth.signInWithOAuth({
      provider,
      options: { redirectTo, skipBrowserRedirect: true, scopes },
    });
    if (error || !data.url) throw fail('oauth', error?.message);
    const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (res.type !== 'success') throw fail('cancelled');
    await finishSignIn(res.url);
  };

  revive.logOut = async () => {
    await sb.auth.signOut();
  };

  // Deletes listing photos through Storage (SQL can't), then the account and,
  // by cascade, the profile, drawer, plans, listings and messages.
  revive.deleteAccount = async () => {
    const me = uid();
    if (!me) throw fail('auth/no-current-user');
    const bucket = sb.storage.from('listing-photos');
    const { data: files } = await bucket.list(me, { limit: 1000 });
    if (files?.length) await bucket.remove(files.map((f) => me + '/' + f.name));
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
    revive.user = u
      ? { uid: u.id, email: u.email || null, name: String(u.user_metadata?.full_name || u.user_metadata?.name || u.email || '') }
      : null;
    // Supabase asks not to await its own calls inside this callback.
    setTimeout(async () => {
      const drawer = id ? await loadDrawer(id) : null;
      revive.onAuth?.(revive.user, drawer);
    }, 0);
  });
}
