// App state and actions, ported from the website's page script (public/index.html).
// Like the website, the state is one mutable object: an action changes it, then
// calls commit() so every screen re-renders.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { ChatMessage, Observation } from '@/lib/api';
import {
  blankWipe,
  findDup,
  iso,
  needsWipe,
  TODAY,
  wipeDone,
  type Category,
  type Condition,
  type Device,
  type DeviceType,
} from '@/lib/data';
import { revive, type DrawerData, type User } from '@/lib/backend';
import type { IssueReport } from '@/lib/reports';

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
// Buttons Revo AI can attach to a reply (lib/diagnose.ts reads them from tags at
// the end of the reply). Nothing happens until the person taps one.
export type DeviceSpec = Pick<Device, 'type' | 'brand' | 'model' | 'age' | 'condition' | 'swollen' | 'cause'> & { summary: string };
export type ChatAction = { kind: 'add_device'; device: DeviceSpec } | { kind: 'open_fixes' } | { kind: 'open_market' };

export type Turn =
  | { role: 'user'; text: string; images: string[]; obs: Observation | null }
  // addedId: the drawer device made from this reply's "Add to My Drawer".
  // report: the anonymous fault report in this reply (lib/reports.ts); reportSent once it's sent.
  | { role: 'assistant'; text: string; actions?: ChatAction[]; addedId?: string; report?: IssueReport; reportSent?: boolean };

