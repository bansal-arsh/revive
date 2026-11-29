// App state and actions, ported from the website's page script (public/index.html).
// Like the website, the state is one mutable object: an action changes it, then
// calls commit() so every screen re-renders.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { ChatMessage, Observation } from '@/lib/api';
import {
  blankWipe,
  findDup,
  HOUSEHOLDS,
  iso,
  SAMPLE,
  TODAY,
  type Category,
  type Condition,
  type Device,
  type DeviceType,
  type Plan,
} from '@/lib/data';
import { revive, type DrawerData } from '@/lib/firebase';

export type Media = { uri: string; base64: string; mimeType: string; kind: 'photo' | 'frame' };

export type FormDraft = {
  type: DeviceType;
  brand: string;
  model: string;
  age: string;
  condition: Condition;
  data: boolean | null;
  keep: boolean | null;
  inUse: boolean | null;
  swollen: boolean | null;
  cause: string;
  comuna: string;
};

export type AiState = {
  media: Media[];
  consent: boolean;
  obs: Observation | null;
  // history[0] is always the hidden opening question built from the form and the photos.
  history: ChatMessage[];
  draft: string;
  applied: { summary: string } | null;
  busy: boolean;
  status: string;
  err: string;
  ctl: AbortController | null;
  maxCount: number;
};

export const blankAi = (): AiState => ({
  media: [],
  consent: false,
  obs: null,
  history: [],
  draft: '',
  applied: null,
  busy: false,
  status: '',
  err: '',
  ctl: null,
  maxCount: 5,
});

// ---------------- AI chat on My Drawer (lib/diagnose.ts) ----------------
export type Turn =
  | { role: 'user'; text: string; images: string[]; obs: Observation | null }
  | { role: 'assistant'; text: string };

export type DiagState = {
  type: DeviceType | null;
  turns: Turn[];
  history: ChatMessage[];
  // Photos waiting to go with the next message.
  pending: Media[];
  draft: string;
  consent: boolean;
  // Sticky once anything points to a swollen, hot, smoking or wet device.
  unsafe: boolean;
  busy: boolean;
  status: string;
  err: string;
  ctl: AbortController | null;
};

// Images per message. A video becomes up to 4 stills.
export const MAX_PENDING = 4;

export const blankDiag = (): DiagState => ({
  type: null,
  turns: [],
  history: [],
  pending: [],
  draft: '',
  consent: false,
  unsafe: false,
  busy: false,
  status: '',
  err: '',
  ctl: null,
});

export type Rvr = Record<string, 'yes' | 'no' | 'unk'>;

export const S = {
  devices: [] as Device[],
  current: 'H-03',
  plans: {} as Record<string, Plan[]>, // household -> plans
  nextNum: 1,
  myComuna: null as string | null,
  editId: null as string | null,
  focusId: null as string | null,
  offlineSim: false,
  backTo: null as string | null, // device id to return to from fixes
  fixCat: 'all' as Category,
  fixQuery: '',
  rvr: {} as Rvr,
  form: null as unknown as FormDraft,
  ai: blankAi(),
  diag: blankDiag(),
  authBusy: false,
  syncError: false,
  user: null as { uid: string; email: string | null } | null,
  acctMode: 'signup' as 'signup' | 'login',
  acctMsg: null as ['ok' | 'danger', string] | null,
  acctDelete: false,
};

