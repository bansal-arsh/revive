// Repairers near a place, from OpenStreetMap (Common Fixes → "Find a repairer").
//   suggest(text)           -> Photon: places matching what is typed so far
//   findRepairers(lat, lon) -> Overpass: repairers within RADIUS_KM, nearest first
//
// Photon (photon.komoot.io) is an OSM search built for search-as-you-type; the
// screen waits for a pause in typing before asking. Overpass gets only a ~10 km
// grid cell, never the exact point: the app asks for repairers around the cell,
// keeps the answer for a day and measures distances on the phone. That also
// spares the public Overpass servers, which are often at capacity.
// Data © OpenStreetMap contributors (ODbL), so the screen must credit it.
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Translate } from '@/lib/i18n';

export const RADIUS_KM = 15;
const MAX_RESULTS = 25;
const HEADERS = { 'User-Agent': 'Revive/1.0 (e-waste triage app; github.com/bansal-arsh/revive)' };

// Suggestions lean towards this point when the phone's position isn't known.
export const SANTIAGO = { lat: -33.45, lon: -70.66 };
// Chile, as west, south, east, north (Photon's order).
const CHILE = '-75.8,-56.0,-66.4,-17.4';

// Overpass is asked about a grid cell this many degrees wide (about 10 km).
const CELL = 0.1;
const CACHE_KEY = 'revive:repairers';
const CACHE_MS = 24 * 3600 * 1000;

// The main Overpass server is often at capacity; the others mirror the same data.
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
// A busy server can hold a request for minutes; give up and try the next one.
const OVERPASS_WAIT_MS = 20000;
// The server that answered last is tried first next time, so a busy one isn't waited on every search.
let lastGood = 0;

// label: the street or place; detail: where it is (comuna, region).
export type Place = { lat: number; lon: number; label: string; detail: string };
export type RepairKind = 'phone' | 'computer' | 'electronics' | 'appliance';
export const KINDS: Record<RepairKind, [string, string]> = {
  phone: ['Celulares', 'Phones'],
  computer: ['Computadores', 'Computers'],
  electronics: ['Electrónica', 'Electronics'],
  appliance: ['Electrodomésticos', 'Appliances'],
};
type Shop = {
  id: string; // "node/123", also the path of its page on openstreetmap.org
  name: string | null;
  kinds: RepairKind[];
  address: string | null;
  phone: string | null;
  website: string | null;
  hours: string | null;
  lat: number;
  lon: number;
};
export type Repairer = Shop & { km: number };

export type PlaceErrorCode = 'denied' | 'no_fix' | 'not_found' | 'offline' | 'busy' | 'cancelled';
export class PlaceError extends Error {
  code: PlaceErrorCode;
  constructor(code: PlaceErrorCode) {
    super(code);
    this.code = code;
  }
}

export function placeErr(e: unknown, L: Translate) {
  const code = e instanceof PlaceError ? e.code : 'offline';
  return {
    denied: L('Revive no tiene permiso para ver tu ubicación. Escribe una dirección o actívalo en los ajustes del teléfono.', "Revive isn't allowed to see your location. Type an address, or turn it on in your phone's settings."),
    no_fix: L('No pudimos obtener tu ubicación. Revisa que la ubicación esté activada o escribe una dirección.', "We couldn't get your location. Check that location is on, or type an address."),
    not_found: L('No encontramos esa dirección en Chile. Prueba con calle, número y comuna, o elige una sugerencia.', "We couldn't find that address in Chile. Try street, number and comuna, or pick a suggestion."),
    offline: L('No pudimos conectar con OpenStreetMap. Revisa tu conexión e inténtalo de nuevo.', "We couldn't reach OpenStreetMap. Check your connection and try again."),
    busy: L('Los servidores de OpenStreetMap están ocupados. Inténtalo de nuevo en un minuto.', 'The OpenStreetMap servers are busy. Try again in a minute.'),
    cancelled: '',
  }[code];
}

async function getJson(url: string, init: RequestInit) {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (e) {
    throw new PlaceError(e instanceof Error && e.name === 'AbortError' ? 'cancelled' : 'offline');
  }
  if (!res.ok) throw new PlaceError('busy'); // overloaded (429, 5xx) or refusing us (406): the server answered, so we're online
  try {
    return await res.json();
  } catch {
    throw new PlaceError('busy'); // Overpass answers overload with an HTML page
  }
}

// ---------------- places ----------------
type PhotonFeature = { geometry: { coordinates: [number, number] }; properties: Record<string, string | undefined> };

// Up to 5 places in Chile matching `text`, the ones nearest `near` first.
export async function suggest(text: string, near: { lat: number; lon: number }, signal?: AbortSignal): Promise<Place[]> {
  // lang=default: names as they are written locally ("Región Metropolitana"), whatever the phone's language.
  const q = new URLSearchParams({ q: text, limit: '5', lat: String(near.lat), lon: String(near.lon), bbox: CHILE, lang: 'default' });
  for (const layer of ['house', 'street', 'locality', 'district', 'city']) q.append('layer', layer);
  const data = await getJson('https://photon.komoot.io/api/?' + q, { headers: HEADERS, signal });
  const seen = new Set<string>();
  return ((data?.features || []) as PhotonFeature[])
    .map(toPlace)
    .filter((p) => {
      // The same street often comes back once per stretch; keep the first.
      const key = (p.label + '|' + p.detail).toLowerCase();
      return !seen.has(key) && !!seen.add(key);
    });
}