export type DiagState = {
  type: DeviceType | null;
  // Random id for this chat's anonymous fault report; linked to nothing else.
  session: string;
  // A fault report from this chat has been sent (at most one per chat).
  reported: boolean;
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

// A random id (UUID v4 format), not tied to the person or the phone.
export const newSession = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

export const blankDiag = (): DiagState => ({
  type: null,
  session: newSession(),
  reported: false,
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
  nextNum: 1,
  myComuna: null as string | null,
  editId: null as string | null,
  focusId: null as string | null,
  backTo: null as string | null, // device id to return to from fixes
  fixCat: 'all' as Category,
  fixQuery: '',
  rvr: {} as Rvr,
  form: null as unknown as FormDraft,
  ai: blankAi(),
  diag: blankDiag(),
  // Share anonymous fault reports: on by default; 'no' once the person turns it off
  // (in the chat or Settings > Privacy; lib/reports.ts keeps the choice).
  shareIssues: 'yes' as 'yes' | 'no',
  authBusy: false,
  syncError: false,
  user: null as User | null,
  acctMsg: null as ['ok' | 'danger', string] | null,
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

// ---------------- your drawer ----------------
// One drawer per person: your devices and your comuna.
export const myDevices = () => S.devices;
export const homeComuna = () => S.myComuna || 'La Florida';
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
    comuna: d ? d.comuna : homeComuna(),
  };
}
export function resetForm() {
  S.form = formFor(S.editId ? S.devices.find((x) => x.id === S.editId) || null : null);
}
export function resetAi() {
  S.ai.ctl?.abort();
  S.ai = blankAi();
}

// ---------------- storage ----------------
resetForm();

export function mineData(): DrawerData {
  const strip = (d: Device) => {
    const c = { ...d };
    delete c.pendingRemove;
    delete c.blockMsg;
    delete c.filter;
    delete (c as Partial<Device> & { planId?: unknown }).planId;
    return c;
  };
  return {
    devices: S.devices.filter((d) => d.household === 'MINE').map(strip),
    nextNum: S.nextNum,
    myComuna: S.myComuna || null,
  };
}

// Signed in: your drawer is saved to your Supabase account. Guest: it stays on this phone.
export function persistMine() {
  if (S.user && revive.configured) {
    revive.saveDrawer(mineData());
    return;
  }
  AsyncStorage.setItem('revive-mine', JSON.stringify(mineData())).catch(() => {});
}

// Drawers saved before plans were removed can have devices marked 'planned'
// with a planId: those go back to the drawer.
function fromSaved(d: Device): Device {
  const x = d as Device & { planId?: unknown; status: string };
  delete x.planId;
  if (x.status !== 'delivered') x.status = 'in_drawer';
  return x;
}

function loadMine(data: DrawerData | null) {
  S.devices = S.devices.filter((d) => d.household !== 'MINE');
  const list = data && Array.isArray(data.devices) ? (data.devices as Partial<Device>[]) : [];
  list.forEach((d) =>
    S.devices.push(fromSaved(Object.assign({ household: 'MINE', wipe: blankWipe(), status: 'in_drawer', dup: 'none' }, d, { household: 'MINE' }) as Device)),
  );
  S.myComuna = (data && (data.myComuna as string)) || null;
  S.nextNum = Math.max(1, (data && (data.nextNum as number)) || 0);
}

// The guest drawer saved on this phone, loaded once at start.
AsyncStorage.getItem('revive-mine')
  .then((raw) => {
    if (S.user) return;
    const saved = raw ? JSON.parse(raw) : null;
    if (saved && Array.isArray(saved.devices)) {
      S.devices = S.devices.concat((saved.devices as Device[]).filter((d) => d.household === 'MINE').map(fromSaved));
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
  } else {
    loadMine(null); // never leave the previous user's drawer on screen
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
  S.myComuna = f.comuna;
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
    d = newDevice(fields);
  }
  S.focusId = d.id;
  resetForm();
  persistMine();
  commit();
  return null;
}

// A new device in your drawer, from the form or from Revo AI in the chat. The caller saves.
function newDevice(fields: Partial<Device>): Device {
  const d = Object.assign(
    {
      id: 'D-' + String(S.nextNum++).padStart(4, '0'),
      household: 'MINE',
      route: null,
      dest: null,
      wipe: blankWipe(),
      status: 'in_drawer',
      delivered_on: null,
      dup_of: null,
      dup: 'none',
      sample: false,
    },
    fields,
  ) as Device;
  const dup = findDup(d, S.devices);
  if (dup) {
    d.dup_of = dup.id;
    d.dup = 'pending';
  }
  S.devices.push(d);
  return d;
}

// "Add to My Drawer" under a Revo AI reply. Questions the chat didn't cover stay
// unanswered, so the device card asks them like it does for any new device.
export function addFromChat(spec: DeviceSpec): Device {
  const d = newDevice({
    type: spec.type,
    brand: spec.brand,
    model: spec.model,
    age: spec.age,
    condition: spec.condition,
    data: null,
    keep: null,
    inUse: null,
    swollen: spec.swollen,
    cause: spec.cause,
    comuna: homeComuna(),
    ...(spec.summary ? { ai: { summary: spec.summary, at: iso(TODAY) } } : {}),
  });
  S.myComuna = S.myComuna || d.comuna;
  persistMine();
  commit();
  return d;
}

// "Mark delivered" on a device card. It needs a destination and, for devices that can
// hold data, a finished wipe checklist; otherwise the card shows why (blockMsg).
// Returns true once the device is marked.
export function markDelivered(d: Device, L: (es: string, en: string) => string) {
  if (needsWipe(d) && !wipeDone(d)) {
    d.blockMsg = L('No se puede marcar como entregado: primero completa la lista de borrado de datos de este aparato.', "Can't mark as delivered: first complete this device's data-wipe checklist.");
  } else if (!d.dest) {
    d.blockMsg = L('Elige un destino antes de marcarlo como entregado.', 'Choose a destination before marking it as delivered.');
  } else {
    d.blockMsg = null;
    d.status = 'delivered';
    d.delivered_on = iso(TODAY);
    persistMine();
  }
  commit();
  return d.status === 'delivered';
}

// Change something, save the drawer and re-render (the website's redraw()).
export function redraw() {
  persistMine();
  commit();
}

export const findDevice = (id: string) => S.devices.find((x) => x.id === id) || null;
