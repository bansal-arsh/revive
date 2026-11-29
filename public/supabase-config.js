// Supabase project settings for Revive (see SETUP.md).
//
// Find both in the Supabase dashboard: Project Settings → API (or "Connect" → App frameworks).
//   SUPABASE_URL       the Project URL, e.g. "https://abcdefghijklmnop.supabase.co"
//   SUPABASE_ANON_KEY  the anon / publishable key (starts "eyJ…" or "sb_publishable_…")
//
// These two are meant to be public: every visitor's browser receives them. What each person can
// read or write is decided by the row level security rules in supabase/schema.sql.
// NEVER put the service_role / secret key here; it bypasses those rules.
// Until both are filled in, the site runs in guest mode: accounts say they aren't set up yet.
export const SUPABASE_URL = "PASTE_YOUR_SUPABASE_URL";
export const SUPABASE_ANON_KEY = "PASTE_YOUR_SUPABASE_ANON_KEY";
