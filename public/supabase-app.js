// Revive <-> Supabase bridge.
// Loads Supabase (Auth + Postgres) and exposes a small API on window.__revive that the page
// script (index.html) uses for accounts, the person's drawer and saved plans:
//   configured, user, recovery, notice
//   signUp(email, pw) -> {needsConfirmation}   logIn(email, pw)   logOut()
//   resetPassword(email)   updatePassword(pw)   deleteAccount(pw)
//   saveDrawer(data)       db.doc("plans/<id>").get() / .set(data) / .delete()
// Tables, security rules and functions are in supabase/schema.sql.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const SUPABASE_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// Email links come back to this page with ?revive=<why> (plus Supabase's own ?code=…).
const LINK_PARAM = "revive";
const redirectTo = (why) => location.origin + location.pathname + "?" + LINK_PARAM + "=" + why;

// Errors the page understands: {code, message}. Codes are Supabase Auth's (e.g. "invalid_credentials"),
// plus "network", "invalid_argument" (needs sign-in) and "load_failed".
function fail(code, message) { const e = new Error(message || code); e.code = code; return e; }
function authFail(error) {
  let code = error && error.code;
  if (!code) {
    if (error && (error.name === "AuthRetryableFetchError" || error.status === 0)) code = "network";
    else if (error && error.status === 429) code = "over_request_rate_limit";
    else code = "unknown";
  }
  return fail(code, error && error.message);
}

// The service_role / secret key bypasses every security rule; refuse to use one in a browser.
function isSecretKey(key) {
  if (key.startsWith("sb_secret_")) return true;
  try { return JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role === "service_role"; }
  catch (e) { return false; }
}

const url = String(SUPABASE_URL || "").trim().replace(/\/+$/, "");
const key = String(SUPABASE_ANON_KEY || "").trim();
let configured = /^https?:\/\/\S+$/.test(url) && key.length > 20 && !key.startsWith("PASTE");
if (configured && isSecretKey(key)) {
  console.error("[Revive] public/supabase-config.js holds a SECRET (service_role) key. Replace it with the anon / publishable key, then rotate the secret key in Supabase.");
  configured = false;
}

const api = { configured, user: null, recovery: false, notice: null };
window.__revive = api;

// What an email link brought back, read before Supabase removes it from the address bar.
const params = new URLSearchParams(location.search);
const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
const linkWhy = params.get(LINK_PARAM);
const linkError = params.get("error_description") || hashParams.get("error_description");

// Remove ?revive=, ?code= and any error from the address bar, keeping the page's #route.
function cleanUrl() {
  const p = new URLSearchParams(location.search);
  ["code", LINK_PARAM, "error", "error_code", "error_description"].forEach((k) => p.delete(k));
  const q = p.toString();
  const hash = /(^#?$)|access_token=|error=/.test(location.hash) ? "" : location.hash;
  history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + hash);
}

