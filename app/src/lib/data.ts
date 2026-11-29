// Reference data and rules, copied from the website (public/index.html).
// Keep the two in step: a change here should match a change there.

import type { Lang, Translate } from '@/lib/i18n';

type Pair = [string, string];

// ---------------- dates ----------------
export const TODAY = (() => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
})();
export const iso = (d: Date) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const parseISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const fmtDate = (s: string | null | undefined) => {
  if (!s) return '—';
  const [y, m, d] = s.split('-');
  return d + '-' + m + '-' + y;
};
export const fmtLong = (s: string | null | undefined, lang: Lang) => {
  if (!s) return '—';
  return parseISO(s).toLocaleDateString(lang === 'es' ? 'es-CL' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};
export const daysSince = (s: string) => Math.round((TODAY.getTime() - parseISO(s).getTime()) / 86400000);
export const fmtKg = (n: number, lang: Lang) =>
  n.toLocaleString(lang === 'es' ? 'es-CL' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' kg';

// ---------------- reference data ----------------
export type DeviceType =
  | 'phone'
  | 'tablet'
  | 'laptop'
  | 'desktop'
  | 'monitor'
  | 'small_appliance'
  | 'cable_charger'
  | 'battery_pack'
  | 'other';

export const TYPES: Record<DeviceType, Pair> = {
  phone: ['Celular', 'Smartphone'],
  tablet: ['Tablet', 'Tablet'],
  laptop: ['Notebook', 'Laptop'],
  desktop: ['Computador de escritorio', 'Desktop computer'],
  monitor: ['Monitor', 'Monitor'],
  small_appliance: ['Pequeño electrodoméstico', 'Small appliance'],
  cable_charger: ['Cable o cargador', 'Cable / charger'],
  battery_pack: ['Batería externa', 'Battery pack'],
  other: ['Otro', 'Other'],
};
// Typical weights in kg: team estimates, to be replaced with a cited table.
export const WEIGHT: Record<DeviceType, number | null> = {
  phone: 0.18,
  tablet: 0.5,
  laptop: 2.0,
  desktop: 8.0,
  monitor: 4.5,
  small_appliance: 2.5,
  cable_charger: 0.1,
  battery_pack: 0.25,
  other: null,
};
export const DATA_TYPES: DeviceType[] = ['phone', 'tablet', 'laptop', 'desktop'];

export type Condition = 'works' | 'partly_works' | 'dead' | 'unknown';
export const CONDS: Record<Condition, [string, string, string, string]> = {
  works: ['Funciona', 'Works', 'Funciona bien, pero no se usa.', 'Fully functional but unused.'],
  partly_works: ['Funciona a medias', 'Partially works', 'Algunas funciones o piezas fallan.', "Some features or parts don't work."],
  dead: ['No funciona', 'Dead', 'No enciende ni funciona.', "Doesn't function."],
  unknown: ['No sé', 'Unknown', 'No estoy seguro si funciona.', 'Not sure whether it works.'],
};

export type Route = 'repair' | 'give_away' | 'recycle' | 'needs_info';
export const ROUTES: Record<Route, Pair> = {
  repair: ['Reparar', 'Repair'],
  give_away: ['Regalar / donar', 'Give away / donate'],
  recycle: ['Reciclar', 'Recycle'],
  needs_info: ['Falta información', 'Needs more info'],
};

export type Status = 'in_drawer' | 'planned' | 'delivered';
export const STATUS: Record<Status, Pair> = {
  in_drawer: ['En el cajón', 'In drawer'],
  planned: ['Plan guardado', 'Plan saved'],
  delivered: ['Entregado', 'Delivered'],
};
export const COMUNAS = ['Santiago', 'La Florida', 'San Bernardo'];

export type Service = 'repair' | 'refurbish' | 'donate' | 'recycle' | 'battery';
export const SERVICES: Record<Service, Pair> = {
  repair: ['Repara', 'Repairs'],
  refurbish: ['Reacondiciona', 'Refurbishes'],
  donate: ['Recibe donaciones', 'Takes donations'],
  recycle: ['Recicla', 'Recycles'],
  battery: ['Punto de pilas y baterías', 'Battery point'],
};
export const SERVICE_ROUTE: Record<Service, Route> = {
  repair: 'repair',
  refurbish: 'give_away',
  donate: 'give_away',
  recycle: 'recycle',
  battery: 'recycle',
};
type Goes = 'refurbish' | 'reuse' | 'recycler' | 'unknown' | 'repaired';
export const GOES: Record<Goes, Pair> = {
  refurbish: ['Reacondicionado y reutilizado', 'Refurbished and reused'],
  reuse: ['Reutilizado por otra persona', 'Reused by someone else'],
  recycler: ['Enviado a un reciclador', 'Sent to a recycler'],
  unknown: ['Desconocido', 'Unknown'],
  repaired: ['Vuelve a ti reparado', 'Comes back to you repaired'],
};

export const ALL = Object.keys(TYPES) as DeviceType[];
const notBattery = ALL.filter((t) => t !== 'battery_pack');

export type Dest = {
  id: string;
  name: string;
  area: Pair;
  comuna: string;
  service: Service;
  types: DeviceType[];
  verified: string;
  goes: Goes;
};
export const DESTS: Dest[] = [
  { id: 'DST-01', name: 'Taller Ejemplo Centro', area: ['Sector centro', 'City centre area'], comuna: 'Santiago', service: 'repair', types: ['phone', 'tablet', 'laptop'], verified: '2026-11-10', goes: 'repaired' },
  { id: 'DST-02', name: 'Taller Ejemplo Vicuña Mackenna', area: ['Cerca de Vicuña Mackenna', 'Near Vicuña Mackenna'], comuna: 'La Florida', service: 'repair', types: ['phone', 'tablet'], verified: '2026-10-30', goes: 'repaired' },
  { id: 'DST-03', name: 'Taller Ejemplo Plaza', area: ['Cerca de la plaza', 'Near the main square'], comuna: 'San Bernardo', service: 'repair', types: ['phone', 'laptop', 'desktop', 'monitor'], verified: '2026-11-02', goes: 'repaired' },
  { id: 'DST-04', name: 'Servicio Técnico Ejemplo Electro', area: ['Sector oriente', 'East area'], comuna: 'La Florida', service: 'repair', types: ['small_appliance', 'laptop'], verified: '2026-07-11', goes: 'repaired' },
  { id: 'DST-05', name: 'Reacondicionador Ejemplo A', area: ['Sector poniente', 'West area'], comuna: 'Santiago', service: 'refurbish', types: ['laptop', 'desktop', 'monitor', 'tablet'], verified: '2026-11-15', goes: 'refurbish' },
  { id: 'DST-06', name: 'Junta de Vecinos Ejemplo', area: ['Sede vecinal', 'Community hall'], comuna: 'La Florida', service: 'donate', types: ['phone', 'tablet', 'laptop', 'small_appliance', 'monitor'], verified: '2026-11-20', goes: 'reuse' },
  { id: 'DST-07', name: 'Escuela Ejemplo (donaciones)', area: ['Sector sur', 'South area'], comuna: 'San Bernardo', service: 'donate', types: ['laptop', 'tablet', 'desktop', 'monitor'], verified: '2026-10-05', goes: 'reuse' },
  { id: 'DST-08', name: 'Punto Limpio Ejemplo Norte', area: ['Sector norte', 'North area'], comuna: 'Santiago', service: 'recycle', types: notBattery, verified: '2026-11-01', goes: 'recycler' },
  { id: 'DST-09', name: 'Punto Limpio Ejemplo Sur', area: ['Sector sur', 'South area'], comuna: 'La Florida', service: 'recycle', types: notBattery, verified: '2026-11-12', goes: 'recycler' },
  { id: 'DST-10', name: 'Punto Limpio Ejemplo', area: ['Sector centro', 'Centre area'], comuna: 'San Bernardo', service: 'recycle', types: notBattery, verified: '2026-09-25', goes: 'recycler' },
  { id: 'DST-11', name: 'Contenedor Ejemplo en tienda grande', area: ['Centro comercial', 'Shopping centre'], comuna: 'La Florida', service: 'recycle', types: ['phone', 'tablet', 'cable_charger'], verified: '2026-11-18', goes: 'unknown' },
  { id: 'DST-12', name: 'Contenedor Ejemplo en tienda', area: ['Calle comercial', 'Shopping street'], comuna: 'Santiago', service: 'recycle', types: ['phone', 'cable_charger', 'small_appliance'], verified: '2026-06-01', goes: 'unknown' },
  { id: 'DST-13', name: 'Punto de Pilas Ejemplo Centro', area: ['Sector centro', 'Centre area'], comuna: 'Santiago', service: 'battery', types: ['battery_pack', 'phone', 'cable_charger'], verified: '2026-11-05', goes: 'recycler' },
  { id: 'DST-14', name: 'Punto de Pilas Ejemplo Sur', area: ['Sector sur', 'South area'], comuna: 'La Florida', service: 'battery', types: ['battery_pack', 'phone'], verified: '2026-11-21', goes: 'recycler' },
  { id: 'DST-15', name: 'Reacondicionador Ejemplo B', area: ['Sector norte', 'North area'], comuna: 'San Bernardo', service: 'refurbish', types: ['phone', 'laptop', 'tablet'], verified: '2026-10-28', goes: 'refurbish' },
];

export const CAMPAIGNS: { id: string; date: string; comuna: string; name: Pair }[] = [
  { id: 'CMP-1', date: '2026-11-14', comuna: 'Santiago', name: ['Campaña puerta a puerta (ejemplo)', 'Door-to-door campaign (sample)'] },
  { id: 'CMP-2', date: '2026-12-12', comuna: 'La Florida', name: ['Campaña puerta a puerta (ejemplo)', 'Door-to-door campaign (sample)'] },
  { id: 'CMP-3', date: '2026-12-19', comuna: 'Santiago', name: ['Recolección en tu cuadra (ejemplo)', 'Street collection day (sample)'] },
  { id: 'CMP-4', date: '2027-01-09', comuna: 'San Bernardo', name: ['Campaña puerta a puerta (ejemplo)', 'Door-to-door campaign (sample)'] },
];
export const HOUSEHOLDS: Record<string, string> = {
  'H-01': 'Santiago',
  'H-02': 'Santiago',
  'H-03': 'La Florida',
  'H-04': 'La Florida',
  'H-05': 'San Bernardo',
  'H-06': 'San Bernardo',
};

type Extra = { swollen?: boolean; status?: Status; route?: Route; dest?: string; delivered_on?: string };
// [household, type, age, condition, holds_data, brand, extra]
export const SAMPLE: [string, DeviceType, number | null, Condition, boolean | null, string, Extra?][] = [
  ['H-01', 'phone', 5, 'dead', true, 'Marca A'], ['H-01', 'phone', 2, 'works', true, 'Marca B'], ['H-01', 'cable_charger', 3, 'works', false, ''], ['H-01', 'laptop', 8, 'partly_works', true, 'Marca C'],
  ['H-01', 'monitor', 6, 'works', false, 'Marca D'], ['H-01', 'battery_pack', 4, 'dead', false, '', { swollen: true }], ['H-01', 'small_appliance', 10, 'dead', false, ''],
  ['H-02', 'tablet', 6, 'partly_works', true, 'Marca A'], ['H-02', 'cable_charger', 1, 'works', false, ''], ['H-02', 'desktop', 9, 'dead', true, 'Marca E'],
  ['H-02', 'phone', 3, 'unknown', true, 'Marca B'], ['H-02', 'phone', 3, 'works', true, 'Marca B'], ['H-02', 'other', null, 'unknown', null, ''],
  ['H-03', 'laptop', 4, 'works', true, 'Marca C', { status: 'in_drawer' }], ['H-03', 'phone', null, 'unknown', null, ''], ['H-03', 'tablet', 5, 'partly_works', true, 'Marca A'],
  ['H-03', 'phone', 7, 'dead', true, 'Marca B'], ['H-03', 'cable_charger', 2, 'works', false, '', { route: 'recycle', dest: 'DST-11', status: 'delivered', delivered_on: '2026-11-20' }],
  ['H-03', 'small_appliance', 3, 'partly_works', false, 'Marca F'], ['H-03', 'monitor', 7, 'works', false, 'Marca D', { dest: 'DST-06', status: 'planned' }],
  ['H-04', 'phone', 4, 'partly_works', true, 'Marca A'], ['H-04', 'laptop', 6, 'dead', true, 'Marca C'], ['H-04', 'cable_charger', 5, 'works', false, ''], ['H-04', 'cable_charger', 2, 'works', false, ''],
  ['H-04', 'small_appliance', 2, 'works', false, 'Marca F'], ['H-04', 'battery_pack', 3, 'works', false, ''],
  ['H-05', 'laptop', 3, 'works', true, 'Marca E'], ['H-05', 'phone', 6, 'dead', true, 'Marca B'], ['H-05', 'phone', 4, 'works', true, 'Marca A'], ['H-05', 'tablet', 2, 'works', true, 'Marca A'],
  ['H-05', 'desktop', 7, 'partly_works', true, 'Marca E'], ['H-05', 'monitor', 10, 'dead', false, 'Marca D'], ['H-05', 'cable_charger', 4, 'works', false, ''],
  ['H-06', 'phone', 1, 'partly_works', true, 'Marca B'], ['H-06', 'laptop', 9, 'partly_works', true, 'Marca C'], ['H-06', 'small_appliance', 5, 'dead', false, 'Marca F'],
  ['H-06', 'cable_charger', null, 'unknown', null, ''], ['H-06', 'tablet', 4, 'dead', true, 'Marca A'], ['H-06', 'phone', 8, 'dead', true, 'Marca A'], ['H-06', 'other', 5, 'works', null, ''],
];

// ---------------- devices ----------------
export type Wipe = { backup: boolean; signout: boolean; sim: boolean; reset: boolean; confirm: boolean };
export type Repairable = 'likely' | 'maybe' | 'unlikely' | 'unknown';

export type Device = {
  id: string;
  household: string;
  type: DeviceType;
  brand: string;
  model: string;
  age: number | null;
  condition: Condition;
  data: boolean | null;
  keep: boolean | null;
  inUse: boolean | null;
  cause: string;
  swollen: boolean;
  comuna: string;
  route: Route | null;
  dest: string | null;
  wipe: Wipe;
  status: Status;
  delivered_on: string | null;
  dup_of: string | null;
  dup: 'none' | 'pending' | 'confirmed_distinct' | 'dismissed_dup';
  sample: boolean;
  planId?: string | null;
  ai?: { summary: string; at: string; repairable?: Repairable };
  // Screen-only state, never saved.
  pendingRemove?: boolean;
  blockMsg?: string | null;
  filter?: { comuna: string; service: string };
};

export type Plan = { id: string; date: string; savedAt: string; where: 'local' | 'shared' | 'sample'; confirmDel?: boolean };

export const blankWipe = (): Wipe => ({ backup: false, signout: false, sim: false, reset: false, confirm: false });

// ---------------- triage ----------------
export function suggest(d: Device): Route {
  if (d.swollen) return 'recycle';
  if (d.condition === 'works') return 'give_away';
  if (d.condition === 'partly_works') return 'repair';
  if (d.condition === 'dead') return 'recycle';
  return 'needs_info';
}
export const routeOf = (d: Device): Route => d.route || suggest(d);
export const needsWipe = (d: Device) => d.data === true || (d.data === null && DATA_TYPES.includes(d.type));
export const wipeDone = (d: Device) => Object.values(d.wipe).every(Boolean);

export function reason(d: Device, L: Translate) {
  const s = suggest(d);
  const age = d.age == null ? L('edad desconocida', 'unknown age') : d.age + L(' años', ' years');
  if (d.swollen)
    return L(
      'Tiene una batería hinchada o dañada. Por seguridad no se repara en casa ni se regala: va a un punto de pilas.',
      'It has a swollen or damaged battery. For safety it is not repaired at home or given away: it goes to a battery point.',
    );
  if (s === 'give_away')
    return L(
      'Funciona (' + age + '), así que otra persona podría usarlo. Regalarlo o donarlo lo mantiene en uso.',
      'It works (' + age + '), so someone else could use it. Giving it away keeps it in use.',
    );
  if (s === 'repair')
    return L(
      'Funciona a medias. Muchas fallas parciales (pantalla, batería, puerto, teclado) se pueden reparar. Vale la pena consultar antes de reciclar.',
      'It partially works. Many partial faults (screen, battery, port, keyboard) can be repaired. Worth asking before recycling.',
    );
  if (s === 'recycle')
    return L(
      'No funciona. Si nadie puede repararlo, lo mejor es llevarlo a un punto de reciclaje formal. Un técnico aún podría recuperar piezas.',
      "It doesn't work. If nobody can repair it, the best option is a formal recycling point. A repairer might still recover parts.",
    );
  return L(
    'No sabemos si funciona. Responde una pregunta y Revive te sugiere un camino.',
    "We don't know whether it works. Answer one question and Revive will suggest a route.",
  );
}

export function altNotes(d: Device, L: Translate): [Route, string][] {
  const s = suggest(d);
  const n: [Route, string][] = [];
  if (s === 'give_away') {
    n.push(['repair', L('No hace falta por ahora.', 'Not needed right now.')]);
    n.push(['recycle', L('No es lo preferible mientras funcione.', 'Not preferred while it works.')]);
  }
  if (s === 'repair') {
    n.push(['give_away', L('Posible si alguien lo quiere tal como está.', 'Possible if someone wants it as it is.')]);
    n.push(['recycle', L('Si la reparación no conviene.', "If repair isn't worth it.")]);
  }
  if (s === 'recycle' && !d.swollen) {
    n.push(['repair', L('Un técnico podría revisarlo o usar sus piezas.', 'A repairer might check it or use its parts.')]);
  }
  return n;
}

export function findDup(d: Device, devices: Device[]) {
  if (d.age == null) return null;
  return (
    devices.find(
      (o) => o !== d && o.household === d.household && o.type === d.type && o.age === d.age && o.dup !== 'dismissed_dup',
    ) || null
  );
}

export const catOf = (t: DeviceType): Category =>
  (
    {
      phone: 'phones',
      tablet: 'tablets',
      laptop: 'laptops',
      desktop: 'computers',
      monitor: 'computers',
      small_appliance: 'appliances',
      cable_charger: 'accessories',
      battery_pack: 'accessories',
    } as Partial<Record<DeviceType, Category>>
  )[t] || 'all';

// Destinations that take this device on this route (a swollen battery only goes to a battery point).
export const destsFor = (d: Device, r: Route) =>
  DESTS.filter((x) => (d.swollen ? x.service === 'battery' : SERVICE_ROUTE[x.service] === r) && x.types.includes(d.type));

// ---------------- AI check ----------------
export const REPAIRABLE: Record<Repairable, Pair> = {
  likely: ['Probablemente reparable', 'Likely repairable'],
  maybe: ['Quizás reparable', 'Maybe repairable'],
  unlikely: ['Difícil de reparar', 'Unlikely to be repairable'],
  unknown: ['Reparabilidad incierta', 'Repairability unclear'],
};

// ---------------- common fixes ----------------
export type Category = 'all' | 'phones' | 'laptops' | 'tablets' | 'computers' | 'appliances' | 'accessories';
export const CATS: Record<Category, Pair> = {
  all: ['Todo', 'All'],
  phones: ['Celulares', 'Smartphones'],
  laptops: ['Notebooks', 'Laptops'],
  tablets: ['Tablets', 'Tablets'],
  computers: ['Computadores', 'Computers'],
  appliances: ['Pequeños electrodomésticos', 'Small appliances'],
  accessories: ['Accesorios', 'Accessories'],
};
type Diff = 'basic' | 'intermediate' | 'specialist';
export const DIFF: Record<Diff, [string, string, Route]> = {
  basic: ['Básico', 'Basic', 'give_away'],
  intermediate: ['Intermedio', 'Intermediate', 'repair'],
  specialist: ['Especialista', 'Specialist', 'recycle'],
};
export type Guide = { cat: Category[]; t: Pair; sym: Pair; cause: Pair; fix: Pair; diff: Diff; safe: Pair; comp: string };
export const GUIDES: Guide[] = [
  { cat: ['phones', 'tablets'], t: ['Pantalla rota', 'Cracked screen'], sym: ['Grietas visibles, el táctil falla, manchas o líneas en la imagen.', 'Visible cracks, touch problems, spots or lines on the display.'], cause: ['Caídas o golpes.', 'Drops or knocks.'], fix: ['Cambio de pantalla por un técnico calificado.', 'Screen replacement by a qualified repairer.'], diff: 'intermediate', safe: ['Reparación profesional recomendada.', 'Professional repair recommended.'], comp: 'screen pantalla display' },
  { cat: ['phones', 'tablets', 'laptops'], t: ['Batería degradada', 'Battery degradation'], sym: ['Se descarga rápido, se apaga de golpe, dura mucho menos que antes.', 'Drains fast, shuts down suddenly, lasts much less than before.'], cause: ['Desgaste normal por ciclos de carga.', 'Normal wear from charge cycles.'], fix: ['Diagnóstico y cambio de batería.', 'Battery diagnosis and replacement.'], diff: 'intermediate', safe: ['Reparación profesional. Si está hinchada, no la uses: llévala a un punto de pilas.', 'Professional repair. If it is swollen, stop using it: take it to a battery point.'], comp: 'battery bateria batería' },
  { cat: ['phones', 'tablets'], t: ['Puerto de carga', 'Charging port'], sym: ['Conexión suelta, carga solo a ratos o en cierta posición.', 'Loose connection, charges only sometimes or at a certain angle.'], cause: ['Pelusa o suciedad, desgaste del conector.', 'Lint or dirt, connector wear.'], fix: ['Revisión profesional, limpieza o cambio del puerto.', 'Professional inspection, cleaning or port replacement.'], diff: 'basic', safe: ['Se recomienda diagnóstico. No metas objetos metálicos.', "Diagnosis recommended. Don't insert metal objects."], comp: 'port puerto usb charging carga' },
  { cat: ['laptops'], t: ['Teclado que falla', 'Laptop keyboard failure'], sym: ['Teclas que no responden o se quedan pegadas.', "Keys that don't respond or stick."], cause: ['Líquidos, polvo, desgaste.', 'Spills, dust, wear.'], fix: ['Limpieza, cambio de teclas o del teclado completo.', 'Cleaning, key replacement or full keyboard replacement.'], diff: 'basic', safe: ['Suele ser reparable. Apágalo antes de limpiar.', 'Often repairable. Switch it off before cleaning.'], comp: 'keyboard teclado keys teclas' },
  { cat: ['laptops', 'computers'], t: ['Problemas de placa madre', 'Motherboard problems'], sym: ['No enciende, se apaga al azar, fallas de hardware.', "Won't power on, random shutdowns, hardware faults."], cause: ['Componentes dañados, golpes de corriente, líquidos.', 'Damaged components, power surges, spills.'], fix: ['Diagnóstico especializado y reparación a nivel de componentes.', 'Specialist diagnosis and component-level repair.'], diff: 'specialist', safe: ['Solo un especialista. Si no conviene, sus piezas aún pueden servir.', 'Specialist only. If not worth it, its parts may still be useful.'], comp: 'motherboard placa board power encendido' },
  { cat: ['laptops', 'computers'], t: ['Lento o sin espacio', 'Slow or out of storage'], sym: ['Tarda mucho en encender o abrir programas.', 'Takes ages to start or open programs.'], cause: ['Disco lleno o antiguo, poca memoria.', 'Full or old drive, little memory.'], fix: ['Limpieza de archivos, cambio a disco SSD o más memoria RAM.', 'Clearing files, SSD upgrade or more RAM.'], diff: 'basic', safe: ['Haz un respaldo antes.', 'Back up first.'], comp: 'ssd disk disco ram memoria slow lento' },
  { cat: ['appliances'], t: ['No enciende', "Won't turn on"], sym: ['Sin luz ni respuesta al enchufarlo.', 'No light or response when plugged in.'], cause: ['Cable, interruptor o fusible dañado.', 'Damaged cable, switch or fuse.'], fix: ['Revisión del cable y el interruptor por un servicio técnico.', 'Cable and switch check by a repair service.'], diff: 'intermediate', safe: ['Electricidad de red: no lo abras tú. Si huele a quemado, no lo uses.', "Mains electricity: don't open it yourself. If it smells burnt, stop using it."], comp: 'power cable enchufe plug' },
  { cat: ['accessories'], t: ['Cable o cargador dañado', 'Damaged cable or charger'], sym: ['Cable pelado, carga intermitente, cargador muy caliente.', 'Frayed cable, intermittent charging, charger gets very hot.'], cause: ['Doblado constante, tirones.', 'Repeated bending, pulling.'], fix: ['Normalmente se reemplaza; el viejo va a reciclaje.', 'Usually replaced; the old one goes to recycling.'], diff: 'basic', safe: ['No uses un cargador dañado o muy caliente.', "Don't use a damaged or very hot charger."], comp: 'cable charger cargador' },
  { cat: ['phones', 'tablets', 'laptops'], t: ['Daño por agua', 'Water damage'], sym: ['Se mojó y ahora falla, manchas bajo la pantalla, corrosión.', 'Got wet and now fails, marks under the screen, corrosion.'], cause: ['Líquidos o humedad.', 'Liquids or humidity.'], fix: ['Apágalo y llévalo pronto a diagnóstico; limpieza interna.', 'Switch it off and get it diagnosed soon; internal cleaning.'], diff: 'specialist', safe: ['No lo cargues mientras esté mojado.', "Don't charge it while wet."], comp: 'water agua liquid' },
];
