// The marketplace: listings of old devices, and conversations between the people
// selling and the people buying. Supabase tables from supabase/migrations;
// the website uses the same ones (public/supabase-app.js).
import type { RealtimeChannel } from '@supabase/supabase-js';

import type { Condition, DeviceType } from '@/lib/data';
import { supabase } from '@/lib/supabase';

export const BUCKET = 'listing-photos';
export const MAX_PHOTOS = 6;

// The website still asks whether someone is a household or a reseller; the app doesn't show it.
export type Kind = 'household' | 'reseller';
// A person on the marketplace: their unique username (also how they sign in) and
// the name they chose to show, which starts as the username.
export type Profile = {
  id: string;
  username: string | null;
  display_name: string;
  comuna: string | null;
  kind: Kind;
  created_at: string;
};
export type ListingStatus = 'active' | 'sold' | 'removed';
export type Listing = {
  id: string;
  seller_id: string;
  title: string;
  description: string;
  category: DeviceType;
  condition: Condition;
  price_clp: number | null;
  comuna: string;
  photos: string[];
  status: ListingStatus;
  created_at: string;
  seller?: Profile | null;
};
export type Message = { id: number; conversation_id: string; sender_id: string; body: string; created_at: string };
export type Conversation = {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  last_message_at: string;
  listing: Pick<Listing, 'id' | 'title' | 'photos' | 'price_clp' | 'status'> | null;
  buyer: Profile | null;
  seller: Profile | null;
  messages: Pick<Message, 'body' | 'created_at' | 'sender_id'>[];
};

const SELLER = 'seller:profiles!listings_seller_id_fkey(id, username, display_name, comuna, kind, created_at)';

const db = () => {
  if (!supabase) throw Object.assign(new Error('not_configured'), { code: 'not_configured' });
  return supabase;
};
const check = <T,>({ data, error }: { data: T; error: { message: string } | null }) => {
  if (error) throw Object.assign(new Error(error.message), { code: 'server' });
  return data;
};

// "Ana" (or "@ana" when the name is just the username), for titles and lists.
export const personName = (p: Pick<Profile, 'username' | 'display_name'> | null | undefined, fallback: string) =>
  !p ? fallback : p.display_name && p.display_name !== p.username ? p.display_name : p.username ? '@' + p.username : p.display_name || fallback;

export const photoUrl = (path: string) => db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

// "$45.000" or "Gratis": prices are whole Chilean pesos.
export const fmtPrice = (p: number | null, free: string) => (p ? '$' + p.toLocaleString('es-CL') : free);

// ---------------- profiles ----------------
export async function myProfile(uid: string) {
  return check(await db().from('profiles').select('*').eq('id', uid).single()) as Profile;
}

export async function updateProfile(uid: string, patch: Partial<Pick<Profile, 'display_name' | 'comuna'>>) {
  check(await db().from('profiles').update(patch).eq('id', uid));
}

// ---------------- listings ----------------
export type Filters = { q?: string; category?: DeviceType | 'all'; comuna?: string | 'all'; free?: boolean };

export async function listListings(f: Filters = {}) {
  let q = db().from('listings').select('*, ' + SELLER).eq('status', 'active').order('created_at', { ascending: false }).limit(60);
  if (f.category && f.category !== 'all') q = q.eq('category', f.category);
  if (f.comuna && f.comuna !== 'all') q = q.eq('comuna', f.comuna);
  if (f.free) q = q.or('price_clp.is.null,price_clp.eq.0');
  // Characters that would break the filter syntax are dropped from the search.
  const term = (f.q || '').replace(/[%,().*\\]/g, ' ').trim();
  if (term) q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
  return check(await q) as unknown as Listing[];
}

export async function getListing(id: string) {
  return check(await db().from('listings').select('*, ' + SELLER).eq('id', id).maybeSingle()) as unknown as Listing | null;
}

