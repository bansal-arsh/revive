// Revive <-> Supabase. Replaces firebase-app.js and keeps its window.__revive API
// (accounts, the signed-in person's drawer, saved plans) for the page script in
// index.html, and adds sign-in with Google, Apple or Microsoft and the marketplace.
// Same tables as the app (app/src/lib/backend.ts and market.ts); see supabase/migrations.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm";

const configured = !String(SUPABASE_URL).startsWith("PASTE") && !String(SUPABASE_ANON_KEY).startsWith("PASTE");
const api = { configured, user: null };
window.__revive = api;

// Errors the page understands: {code, message}.
const fail = (code, message) => { const e = new Error(message || code); e.code = code; return e; };
const check = ({ data, error }) => { if (error) throw fail("server", error.message); return data; };

if (!configured) {
  console.info("[Revive] Supabase is not configured yet (see SETUP.md). Accounts and the marketplace are off.");
  window.__reviveReady(api);
} else {
  // PKCE: the provider sends people back with ?code=..., which the client exchanges on load.
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true } });
  const uid = () => (api.user ? api.user.uid : null);
  const BUCKET = "listing-photos";

  // ---------- accounts ----------
  api.signIn = async (provider) => {
    const { error } = await sb.auth.signInWithOAuth({
      provider, // 'google' | 'apple' | 'azure' (Microsoft)
      options: { redirectTo: location.origin + location.pathname + "#account", scopes: provider === "azure" ? "email" : undefined },
    });
    if (error) throw fail("oauth", error.message);
  };
  api.logOut = () => sb.auth.signOut();
  // Listing photos go through Storage (SQL can't delete them), then delete_me()
  // removes the account and, by cascade, everything else.
  api.deleteAccount = async () => {
    const me = uid();
    if (!me) throw fail("auth/no-current-user");
    const bucket = sb.storage.from(BUCKET);
    const { data: files } = await bucket.list(me, { limit: 1000 });
    if (files && files.length) await bucket.remove(files.map((f) => me + "/" + f.name));
    check(await sb.rpc("delete_me"));
    await sb.auth.signOut();
  };

  // ---------- the signed-in person's drawer ----------
  let saveTimer = null, pending = null;
  api.saveDrawer = (data) => {
    if (!uid()) return;
    pending = data;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const body = pending; pending = null;
      const { error } = await sb.from("drawers").upsert({ user_id: uid(), data: JSON.parse(JSON.stringify(body)) });
      if (error) { console.warn("[Revive] could not save drawer", error.message); window.__reviveApp?.onSyncError?.(error); }
    }, 700);
  };
  const loadDrawer = async (id) => {
    const { data, error } = await sb.from("drawers").select("data").eq("user_id", id).maybeSingle();
    if (error) console.warn("[Revive] could not load drawer", error.message);
    return data ? data.data : null;
  };

  // ---------- saved plans (same shape the page used with Firestore) ----------
  api.db = {
    doc(path) {
      const [col, id] = String(path).split("/");
      if (col !== "plans" || !id) throw new TypeError("Only plans/<id> is supported");
      return {
        // Anyone with the exact ID can open a plan, without listing others (get_plan in SQL).
        async get() { const data = check(await sb.rpc("get_plan", { plan_id: id })); return { exists: data != null, data: () => data || undefined }; },
        async set(data) {
          if (!uid()) throw fail("invalid_argument", "Sign in to save plans to your account");
          check(await sb.from("plans").upsert({ id, owner_id: uid(), data: JSON.parse(JSON.stringify(data)) }));
        },
        async delete() { if (!uid()) throw fail("invalid_argument"); check(await sb.from("plans").delete().eq("id", id)); },
      };
    },
  };

  // ---------- marketplace ----------
  const SELLER = "seller:profiles!listings_seller_id_fkey(id, display_name, avatar_url, comuna, kind, created_at)";
  const PERSON = "id, display_name, avatar_url, comuna, kind, created_at";
  const CONV = `*, listing:listings(id, title, photos, price_clp, status), buyer:profiles!conversations_buyer_id_fkey(${PERSON}), seller:profiles!conversations_seller_id_fkey(${PERSON})`;

  api.market = {
    photoUrl: (path) => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl,
    myProfile: async () => check(await sb.from("profiles").select("*").eq("id", uid()).single()),
    updateProfile: async (patch) => { check(await sb.from("profiles").update(patch).eq("id", uid())); },

    async list(f = {}) {
      let q = sb.from("listings").select("*, " + SELLER).eq("status", "active").order("created_at", { ascending: false }).limit(60);
      if (f.category && f.category !== "all") q = q.eq("category", f.category);
      if (f.comuna && f.comuna !== "all") q = q.eq("comuna", f.comuna);
      if (f.free) q = q.or("price_clp.is.null,price_clp.eq.0");
      const term = String(f.q || "").replace(/[%,().*\\]/g, " ").trim(); // characters that would break the filter
      if (term) q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
      return check(await q);
    },
    get: async (id) => check(await sb.from("listings").select("*, " + SELLER).eq("id", id).maybeSingle()),
    mine: async () => check(await sb.from("listings").select("*").eq("seller_id", uid()).neq("status", "removed").order("created_at", { ascending: false })),

    // `photos`: Blobs (JPEG), already resized by the page. Each goes to "<uid>/<random>.jpg".
    async create(fields, photos) {
      const bucket = sb.storage.from(BUCKET), paths = [];
      try {
        for (const blob of photos.slice(0, 6)) {
          const path = uid() + "/" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8) + ".jpg";
          check(await bucket.upload(path, blob, { contentType: "image/jpeg" }));
          paths.push(path);
        }
        return check(await sb.from("listings").insert({ ...fields, seller_id: uid(), photos: paths }).select("id").single()).id;
      } catch (e) {
        if (paths.length) await bucket.remove(paths); // don't leave photos without a listing
        throw e;
      }
    },
    setStatus: async (id, status) => { check(await sb.from("listings").update({ status }).eq("id", id)); },

    inbox: async () => check(await sb.from("conversations").select(CONV + ", messages(body, created_at, sender_id)")
      .order("last_message_at", { ascending: false })
      .order("created_at", { referencedTable: "messages", ascending: false })
      .limit(1, { referencedTable: "messages" })),
    conversation: async (id) => check(await sb.from("conversations").select(CONV).eq("id", id).maybeSingle()),
    // The buyer's conversation about a listing, started on the first message.
    async open(listing) {
      const found = check(await sb.from("conversations").select("id").eq("listing_id", listing.id).eq("buyer_id", uid()).maybeSingle());
      if (found) return found.id;
      return check(await sb.from("conversations").insert({ listing_id: listing.id, buyer_id: uid(), seller_id: listing.seller_id }).select("id").single()).id;
    },
    messages: async (id) => check(await sb.from("messages").select("*").eq("conversation_id", id).order("created_at").limit(500)),
    send: async (id, body) => check(await sb.from("messages").insert({ conversation_id: id, body: body.trim() }).select("*").single()),
    // New messages in one conversation, live. Returns a function that stops listening.
    onMessage(id, cb) {
      const ch = sb.channel("messages:" + id)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: "conversation_id=eq." + id }, (p) => cb(p.new))
        .subscribe();
      return () => sb.removeChannel(ch);
    },
  };

  // ---------- auth state ----------
  // Only react when the person changes, not on every token refresh. The first call
  // (signed in or not) also tells the page Supabase is ready.
  let lastUid;
  sb.auth.onAuthStateChange((_event, session) => {
    const u = session ? session.user : null, id = u ? u.id : null;
    if (id === lastUid) return;
    lastUid = id;
    api.user = u ? { uid: u.id, email: u.email || null, name: (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || u.email || "" } : null;
    // Supabase asks not to await its own calls inside this callback.
    setTimeout(async () => {
      const drawer = id ? await loadDrawer(id) : null;
      window.__reviveReady(api);
      window.__reviveApp?.onAuth?.(api.user, drawer);
    }, 0);
  });
}