function toPlace(f: PhotonFeature): Place {
  const p = f.properties;
  const street = [p.street, p.housenumber].filter(Boolean).join(' ');
  // A shop or building has its own name; an address is just its street and number.
  const label = p.type === 'house' && street ? (p.name ? p.name + ', ' + street : street) : p.name || street;
  const detail = [p.district, p.city || p.county, p.state].filter((x, i, all) => x && all.indexOf(x) === i).join(', ');
  return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], label: label || detail, detail };
}

// ---------------- repairers ----------------
export async function findRepairers(lat: number, lon: number, signal?: AbortSignal): Promise<Repairer[]> {
  const shops = await cellShops(lat, lon, signal);
  return shops
    .map((s) => ({ ...s, km: distanceKm(lat, lon, s.lat, s.lon) }))
    .filter((r) => r.km <= RADIUS_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, MAX_RESULTS);
}

type Cache = Record<string, { at: number; shops: Shop[] }>;

// Repairers around the grid cell the point is in, from the phone's copy when
// it is under a day old. If every server fails, an older copy is better than nothing.
async function cellShops(lat: number, lon: number, signal?: AbortSignal): Promise<Shop[]> {
  const cLat = Math.round(lat / CELL) * CELL;
  const cLon = Math.round(lon / CELL) * CELL;
  const key = cLat.toFixed(1) + ',' + cLon.toFixed(1);
  let cache: Cache = {};
  try {
    cache = JSON.parse((await AsyncStorage.getItem(CACHE_KEY)) || '{}');
  } catch {
    // no copy yet
  }
  const hit = cache[key];
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.shops;
  // The point can be up to half a cell from the cell's centre, so look that much further.
  const dLat = (RADIUS_KM + 6) / 111;
  const dLon = dLat / Math.cos((cLat * Math.PI) / 180);
  const bbox = [cLat - dLat, cLon - dLon, cLat + dLat, cLon + dLon].map((n) => n.toFixed(3)).join(',');
  try {
    const shops = await overpass(bbox, signal);
    const now = Date.now();
    const fresh: Cache = { [key]: { at: now, shops } };
    for (const [k, v] of Object.entries(cache)) if (k !== key && now - v.at < CACHE_MS) fresh[k] = v;
    AsyncStorage.setItem(CACHE_KEY, JSON.stringify(fresh)).catch(() => {});
    return shops;
  } catch (e) {
    if (hit && !(e instanceof PlaceError && e.code === 'cancelled')) return hit.shops;
    throw e;
  }
}

// Places that say they repair electronics. Explicit tags only: plain shop=repair
// is mostly unnamed buildings that may fix shoes or bikes, and regex keys
// (service:*:repair) make Overpass time out. A bounding box is much cheaper
// for Overpass than around:.
async function overpass(bbox: string, signal?: AbortSignal): Promise<Shop[]> {
  const filters = [
    'craft~"^(electronics_repair|computer_repair|appliance_repair)$"',
    'shop~"^(mobile_phone_repair|computer_repair|electronics_repair)$"',
    'shop=repair][repair~"electronics|phone|computer|appliance"',
    '"service:electronics:repair"=yes',
    '"service:mobile_phone:repair"=yes',
    '"service:computer:repair"=yes',
  ];
  const q = `[out:json][timeout:25][bbox:${bbox}];(${filters.map((f) => `nwr[${f}];`).join('')});out tags center;`;
  const body = 'data=' + encodeURIComponent(q);
  // "offline" only if no server answered at all; one busy server means we are online.
  let code: PlaceErrorCode = 'offline';
  for (let i = 0; i < OVERPASS.length; i++) {
    const n = (lastGood + i) % OVERPASS.length;
    const url = OVERPASS[n];
    // Stop waiting on this server after OVERPASS_WAIT_MS, or at once if the person cancels.
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), OVERPASS_WAIT_MS);
    const cancel = () => ctl.abort();
    signal?.addEventListener('abort', cancel);
    try {
      const data = await getJson(url, { method: 'POST', headers: { ...HEADERS, 'Content-Type': 'application/x-www-form-urlencoded' }, body, signal: ctl.signal });
      lastGood = n;
      return ((data?.elements || []) as OsmElement[]).map(toShop).filter((s): s is Shop => !!s);
    } catch (e) {
      if (signal?.aborted) throw new PlaceError('cancelled');
      // Our own timeout ("cancelled" here) means the server is slow, not that we're offline.
      if (!(e instanceof PlaceError && e.code === 'offline')) code = 'busy';
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }
  throw new PlaceError(code);
}

type OsmElement = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

function toShop(e: OsmElement): Shop | null {
  const lat = e.lat ?? e.center?.lat;
  const lon = e.lon ?? e.center?.lon;
  if (lat == null || lon == null) return null;
  const t = e.tags || {};
  const all = [t.craft, t.shop, t.repair, t.electronics_repair].join(' ');
  const kinds: RepairKind[] = [];
  if (/phone/.test(all) || t['service:mobile_phone:repair'] === 'yes') kinds.push('phone');
  if (/computer/.test(all) || t['service:computer:repair'] === 'yes') kinds.push('computer');
  if (/appliance/.test(all)) kinds.push('appliance');
  if (!kinds.length) kinds.push('electronics');
  const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
  return {
    id: e.type + '/' + e.id,
    name: t.name || t.brand || null,
    kinds,
    address: [street, t['addr:city'] || t['addr:suburb']].filter(Boolean).join(', ') || null,
    phone: t.phone || t['contact:phone'] || null,
    website: t.website || t['contact:website'] || null,
    hours: t.opening_hours || null,
    lat,
    lon,
  };
}

// Straight-line (haversine) distance.
function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}