export async function myListings(uid: string) {
  return check(await db().from('listings').select('*').eq('seller_id', uid).neq('status', 'removed').order('created_at', { ascending: false })) as Listing[];
}

export type NewListing = Pick<Listing, 'title' | 'description' | 'category' | 'condition' | 'price_clp' | 'comuna'>;

// Photos are JPEG base64 from lib/image.ts; each goes to "<uid>/<random>.jpg".
export async function createListing(uid: string, fields: NewListing, photos: { base64: string }[]) {
  const bucket = db().storage.from(BUCKET);
  const paths: string[] = [];
  try {
    for (const p of photos.slice(0, MAX_PHOTOS)) {
      const path = uid + '/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
      check(await bucket.upload(path, toBytes(p.base64), { contentType: 'image/jpeg' }));
      paths.push(path);
    }
    const row = check(await db().from('listings').insert({ ...fields, seller_id: uid, photos: paths }).select('id').single()) as { id: string };
    return row.id;
  } catch (e) {
    if (paths.length) await bucket.remove(paths); // don't leave photos without a listing
    throw e;
  }
}

export async function setListingStatus(id: string, status: ListingStatus) {
  check(await db().from('listings').update({ status }).eq('id', id));
}

// Removing hides it from the feed but keeps it for open conversations.
export const removeListing = (id: string) => setListingStatus(id, 'removed');

function toBytes(b64: string) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ---------------- conversations ----------------
const PERSON = 'id, username, display_name, comuna, kind, created_at';

export async function inbox() {
  return check(
    await db()
      .from('conversations')
      .select(
        `*, listing:listings(id, title, photos, price_clp, status), buyer:profiles!conversations_buyer_id_fkey(${PERSON}), seller:profiles!conversations_seller_id_fkey(${PERSON}), messages(body, created_at, sender_id)`,
      )
      .order('last_message_at', { ascending: false })
      .order('created_at', { referencedTable: 'messages', ascending: false })
      .limit(1, { referencedTable: 'messages' }),
  ) as unknown as Conversation[];
}

export async function getConversation(id: string) {
  const c = check(
    await db()
      .from('conversations')
      .select(
        `*, listing:listings(id, title, photos, price_clp, status), buyer:profiles!conversations_buyer_id_fkey(${PERSON}), seller:profiles!conversations_seller_id_fkey(${PERSON})`,
      )
      .eq('id', id)
      .maybeSingle(),
  ) as unknown as Conversation | null;
  return c && { ...c, messages: [] };
}

// The buyer's conversation about a listing, if they've already messaged the seller.
export async function findConversation(uid: string, listingId: string) {
  const found = check(await db().from('conversations').select('id').eq('listing_id', listingId).eq('buyer_id', uid).maybeSingle()) as { id: string } | null;
  return found?.id || null;
}

// The buyer's conversation about a listing, started on the first message.
export async function openConversation(uid: string, listing: Pick<Listing, 'id' | 'seller_id'>) {
  const found = await findConversation(uid, listing.id);
  if (found) return found;
  const row = check(
    await db().from('conversations').insert({ listing_id: listing.id, buyer_id: uid, seller_id: listing.seller_id }).select('id').single(),
  ) as { id: string };
  return row.id;
}

export async function messages(conversationId: string) {
  return check(await db().from('messages').select('*').eq('conversation_id', conversationId).order('created_at').limit(500)) as Message[];
}

export async function send(conversationId: string, body: string) {
  return check(await db().from('messages').insert({ conversation_id: conversationId, body: body.trim() }).select('*').single()) as Message;
}

// New messages in one conversation, live. Returns a function that stops listening.
export function onMessage(conversationId: string, cb: (m: Message) => void) {
  const ch: RealtimeChannel = db()
    .channel('messages:' + conversationId)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + conversationId }, (p) =>
      cb(p.new as Message),
    )
    .subscribe();
  return () => {
    db().removeChannel(ch);
  };
}
