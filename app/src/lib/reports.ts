// Anonymous fault reports (supabase/migrations/20261129040000_issue_reports.sql).
// When Revo AI gives its conclusion in the chat it also writes a [[REPORT {...}]] tag
// (lib/diagnose.ts). Sharing is on by default: the app sends it, once per chat, unless
// the person has turned sharing off (in the chat or Settings > Privacy).
//
// What goes out: device type, brand, model, age, condition, whether it looked
// unsafe, and Revo AI's English lists of symptoms, visible signs and likely causes.
// Never: the account, comuna, photos, the person's own words or the time.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ALL, CONDS, type Condition, type DeviceType, type Route } from '@/lib/data';
import { commit, S } from '@/lib/store';
import { supabase } from '@/lib/supabase';

export type IssueReport = {
  type: DeviceType;
  brand: string;
  model: string;
  age: number | null;
  condition: Condition;
  hazard: boolean;
  symptoms: string[];
  visible: string[];
  causes: string[];
  route: Exclude<Route, 'needs_info'> | null;
};

// ---------------- the person's choice ----------------
// 'yes' (the default) or 'no', kept on the phone once the person changes it.
const KEY = 'revive-share-issues';
AsyncStorage.getItem(KEY)
  .then((v) => {
    if (v === 'yes' || v === 'no') {
      S.shareIssues = v;
      commit();
    }
  })
  .catch(() => {});

export function setShareIssues(v: 'yes' | 'no') {
  S.shareIssues = v;
  AsyncStorage.setItem(KEY, v).catch(() => {});
  commit();
}

// ---------------- reading the tag ----------------
// Personal details Revo AI might still copy in (e.g. from text on a screen).
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
// Phone-like: a leading + or groups of digits split by spaces, dots or dashes. Plain
// digit runs are kept, since error codes (e.g. 0x80070005) are what reports are for.
const PHONE = /(^|[\s(:,])(\+\d[\d\s().-]{6,}\d|\d{1,4}(?:[\s.-]\d{2,4}){2,})(?=$|[\s),.;])/g;
const LINK = /\b(https?:\/\/|www\.)\S+/gi;
const scrub = (s: string, max: number) =>
  s.replace(EMAIL, '[removed]').replace(PHONE, '$1[removed]').replace(LINK, '[removed]').replace(/\s+/g, ' ').trim().slice(0, max);

const list = (v: unknown, n: number, max: number) =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === 'string')
        .map((x) => scrub(x, max))
        .filter(Boolean)
        .slice(0, n)
    : [];

export function toReport(json: string | undefined, fallback: DeviceType | null, hazard: boolean): IssueReport | null {
  let o: Record<string, unknown>;
  try {
    o = json ? JSON.parse(json) : {};
  } catch {
    return null;
  }
  const type = (ALL as string[]).includes(o.type as string) ? (o.type as DeviceType) : fallback;
  if (!type) return null;
  const r: IssueReport = {
    type,
    brand: typeof o.brand === 'string' ? scrub(o.brand, 40) : '',
    model: typeof o.model === 'string' ? scrub(o.model, 60) : '',
    age: typeof o.age === 'number' && Number.isInteger(o.age) && o.age >= 0 && o.age <= 40 ? o.age : null,
    condition: (o.condition as string) in CONDS ? (o.condition as Condition) : 'unknown',
    hazard: hazard || o.swollen === true,
    symptoms: list(o.symptoms, 8, 200),
    visible: list(o.visible, 8, 200),
    causes: list(o.causes, 4, 200),
    route: o.route === 'repair' || o.route === 'give_away' || o.route === 'recycle' ? o.route : null,
  };
  // Nothing useful to learn from without at least one symptom or cause.
  return r.symptoms.length || r.causes.length ? r : null;
}

// ---------------- sending ----------------
// `session` is the chat's random id (lib/store.ts newSession), so reports from the same
// chat can be grouped; a new chat gets a new one.
// Fire and forget: a report that fails to send is simply dropped.
export async function sendReport(r: IssueReport, session: string, lang: 'es' | 'en') {
  if (!supabase) return;
  const { error } = await supabase.from('issue_reports').insert({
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
  if (error) console.warn('[Revive] fault report not sent', error.message);
}
