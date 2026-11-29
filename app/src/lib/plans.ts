// Saved handover plans. Port of the website's "plan storage" section.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';

import { iso, TODAY, type Device, type Plan } from '@/lib/data';
import { revive } from '@/lib/firebase';
import { commit, hhComuna, hhDevices, isSample, persistMine, S } from '@/lib/store';

// Firestore plans, only when Firebase is set up (like the website's getDb()).
const getDb = () => (revive.configured ? revive.db : null);

function newPlanId() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 8; i++) s += A[Math.floor(Math.random() * A.length)];
  return 'RV-' + s.slice(0, 4) + '-' + s.slice(4);
}

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]);

function planDoc(id: string, date: string) {
  return {
    planId: id,
    comuna: hhComuna(),
    date,
    savedAt: iso(TODAY),
    sample: isSample(),
    household: S.current === 'MINE' ? 'MINE' : S.current,
    devices: hhDevices().map((d) => ({
      id: d.id,
      type: d.type,
      brand: d.brand,
      model: d.model,
      age: d.age,
      condition: d.condition,
      data: d.data,
      swollen: d.swollen,
      comuna: d.comuna,
      route: d.route,
      dest: d.dest,
      wipe: d.wipe,
      status: d.status,
      delivered_on: d.delivered_on,
    })),
  };
}

async function online() {
  try {
    const s = await Network.getNetworkStateAsync();
    return s.isConnected !== false;
  } catch {
    return true;
  }
}

export type SaveResult = { kind: 'saved'; plan: Plan } | { kind: 'no_date' } | { kind: 'offline' } | { kind: 'server' };

export async function savePlan(date: string): Promise<SaveResult> {
  if (!date) return { kind: 'no_date' };
  if (S.offlineSim || !(await online())) return { kind: 'offline' };
  const id = newPlanId();
  const doc = planDoc(id, date);
  let where: Plan['where'] = 'local';
  const db = getDb();
  if (db) {
    try {
      await withTimeout(db.doc('plans/' + id).set(doc), 10000);
      where = 'shared';
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code !== 'invalid_argument' && code !== 'not_granted') return { kind: 'server' };
    }
  }
  AsyncStorage.setItem('revive-plan-' + id, JSON.stringify(doc)).catch(() => {});
  hhDevices().forEach((d) => {
    if (d.dest && d.status === 'in_drawer') {
      d.status = 'planned';
      d.planId = id;
    }
  });
  const p: Plan = { id, date, savedAt: iso(TODAY), where };
  (S.plans[S.current] = S.plans[S.current] || []).push(p);
  persistMine();
  commit();
  return { kind: 'saved', plan: p };
}

export type OpenResult = 'bad_id' | 'not_found' | 'opened';

export async function openPlan(raw: string): Promise<OpenResult> {
  const id = (raw || '').trim().toUpperCase();
  if (!/^RV-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(id)) return 'bad_id';
  let doc: { devices: Device[]; comuna: string; date: string; savedAt: string; sample?: boolean } | null = null;
  const db = getDb();
  if (db) {
    try {
      const s = await withTimeout(db.doc('plans/' + id).get(), 10000);
      if (s.exists) doc = s.data() as unknown as typeof doc;
    } catch {}
  }
  if (!doc) {
    try {
      doc = JSON.parse((await AsyncStorage.getItem('revive-plan-' + id)) || 'null');
    } catch {}
  }
  if (!doc) return 'not_found';
  S.devices = S.devices.filter((d) => d.household !== 'MINE');
  doc.devices.forEach((x) =>
    S.devices.push({
      household: 'MINE',
      keep: null,
      inUse: null,
      cause: '',
      dup_of: null,
      dup: 'none',
      sample: !!doc!.sample,
      planId: id,
      ...JSON.parse(JSON.stringify(x)),
    }),
  );
  S.myComuna = doc.comuna;
  S.plans.MINE = [{ id, date: doc.date, savedAt: doc.savedAt, where: 'shared' }];
  S.current = 'MINE';
  persistMine();
  commit();
  return 'opened';
}

export async function deletePlan(id: string) {
  const db = getDb();
  if (db) {
    try {
      await withTimeout(db.doc('plans/' + id).delete(), 10000);
    } catch {}
  }
  AsyncStorage.removeItem('revive-plan-' + id).catch(() => {});
  S.plans[S.current] = (S.plans[S.current] || []).filter((p) => p.id !== id);
  hhDevices().forEach((d) => {
    if (d.planId === id && d.status === 'planned') {
      d.status = 'in_drawer';
      d.planId = null;
    }
  });
  persistMine();
  commit();
}

// After rescheduling, update the copy on the server (shared plans only).
export async function updateRemote(p: Plan) {
  if (p.where !== 'shared') return;
  const db = getDb();
  if (!db) return;
  try {
    await withTimeout(db.doc('plans/' + p.id).set(planDoc(p.id, p.date)), 10000);
  } catch {}
}
