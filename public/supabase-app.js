// Revive <-> Supabase. Replaces firebase-app.js and keeps its window.__revive API
// (accounts, the signed-in person's drawer, saved plans, anonymous fault reports) for the page script in
// index.html, with username + password accounts, and adds the marketplace.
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
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { detectSessionInUrl: false, persistSession: true } });
  const uid = () => (api.user ? api.user.uid : null);
  const BUCKET = "listing-photos";

  // ---------- accounts ----------
  // Accounts are a username and password. Supabase Auth needs an email, so each username
  // becomes "<username>@users.revive.invalid": .invalid can never be a real address and
  // email confirmation is off, so no email is ever sent. Same as the app (lib/backend.ts).
  const toEmail = (u) => String(u).trim().toLowerCase() + "@users.revive.invalid";
  // Errors come back as {code}: 'username_taken', 'bad_login', 'weak_password' or 'server'.
  api.signUp = async (username, password) => {
    const u = String(username).trim().toLowerCase();
    const { data, error } = await sb.auth.signUp({ email: toEmail(u), password, options: { data: { username: u } } });
    if (error) throw fail(/already/i.test(error.message) ? "username_taken" : /password/i.test(error.message) ? "weak_password" : "server", error.message);
    if (data.user && !(data.user.identities || []).length) throw fail("username_taken");
  };
  api.logIn = async (username, password) => {
    const { error } = await sb.auth.signInWithPassword({ email: toEmail(username), password });
    if (error) throw fail(/invalid/i.test(error.message) ? "bad_login" : "server", error.message);
  };
  api.logOut = () => sb.auth.signOut();
  // Listing and community photos go through Storage (SQL can't delete them), then
  // delete_me() removes the account and, by cascade, everything else.
  api.deleteAccount = async () => {
    const me = uid();
    if (!me) throw fail("auth/no-current-user");
    for (const name of [BUCKET, "post-photos"]) {
      const bucket = sb.storage.from(name);
      const { data: files } = await bucket.list(me, { limit: 1000 });
      if (files && files.length) await bucket.remove(files.map((f) => me + "/" + f.name));
    }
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
  const SELLER = "seller:profiles!listings_seller_id_fkey(id, username, display_name, comuna, kind, created_at)";
  const PERSON = "id, username, display_name, comuna, kind, created_at";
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

  // ---------- community ----------
  // Same tables as the app (lib/community.ts; supabase/migrations/20261129050000_community.sql):
  // anyone reads posts, likes and comments; signed-in people post, like and comment, and
  // delete only their own. Photos go to the public "post-photos" bucket, "<uid>/<file>.jpg".
  const POST_BUCKET = "post-photos";
  const AUTHOR = "author:profiles!posts_author_id_fkey(id, username, display_name, comuna)";
  const COMMENT_AUTHOR = "author:profiles!post_comments_author_id_fkey(id, username, display_name, comuna)";
  const POST_SELECT = `*, ${AUTHOR}, post_likes(count), post_comments(count)`;
  // Adds the like and comment counts, and whether you liked each post.
  async function withLikes(rows) {
    let mine = new Set();
    if (uid() && rows.length) {
      const liked = check(await sb.from("post_likes").select("post_id").eq("user_id", uid()).in("post_id", rows.map((r) => r.id)));
      mine = new Set(liked.map((l) => l.post_id));
    }
    return rows.map(({ post_likes, post_comments, ...r }) => ({
      ...r,
      likes: (post_likes && post_likes[0] && post_likes[0].count) || 0,
      comments: (post_comments && post_comments[0] && post_comments[0].count) || 0,
      liked: mine.has(r.id),
    }));
  }
  api.community = {
    photoUrl: (path) => sb.storage.from(POST_BUCKET).getPublicUrl(path).data.publicUrl,
    feed: async () => withLikes(check(await sb.from("posts").select(POST_SELECT).order("created_at", { ascending: false }).limit(50))),
    async get(id) {
      const row = check(await sb.from("posts").select(POST_SELECT).eq("id", id).maybeSingle());
      return row ? (await withLikes([row]))[0] : null;
    },
    // fields: {title, device_type, body}; photos: JPEG blobs (up to 4).
    async create(fields, photos) {
      const bucket = sb.storage.from(POST_BUCKET), paths = [];
      try {
        for (const blob of photos.slice(0, 4)) {
          const path = uid() + "/" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8) + ".jpg";
          check(await bucket.upload(path, blob, { contentType: "image/jpeg" }));
          paths.push(path);
        }
        return check(await sb.from("posts").insert({ ...fields, photos: paths }).select("id").single()).id;
      } catch (e) {
        if (paths.length) await bucket.remove(paths); // don't leave photos without a post
        throw e;
      }
    },
    async remove(post) {
      check(await sb.from("posts").delete().eq("id", post.id));
      if (post.photos && post.photos.length) await sb.storage.from(POST_BUCKET).remove(post.photos);
    },
    async setLiked(postId, like) {
      if (like) check(await sb.from("post_likes").insert({ post_id: postId, user_id: uid() }));
      else check(await sb.from("post_likes").delete().eq("post_id", postId).eq("user_id", uid()));
    },
    comments: async (postId) => check(await sb.from("post_comments").select(`*, ${COMMENT_AUTHOR}`).eq("post_id", postId).order("created_at").limit(200)),
    addComment: async (postId, body) => check(await sb.from("post_comments").insert({ post_id: postId, body: String(body).trim() }).select(`*, ${COMMENT_AUTHOR}`).single()),
    deleteComment: async (id) => { check(await sb.from("post_comments").delete().eq("id", id)); },
  };

  // ---------- anonymous fault reports ----------
  // Same as the app (lib/reports.ts; supabase/migrations/20261129040000_issue_reports.sql).
  // Insert only, signed in or not; no account, comuna, photos or the person's own words.
  // Fire and forget: a report that fails to send is simply dropped.
  api.sendReport = async (r, session, lang) => {
    const { error } = await sb.from("issue_reports").insert({
      session,
      device_type: r.type,
      brand: r.brand || null,
      model: r.model || null,
      age_years: r.age,
      condition: r.condition,
      hazard: r.hazard,
      symptoms: r.symptoms,
      visible_signs: r.visible,
      likely_causes: r.causes,
      recommended_route: r.route,
      lang,
    });
    if (error) console.warn("[Revive] fault report not sent", error.message);
  };

  // ---------- auth state ----------
  // Only react when the person changes, not on every token refresh. The first call
  // (signed in or not) also tells the page Supabase is ready.
  let lastUid;
  sb.auth.onAuthStateChange((_event, session) => {
    const u = session ? session.user : null, id = u ? u.id : null;
    if (id === lastUid) return;
    lastUid = id;
    api.user = u ? { uid: u.id, email: null, name: (u.user_metadata && u.user_metadata.username) || String(u.email || "").split("@")[0] } : null;
    // Supabase asks not to await its own calls inside this callback.
    setTimeout(async () => {
      const drawer = id ? await loadDrawer(id) : null;
      window.__reviveReady(api);
      window.__reviveApp?.onAuth?.(api.user, drawer);
    }, 0);
  });
}
