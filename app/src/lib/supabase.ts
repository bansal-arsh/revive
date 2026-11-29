// The Supabase client shared by accounts (lib/backend.ts) and the marketplace
// (lib/market.ts). Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
// (for example in app/.env). The anon key is public by design: row level security
// in supabase/migrations decides what it can do. Without them, accounts and the
// marketplace stay off and the app works as a guest, like before.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

export const configured = !!url && !!anonKey;

// The web build also renders on the server, where there is no storage to keep a sign-in.
const onServer = Platform.OS === 'web' && typeof window === 'undefined';

export const supabase: SupabaseClient | null = configured
  ? createClient(url, anonKey, {
      auth: {
        storage: onServer ? undefined : AsyncStorage,
        persistSession: !onServer,
        autoRefreshToken: !onServer,
        // Sign-in is a username and password, so nothing comes back in the URL.
        detectSessionInUrl: false,
      },
    })
  : null;

// Phones: refresh the sign-in only while the app is open, as Supabase recommends.
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