async function start() {
  if (!configured) {
    console.info("[Revive] Supabase is not configured yet (see SETUP.md). Accounts are off.");
    return window.__reviveReady(api);
  }
  let createClient;
  try { ({ createClient } = await import(SUPABASE_JS)); }
  catch (e) {
    console.warn("[Revive] could not load Supabase", e);
    api.configured = false; api.loadFailed = true;
    return window.__reviveReady(api);
  }

  const sb = createClient(url, key, {
    auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
  });
  const uid = () => (api.user ? api.user.uid : null);
  const clean = (x) => JSON.parse(JSON.stringify(x)); // drop undefined values and functions

  // ---------- accounts ----------
  api.signUp = async (email, password) => {
    const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo("confirmed") } });
    if (error) throw authFail(error);
    // With "Confirm email" on (Supabase's default) there is no session until the link is opened.
    // An address that already has an account looks the same, so nobody can probe for accounts.
    return { needsConfirmation: !data.session };
  };
  api.logIn = async (email, password) => {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw authFail(error);
  };
  api.logOut = async () => {
    const { error } = await sb.auth.signOut();
    if (error) await sb.auth.signOut({ scope: "local" }); // offline: still sign out on this device
  };
  api.resetPassword = async (email) => {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirectTo("recovery") });
    if (error) throw authFail(error);
  };
  api.updatePassword = async (password) => {
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw authFail(error);
    api.recovery = false;
  };
  api.deleteAccount = async (password) => {
    if (!api.user) throw fail("invalid_argument");
    // Check the password first, so a phone left signed in can't be used to delete the account.
    const check = await sb.auth.signInWithPassword({ email: api.user.email, password });
    if (check.error) throw authFail(check.error);
    clearTimeout(saveTimer); pending = null;
    const { error } = await sb.rpc("delete_my_account");
    if (error) throw authFail(error);
    await sb.auth.signOut({ scope: "local" }); // the server session is gone with the account
  };

  // ---------- the signed-in person's drawer ----------
  // canSave stays false until the drawer has loaded, so a failed load can never be followed by
  // saving an empty or guest drawer over the real one.
  let saveTimer = null, pending = null, canSave = false;
  api.saveDrawer = (data) => {
    const owner = uid();
    if (!owner || !canSave) return;
    pending = data;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const body = pending; pending = null;
      if (uid() !== owner) return; // signed out or switched account meanwhile
      const { error } = await sb.from("drawers").upsert(
        { user_id: owner, data: clean(body), updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
      if (error) { console.warn("[Revive] could not save drawer", error); window.__reviveApp?.onSyncError?.(error); }
    }, 700);
  };
  const loadDrawer = async (id) => {
    const { data, error } = await sb.from("drawers").select("data").eq("user_id", id).maybeSingle();
    if (error) { console.warn("[Revive] could not load drawer", error); window.__reviveApp?.onSyncError?.(error); return null; }
    canSave = true;
    return data ? data.data : null;
  };

  // ---------- saved plans (same shape the page used before) ----------
  api.db = {
    doc(path) {
      const [col, id] = String(path).split("/");
      if (col !== "plans" || !id) throw new TypeError("Only plans/<id> is supported");
      return {
        async get() {
          const { data, error } = await sb.rpc("get_plan", { plan_id: id }); // works signed out too
          if (error) throw fail(error.code || "unknown", error.message);
          return { exists: data != null, data: () => data };
        },
        async set(data) {
          if (!uid()) throw fail("invalid_argument", "Sign in to save plans to your account");
          const { error } = await sb.from("plans").upsert(
            { id, owner_id: uid(), data: clean(data), updated_at: new Date().toISOString() },
            { onConflict: "id" },
          );
          if (error) throw fail(error.code || "unknown", error.message);
        },
        async delete() {
          if (!uid()) throw fail("invalid_argument");
          const { error } = await sb.from("plans").delete().eq("id", id);
          if (error) throw fail(error.code || "unknown", error.message);
        },
      };
    },
  };

  // ---------- auth state ----------
  let ready = false, shownUid;
  function apply(session) {
    const u = session && session.user;
    const next = u ? u.id : null;
    if (ready && next === shownUid) {
      if (u) api.user = { uid: u.id, email: u.email }; // e.g. a refreshed token or changed email
      return;
    }
    shownUid = next;
    api.user = u ? { uid: u.id, email: u.email } : null;
    canSave = false; clearTimeout(saveTimer); pending = null;
    (async () => {
      const drawer = u ? await loadDrawer(u.id) : null;
      if (shownUid !== next) return; // another change arrived while loading
      if (!ready) {
        ready = true;
        cleanUrl();
        // Links only sign someone in when opened in the browser that asked for them (PKCE).
        // Opened elsewhere, the address is still confirmed but there is no session: say so.
        if (linkWhy === "recovery" && u) api.recovery = true;
        else if (linkError) api.notice = "link_error";
        else if (linkWhy === "confirmed") api.notice = u ? "confirmed" : "confirmed_signin";
        else if (linkWhy === "recovery") api.notice = "recovery_other_browser";
        window.__reviveReady(api);
      }
      window.__reviveApp?.onAuth?.(api.user, drawer);
      if (api.recovery || api.notice) window.__reviveApp?.onAccountNotice?.();
    })();
  }

  sb.auth.onAuthStateChange((event, session) => {
    // Supabase asks that this callback not await other Supabase calls, so the work runs next tick.
    setTimeout(() => {
      if (event === "PASSWORD_RECOVERY") {
        api.recovery = true;
        if (ready) window.__reviveApp?.onAccountNotice?.();
      }
      apply(session);
    }, 0);
  });
}

start().catch((e) => {
  console.error("[Revive] Supabase start failed", e);
  api.configured = false; api.loadFailed = true;
  window.__reviveReady(api);
});
