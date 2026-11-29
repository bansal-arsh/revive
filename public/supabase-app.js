// Revive <-> Supabase bridge.
// Loads Supabase (Auth + Postgres) and exposes a small API on window.__revive that the page
// script (index.html) uses for accounts, the person's drawer, saved plans, settings and the marketplace:
//   configured, user, profile, providers, recovery, notice
//   signUp(email, pw, name) -> {needsConfirmation}   resendConfirmation(email)   logIn(email, pw)   signInWith("google" | "apple")
//   logOut(everywhere)   resetPassword(email)   updatePassword(pw)   changePassword(current, next)
//   deleteAccount({password} | {email})
//   saveProfile(patch)   uploadAvatar(blob)   removeAvatar()
//   saveDrawer(data)     db.doc("plans/<id>").get() / .set(data) / .delete()
//   market.*             listings, photos, favourites and messages (see "marketplace" below)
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

// providers: whether Google / Apple sign-in is turned on in Supabase (null until known).
const api = { configured, user: null, profile: null, providers: { google: null, apple: null }, recovery: false, notice: null };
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
  const dbFail = (error) => fail(error.code || (error.status === 0 ? "network" : "unknown"), error.message);
  const now = () => new Date().toISOString();

  // Which social sign-ins are turned on (Authentication → Sign In / Providers). Public settings endpoint.
  fetch(url + "/auth/v1/settings", { headers: { apikey: key } })
    .then((r) => (r.ok ? r.json() : null))
    .then((s) => {
      if (!s || !s.external) return;
      api.providers = { google: !!s.external.google, apple: !!s.external.apple };
      window.__reviveApp?.onProviders?.();
    })
    .catch(() => {});

  function toUser(u) {
    const m = u.user_metadata || {};
    const providers = (u.app_metadata && u.app_metadata.providers) || (u.identities || []).map((i) => i.provider);
    return {
      uid: u.id, email: u.email, providers,
      hasPassword: providers.includes("email"),
      name: m.full_name || m.name || "",
      picture: /^https:\/\//.test(m.avatar_url || m.picture || "") ? (m.avatar_url || m.picture) : "",
      created: u.created_at,
    };
  }

  // ---------- accounts ----------
  api.signInWith = async (provider) => {
    if (!["google", "apple"].includes(provider)) throw fail("invalid_argument");
    // Leaves the page for Google / Apple; they send the person back here with ?revive=oauth&code=…
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo("oauth") } });
    if (error) throw authFail(error);
  };
  api.signUp = async (email, password, name) => {
    const meta = name ? { full_name: String(name).slice(0, 80) } : {};
    const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo("confirmed"), data: meta } });
    if (error) throw authFail(error);
    // With "Confirm email" on (Supabase's default) there is no session until the link is opened.
    // An address that already has an account looks the same, so nobody can probe for accounts.
    return { needsConfirmation: !data.session };
  };
  api.resendConfirmation = async (email) => {
    const { error } = await sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: redirectTo("confirmed") } });
    if (error) throw authFail(error);
  };
  api.logIn = async (email, password) => {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw authFail(error);
  };
  api.logOut = async (everywhere) => {
    const { error } = await sb.auth.signOut({ scope: everywhere ? "global" : "local" });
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
  // Settings → change password. Email accounts confirm the current one first; Google / Apple accounts
  // that never had a password can set one.
  api.changePassword = async (current, next) => {
    if (!api.user) throw fail("invalid_argument");
    if (api.user.hasPassword) {
      const check = await sb.auth.signInWithPassword({ email: api.user.email, password: current });
      if (check.error) throw authFail(check.error);
    }
    const { error } = await sb.auth.updateUser({ password: next });
    if (error) throw authFail(error);
  };
  // Removes every photo in the person's own folders (Storage files are not deleted by the cascade).
  async function removeMyFiles() {
    for (const bucket of ["listing-images", "avatars"]) {
      const { data } = await sb.storage.from(bucket).list(uid(), { limit: 1000 });
      if (data && data.length) await sb.storage.from(bucket).remove(data.map((f) => uid() + "/" + f.name));
    }
  }
  api.deleteAccount = async (confirm) => {
    if (!api.user) throw fail("invalid_argument");
    const c = typeof confirm === "string" ? { password: confirm } : confirm || {};
    // Check first, so a phone left signed in can't be used to delete the account: the password for
    // email accounts, the typed email address for Google / Apple accounts without a password.
    if (api.user.hasPassword) {
      const check = await sb.auth.signInWithPassword({ email: api.user.email, password: c.password || "" });
      if (check.error) throw authFail(check.error);
    } else if (String(c.email || "").trim().toLowerCase() !== String(api.user.email || "").toLowerCase()) {
      throw fail("email_mismatch");
    }
    clearTimeout(saveTimer); pending = null;
    try { await removeMyFiles(); } catch (e) { console.warn("[Revive] could not remove photos", e); }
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

  // ---------- profile (Settings page) ----------
  const PROFILE_COLS = "id, full_name, username, avatar_url, comuna, lang, notify, created_at";
  async function loadProfile(u) {
    const r = await sb.from("profiles").select(PROFILE_COLS).eq("id", u.id).maybeSingle();
    if (r.error) { console.warn("[Revive] could not load profile (has the updated schema.sql been run?)", r.error); return null; }
    if (r.data) return r.data;
    // Older account without a profile row yet.
    const m = toUser(u);
    const ins = await sb.from("profiles").insert({ id: u.id, full_name: m.name ? m.name.slice(0, 80) : null, avatar_url: m.picture || null }).select(PROFILE_COLS).single();
    return ins.error ? null : ins.data;
  }
  api.saveProfile = async (patch) => {
    if (!uid()) throw fail("invalid_argument");
    const allowed = ["full_name", "username", "avatar_url", "comuna", "lang", "notify"];
    const body = { updated_at: now() };
    allowed.forEach((k) => { if (k in patch) body[k] = patch[k]; });
    const { data, error } = await sb.from("profiles").update(body).eq("id", uid()).select(PROFILE_COLS).single();
    if (error) throw dbFail(error);
    api.profile = data;
    return data;
  };

  // ---------- photos (Storage) ----------
  const publicUrl = (bucket, path) => sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  async function upload(bucket, blob) {
    if (!uid()) throw fail("invalid_argument");
    const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
    const rnd = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("");
    const path = uid() + "/" + Date.now().toString(36) + "-" + rnd + "." + ext;
    const { error } = await sb.storage.from(bucket).upload(path, blob, { contentType: blob.type || "image/jpeg", cacheControl: "31536000", upsert: false });
    if (error) throw fail(error.statusCode === "413" ? "too_big" : error.error || "upload_failed", error.message);
    return path;
  }
  const ownPath = (p) => typeof p === "string" && p.startsWith(uid() + "/") && !p.includes("..");
  api.uploadAvatar = async (blob) => {
    const path = await upload("avatars", blob);
    const old = (await sb.storage.from("avatars").list(uid(), { limit: 100 })).data || [];
    await api.saveProfile({ avatar_url: publicUrl("avatars", path) });
    const stale = old.map((f) => uid() + "/" + f.name).filter((p) => p !== path);
    if (stale.length) sb.storage.from("avatars").remove(stale).catch(() => {});
    return api.profile;
  };
  api.removeAvatar = async () => {
    const old = (await sb.storage.from("avatars").list(uid(), { limit: 100 })).data || [];
    await api.saveProfile({ avatar_url: null });
    if (old.length) sb.storage.from("avatars").remove(old.map((f) => uid() + "/" + f.name)).catch(() => {});
    return api.profile;
  };

  // ---------- marketplace ----------
  const LISTING_COLS = "id, owner_id, title, description, category, kind, condition, price, comuna, images, status, created_at, updated_at";
  const LISTING_FIELDS = ["title", "description", "category", "kind", "condition", "price", "comuna", "images", "status"];
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const needUser = () => { if (!uid()) throw fail("invalid_argument", "Sign in first"); };
  const run = async (q) => { const { data, error, count } = await q; if (error) throw dbFail(error); return { data, count }; };

  api.market = {
    imageUrl: (path) => (/^https:\/\//.test(path) ? path : publicUrl("listing-images", path)),

    // Explore: active and reserved listings. q matches the title or description.
    async search({ q = "", category = "all", kind = "all", comuna = "all", sort = "new", offset = 0, limit = 24 } = {}) {
      let query = sb.from("listings").select(LISTING_COLS, { count: "exact" }).in("status", ["active", "reserved"]);
      if (category !== "all") query = query.eq("category", category);
      if (kind !== "all") query = query.eq("kind", kind);
      if (comuna !== "all") query = query.eq("comuna", comuna);
      // Characters that have a meaning in PostgREST filters are dropped, not escaped.
      const term = String(q).replace(/[%_,()*\\"]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
      if (term) query = query.or("title.ilike.%" + term + "%,description.ilike.%" + term + "%");
      if (sort === "price_asc") query = query.order("price", { ascending: true }).order("created_at", { ascending: false });
      else if (sort === "price_desc") query = query.order("price", { ascending: false }).order("created_at", { ascending: false });
      else query = query.order("created_at", { ascending: false });
      const { data, count } = await run(query.range(offset, offset + limit - 1));
      return { rows: data || [], count: count || 0 };
    },
    async get(id) {
      if (!UUID.test(id)) return null;
      return (await run(sb.from("listings").select(LISTING_COLS).eq("id", id).maybeSingle())).data;
    },
    async byIds(ids) {
      ids = [...new Set(ids)].filter((x) => UUID.test(x));
      if (!ids.length) return [];
      return (await run(sb.from("listings").select(LISTING_COLS).in("id", ids))).data || [];
    },
    async mine() {
      needUser();
      return (await run(sb.from("listings").select(LISTING_COLS).eq("owner_id", uid()).order("created_at", { ascending: false }))).data || [];
    },
    // Create (no id) or update a listing. Returns the saved row.
    async save(id, fields) {
      needUser();
      const body = { updated_at: now() };
      LISTING_FIELDS.forEach((k) => { if (k in fields) body[k] = fields[k]; });
      if (body.images && !body.images.every(ownPath)) throw fail("invalid_argument", "Photos must be your own uploads");
      const q = id
        ? sb.from("listings").update(body).eq("id", id).eq("owner_id", uid()).select(LISTING_COLS).single()
        : sb.from("listings").insert({ ...body, owner_id: uid() }).select(LISTING_COLS).single();
      return (await run(q)).data;
    },
    async setStatus(id, status) { return api.market.save(id, { status }); },
    async remove(listing) {
      needUser();
      await run(sb.from("listings").delete().eq("id", listing.id).eq("owner_id", uid()));
      const own = (listing.images || []).filter(ownPath);
      if (own.length) sb.storage.from("listing-images").remove(own).catch(() => {});
    },
    uploadImage: (blob) => upload("listing-images", blob),
    async removeImages(paths) {
      const own = (paths || []).filter(ownPath);
      if (own.length) await sb.storage.from("listing-images").remove(own);
    },

    // Favourites
    async favIds() {
      if (!uid()) return [];
      return ((await run(sb.from("favourites").select("listing_id").eq("user_id", uid()))).data || []).map((r) => r.listing_id);
    },
    async setFav(listingId, on) {
      needUser();
      if (on) await run(sb.from("favourites").upsert({ user_id: uid(), listing_id: listingId }, { onConflict: "user_id,listing_id", ignoreDuplicates: true }));
      else await run(sb.from("favourites").delete().eq("user_id", uid()).eq("listing_id", listingId));
    },

    // Public seller details: {id, full_name, username, avatar_url, comuna, member_since}
    async profiles(ids) {
      ids = [...new Set(ids)].filter((x) => UUID.test(x));
      if (!ids.length) return [];
      return (await run(sb.rpc("public_profiles", { ids }))).data || [];
    },

    // Messages. A conversation is one listing + the other person.
    async inbox() {
      needUser();
      const me = uid();
      return (await run(sb.from("messages").select("*").or("sender_id.eq." + me + ",recipient_id.eq." + me).order("created_at", { ascending: false }).limit(500))).data || [];
    },
    async thread(listingId, otherId) {
      needUser();
      if (!UUID.test(listingId) || !UUID.test(otherId)) return [];
      const me = uid();
      return (await run(sb.from("messages").select("*").eq("listing_id", listingId)
        .or("and(sender_id.eq." + me + ",recipient_id.eq." + otherId + "),and(sender_id.eq." + otherId + ",recipient_id.eq." + me + ")")
        .order("created_at", { ascending: true }).limit(500))).data || [];
    },
    async send(listingId, toId, body) {
      needUser();
      return (await run(sb.from("messages").insert({ listing_id: listingId, sender_id: uid(), recipient_id: toId, body: String(body).slice(0, 2000) }).select("*").single())).data;
    },
    async markRead(listingId, fromId) {
      if (!uid()) return;
      await run(sb.from("messages").update({ read_at: now() }).eq("listing_id", listingId).eq("sender_id", fromId).eq("recipient_id", uid()).is("read_at", null));
    },
    async unread() {
      if (!uid()) return 0;
      const { count } = await run(sb.from("messages").select("id", { count: "exact", head: true }).eq("recipient_id", uid()).is("read_at", null));
      return count || 0;
    },
  };

  // ---------- auth state ----------
  let ready = false, shownUid;
  function apply(session) {
    const u = session && session.user;
    const next = u ? u.id : null;
    if (ready && next === shownUid) {
      if (u) api.user = toUser(u); // e.g. a refreshed token, changed email or newly set password
      return;
    }
    shownUid = next;
    api.user = u ? toUser(u) : null;
    api.profile = null;
    canSave = false; clearTimeout(saveTimer); pending = null;
    (async () => {
      const [drawer, profile] = u ? await Promise.all([loadDrawer(u.id), loadProfile(u).catch(() => null)]) : [null, null];
      if (shownUid !== next) return; // another change arrived while loading
      api.profile = profile;
      if (!ready) {
        ready = true;
        cleanUrl();
        // Links only sign someone in when opened in the browser that asked for them (PKCE).
        // Opened elsewhere, the address is still confirmed but there is no session: say so.
        if (linkWhy === "recovery" && u) api.recovery = true;
        else if (linkWhy === "oauth") api.notice = u && !linkError ? "oauth" : "oauth_error";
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