// ---------------- re-rendering ----------------
let version = 0;
const listeners = new Set<() => void>();
export function commit() {
  version++;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
// Re-renders the calling screen after every commit().
export function useStore() {
  // The third argument is for the web build's server render, which has no store updates.
  useSyncExternalStore(subscribe, () => version, () => version);
  return S;
}

// ---------------- households ----------------
export const hhDevices = () => S.devices.filter((d) => d.household === S.current);
export const hhComuna = () => (S.current === 'MINE' ? S.myComuna || 'La Florida' : HOUSEHOLDS[S.current]);
export const isSample = () => S.current !== 'MINE';
export const signedIn = () => !!S.user;

// ---------------- form ----------------
export function formFor(d: Device | null): FormDraft {
  return {
    type: d ? d.type : 'phone',
    brand: d ? d.brand : '',
    model: d ? d.model : '',
    age: d && d.age != null ? String(d.age) : '',
    condition: d ? d.condition : 'unknown',
    data: d ? d.data : null,
    keep: d ? d.keep : null,
    inUse: d ? d.inUse : null,
    swollen: d ? (d.swollen ? true : null) : null,
    cause: d ? d.cause : '',
    comuna: d ? d.comuna : hhComuna(),
  };
}
export function resetForm() {
  S.form = formFor(S.editId ? S.devices.find((x) => x.id === S.editId) || null : null);
}
export function resetAi() {
  S.ai.ctl?.abort();
  S.ai = blankAi();
}

// ---------------- seed and storage ----------------
function seed() {
  S.devices = SAMPLE.map((r, i) => {
    const x = r[6] || {};
    const d: Device = {
      id: 'D-' + String(i + 1).padStart(4, '0'),
      household: r[0],
      type: r[1],
      brand: r[5],
      model: '',
      age: r[2],
      condition: r[3],
      data: r[4],
      keep: null,
      inUse: null,
      cause: '',
      swollen: !!x.swollen,
      comuna: HOUSEHOLDS[r[0]],
      route: x.route || null,
      dest: x.dest || null,
      wipe: blankWipe(),
      status: x.status || 'in_drawer',
      delivered_on: x.delivered_on || null,
      dup_of: null,
      dup: 'none',
      sample: true,
    };
    return d;
  });
  S.nextNum = S.devices.length + 1;
  // duplicate pair from the template's test case
  const a = S.devices.find((d) => d.id === 'D-0011')!;
  const b = S.devices.find((d) => d.id === 'D-0012')!;
  b.dup_of = a.id;
  b.dup = 'pending';
  S.plans = { 'H-03': [{ id: 'RV-MUES-TRA3', date: '2026-12-12', savedAt: '2026-11-21', where: 'sample' }] };
  S.devices.find((d) => d.id === 'D-0020')!.planId = 'RV-MUES-TRA3';
}
seed();
resetForm();

export function mineData(): DrawerData {
  const strip = (d: Device) => {
    const c = { ...d };
    delete c.pendingRemove;
    delete c.blockMsg;
    delete c.filter;
    return c;
  };
  return {
    devices: S.devices.filter((d) => d.household === 'MINE').map(strip),
    plans: (S.plans.MINE || []).map((p) => ({ id: p.id, date: p.date, savedAt: p.savedAt, where: p.where })),
    nextNum: S.nextNum,
    myComuna: S.myComuna || null,
  };
}

// Signed in: "Mi hogar" is saved to the user's Firestore account. Guest: it stays on this phone.
export function persistMine() {
  if (S.user && revive.configured) {
    revive.saveDrawer(mineData());
    return;
  }
  AsyncStorage.setItem('revive-mine', JSON.stringify(mineData())).catch(() => {});
}

function loadMine(data: DrawerData | null) {
  S.devices = S.devices.filter((d) => d.household !== 'MINE');
  const list = data && Array.isArray(data.devices) ? (data.devices as Partial<Device>[]) : [];
  list.forEach((d) =>
    S.devices.push(Object.assign({ household: 'MINE', wipe: blankWipe(), status: 'in_drawer', dup: 'none' }, d, { household: 'MINE' }) as Device),
  );
  S.plans.MINE = data && Array.isArray(data.plans) ? (data.plans as Plan[]) : [];
  S.myComuna = (data && (data.myComuna as string)) || null;
  S.nextNum = Math.max(S.nextNum, (data && (data.nextNum as number)) || 0, SAMPLE.length + 1);
}

// The guest drawer saved on this phone, loaded once at start.
AsyncStorage.getItem('revive-mine')
  .then((raw) => {
    if (S.user) return;
    const saved = raw ? JSON.parse(raw) : null;
    if (saved && Array.isArray(saved.devices)) {
      S.devices = S.devices.concat((saved.devices as Device[]).filter((d) => d.household === 'MINE'));
      if (saved.plans) S.plans.MINE = saved.plans;
      S.nextNum = Math.max(S.nextNum, saved.nextNum || 0);
      S.myComuna = saved.myComuna || (S.devices.find((d) => d.household === 'MINE') || ({} as Device)).comuna || null;
      commit();
    }
  })
  .catch(() => {});

revive.onAuth = async (user, cloud) => {
  S.user = user;
  if (user) {
    let local: DrawerData | null = null;
    try {
      local = JSON.parse((await AsyncStorage.getItem('revive-mine')) || 'null');
    } catch {}
    if (cloud) loadMine(cloud);
    else if (local && Array.isArray(local.devices) && local.devices.length) {
      // first sign-in: move the guest drawer into the account
      loadMine(local);
      persistMine();
    } else loadMine(null);
    AsyncStorage.removeItem('revive-mine').catch(() => {});
    S.current = 'MINE';
  } else {
    loadMine(null); // never leave the previous user's drawer on screen
    if (S.current === 'MINE') S.current = 'H-03';
  }
  S.authBusy = false;
  resetForm();
  commit();
};
revive.onSyncError = () => {
  S.syncError = true;
  commit();
};

// ---------------- device actions ----------------
export function setHousehold(h: string) {
  S.current = h;
  S.editId = null;
  resetForm();
  commit();
}

// Returns an error message, or null once the device is saved.
export function submitForm(L: (es: string, en: string) => string): string | null {
  const f = S.form;
  const ageRaw = f.age.trim();
  const age = ageRaw === '' ? null : Number(ageRaw);
  if (!f.comuna) return L('Elige tu comuna para que Revive sugiera destinos cercanos.', 'Choose your comuna so Revive can suggest nearby destinations.');
  if (age !== null && (!Number.isInteger(age) || age < 0 || age > 40))
    return L('La edad debe ser un número entero entre 0 y 40, o déjala vacía si no sabes.', 'Age must be a whole number from 0 to 40, or leave it empty if unsure.');
  const fields: Partial<Device> = {
    type: f.type,
    brand: f.brand.trim(),
    model: f.model.trim(),
    age,
    condition: f.condition,
    data: f.data,
    keep: f.keep,
    inUse: f.inUse,
    swollen: f.swollen === true,
    cause: f.cause.trim(),
    comuna: f.comuna,
  };
  if (S.current === 'MINE') S.myComuna = f.comuna;
  if (S.ai.applied) fields.ai = { summary: S.ai.applied.summary, at: iso(TODAY) };
  resetAi();
  let d: Device;
  if (S.editId) {
    d = S.devices.find((x) => x.id === S.editId)!;
    const condChanged = d.condition !== f.condition || d.swollen !== fields.swollen;
    Object.assign(d, fields);
    if (condChanged) {
      d.route = null;
      d.dest = null;
    }
    S.editId = null;
  } else {
    d = Object.assign(
      {
        id: 'D-' + String(S.nextNum++).padStart(4, '0'),
        household: S.current,
        route: null,
        dest: null,
        wipe: blankWipe(),
        status: 'in_drawer',
        delivered_on: null,
        dup_of: null,
        dup: 'none',
        sample: isSample(),
      },
      fields,
    ) as Device;
    const dup = findDup(d, S.devices);
    if (dup) {
      d.dup_of = dup.id;
      d.dup = 'pending';
    }
    S.devices.push(d);
  }
  S.focusId = d.id;
  resetForm();
  persistMine();
  commit();
  return null;
}

// Change something, save "Mi hogar" and re-render (the website's redraw()).
export function redraw() {
  persistMine();
  commit();
}

export const findDevice = (id: string) => S.devices.find((x) => x.id === id) || null;
