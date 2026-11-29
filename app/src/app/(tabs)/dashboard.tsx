// Dashboard (the website's #dashboard page).
import { useState, type ReactNode } from 'react';
import { Alert as Dialog, StyleSheet, Text, View } from 'react-native';

import { hhName, HouseholdSwitch } from '@/components/household';
import { go, Page } from '@/components/page';
import { toast } from '@/components/sheet';
import { Alert, Banner, Btn, Card, DateField, Field, Input, Link, Pill, Row, Select, T, Tooltip } from '@/components/ui';
import { Fonts, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  CAMPAIGNS,
  catOf,
  CONDS,
  destsFor,
  DESTS,
  fmtDate,
  fmtKg,
  iso,
  needsWipe,
  parseISO,
  routeOf,
  ROUTES,
  STATUS,
  suggest,
  TODAY,
  TYPES,
  WEIGHT,
  wipeDone,
  type Device,
  type Plan,
  type Route,
} from '@/lib/data';
import { useLang, type Translate } from '@/lib/i18n';
import { deletePlan, openPlan, updateRemote, type OpenResult } from '@/lib/plans';
import { commit, hhComuna, hhDevices, isSample, persistMine, resetForm, S as Store, useStore } from '@/lib/store';

export default function Dashboard() {
  const c = useTheme();
  const { L, lang } = useLang();
  const S = useStore();
  const list = hhDevices();
  const myPlans = S.plans[S.current] || [];
  const delivered = list.filter((d) => d.status === 'delivered');
  const planned = list.filter((d) => d.status === 'planned');
  const kg = (arr: Device[]) => arr.reduce((s, d) => s + (WEIGHT[d.type] || 0), 0);
  const unknownW = (arr: Device[]) => arr.filter((d) => WEIGHT[d.type] == null).length;

  const actions: string[] = [];
  list.forEach((d) => {
    const n = L(TYPES[d.type][0], TYPES[d.type][1]).toLowerCase() + ' (' + d.id + ')';
    if (d.status === 'delivered') return;
    if (suggest(d) === 'needs_info') actions.push(L('Tu ' + n + ' necesita una respuesta: ¿funciona?', 'Your ' + n + ' needs one answer: does it work?'));
    else if (!d.dest) actions.push(L('Tu ' + n + ' aún necesita un destino.', 'Your ' + n + ' still needs a destination.'));
    if (needsWipe(d) && !wipeDone(d) && d.dest) actions.push(L('Tu ' + n + ' necesita completar el borrado de datos.', 'Your ' + n + ' needs its data-wipe checklist completed.'));
    if (d.dup === 'pending') actions.push(L('Posible duplicado: ' + n + '.', 'Possible duplicate: ' + n + '.'));
  });
  const repairable = list.find((d) => d.status !== 'delivered' && routeOf(d) === 'repair');

  const edit = (d: Device) => {
    Store.editId = d.id;
    resetForm();
    commit();
    go('/device');
  };

  const kpi = (n: string | number, l: string, tip?: string) => (
    <View key={l} style={[styles.kpi, { backgroundColor: c.surface, borderColor: c.line, zIndex: tip ? 5 : 0 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6 }}>
        <Text style={{ fontFamily: Fonts.display900, fontSize: 26, lineHeight: 29, color: c.ink, fontVariant: ['tabular-nums'] }}>{n}</Text>
        {tip && <Tooltip text={tip} />}
      </View>
      <T v="small" muted style={{ fontSize: 13.4 }}>{l}</T>
    </View>
  );
  const weightNote = L(
    'El peso usa pesos típicos estimados por tipo de aparato' + (unknownW(delivered) ? '; ' + unknownW(delivered) + ' aparato(s) sin peso conocido no se suman' : '') + '.',
    'Weight uses estimated typical weights per device type' + (unknownW(delivered) ? '; ' + unknownW(delivered) + ' device(s) with unknown weight are not counted' : '') + '.',
  );

  return (
    <Page>
      <View style={{ gap: 12, marginBottom: 16 }}>
        <T v="lead" style={{ fontSize: 16, lineHeight: 24 }}>{hhName(S.current, L) + ' · ' + hhComuna()}</T>
        <HouseholdSwitch />
      </View>
      {isSample() && <Banner label={L('Datos de muestra', 'Sample data')}>{L('Hogar, aparatos, destinos y fechas ficticios.', 'Fictional household, devices, destinations and dates.')}</Banner>}

      <View style={styles.kpis}>
        {kpi(list.length, L('aparatos en el inventario', 'devices inventoried'))}
        {kpi(myPlans.length, L('planes guardados', 'plans saved'))}
        {kpi(delivered.length, L('aparatos entregados', 'devices handed over'))}
        {kpi(fmtKg(kg(delivered), lang), L('peso estimado entregado', 'estimated weight handed over'), weightNote)}
      </View>

      <View style={{ gap: 24, marginTop: 24 }}>
        {/* next actions */}
        <View style={[styles.next, { backgroundColor: c.navbg }]}>
          <T v="h3" color={c.navink}>
            {actions.length ? L('Tienes ' + actions.length + ' tarea(s) pendiente(s)', 'You have ' + actions.length + ' thing(s) waiting for action') : L('Todo al día', 'All caught up')}
          </T>
          {actions.length ? (
            <View style={{ gap: 6 }}>
              {actions.slice(0, 6).map((t, i) => (
                <T key={i} color={c.navink}>{'• ' + t}</T>
              ))}
            </View>
          ) : (
            <T color={c.navink}>{L('No hay acciones pendientes.', 'No pending actions.')}</T>
          )}
          {repairable && (
            <T color={c.navink}>
              {L(
                'Tu ' + TYPES[repairable.type][0].toLowerCase() + ' podría tener arreglo. Revisa los problemas comunes antes de reciclar.',
                'Your ' + TYPES[repairable.type][1].toLowerCase() + ' may be repairable. Check the common faults before recycling it.',
              )}{' '}
              <Text
                style={{ fontFamily: Fonts.body700, color: c.navink, textDecorationLine: 'underline' }}
                onPress={() => {
                  Store.backTo = repairable.id;
                  go('/fixes', { cat: catOf(repairable.type) });
                }}>
                {L('Ver guías', 'See guides')} →
              </Text>
            </T>
          )}
          <Btn kind="lime" onPress={() => go('/drawer')}>{L('Revisar mis aparatos', 'Review my devices')}</Btn>
        </View>

        {/* my devices */}
        <Card>
          <T v="h3">{L('Mis aparatos', 'My devices')}</T>
          <View style={{ marginTop: 6 }}>
            {list.length ? (
              list.map((d, i) => (
                <View key={d.id} style={[styles.item, { borderTopColor: c.line, borderTopWidth: i ? 1 : 0 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <T bold style={{ fontSize: 15.2 }}>{L(TYPES[d.type][0], TYPES[d.type][1])}</T>
                      <T v="small" muted style={{ fontFamily: Fonts.mono, fontSize: 12.5 }}>{d.id + (d.brand ? ' · ' + d.brand : '')}</T>
                      <T v="small" muted>
                        {(d.age == null ? L('Edad desconocida', 'Age unknown') : d.age + L(' años', ' years')) + ' · ' + L(CONDS[d.condition][0], CONDS[d.condition][1])}
                      </T>
                    </View>
                    <Btn sm kind="ghost" onPress={() => edit(d)}>{L('Editar', 'Edit')}</Btn>
                  </View>
                  <Row gap={6} style={{ marginTop: 6 }}>
                    <Pill kind={routeOf(d)}>{L(ROUTES[routeOf(d)][0], ROUTES[routeOf(d)][1])}</Pill>
                    <Pill kind={d.status === 'delivered' ? 'give_away' : d.status === 'planned' ? 'repair' : 'grey'} dot>{L(STATUS[d.status][0], STATUS[d.status][1])}</Pill>
                  </Row>
                </View>
              ))
            ) : (
              <T v="small" muted>
                {L('Sin aparatos todavía.', 'No devices yet.')} <Link onPress={() => go('/drawer')}>{L('Agregar el primero', 'Add the first one')}</Link>
              </T>
            )}
          </View>
        </Card>

        {/* saved plans */}
        <Card>
          <T v="h3">{L('Mis planes guardados', 'My saved plans')}</T>
          {myPlans.length ? (
            myPlans.map((p) => <PlanRow key={p.id} p={p} L={L} />)
          ) : (
            <T muted style={{ marginTop: 8 }}>{L('Aún no guardas un plan. Elige destinos en "Mi cajón" y guárdalo.', 'No plan saved yet. Choose destinations in "My Drawer" and save it.')}</T>
          )}
          <T v="h4" style={{ marginTop: 18 }}>{L('Destino', 'Destination')}</T>
          <View style={{ marginTop: 4 }}>
            {list
              .filter((d) => d.dest || d.status !== 'in_drawer' || routeOf(d) !== 'needs_info')
              .map((d, i) => (
                <View key={d.id} style={[styles.item, { borderTopColor: c.line, borderTopWidth: i ? 1 : 0, gap: 8 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <T v="small" style={{ flex: 1, fontSize: 14.4 }}>
                      {L(TYPES[d.type][0], TYPES[d.type][1])} <Text style={{ fontFamily: Fonts.mono, fontSize: 12.5, color: c.muted }}>{d.id}</Text>
                    </T>
                    <T v="small" muted>
                      {L(STATUS[d.status][0], STATUS[d.status][1]) + (d.delivered_on ? ' · ' + fmtDate(d.delivered_on) : '')}
                    </T>
                  </View>
                  {d.status === 'delivered' ? (
                    <T v="small">{(DESTS.find((x) => x.id === d.dest) || { name: '—' }).name}</T>
                  ) : (
                    <Select
                      small
                      label={L('Destino', 'Destination')}
                      value={d.dest || ''}
                      options={[['', '— ' + L('sin destino', 'no destination')] as [string, string], ...destsFor(d, routeOf(d)).map((x) => [x.id, x.name + ' · ' + x.comuna] as [string, string])]}
                      onChange={(v) => {
                        d.dest = v || null;
                        if (!d.dest && d.status === 'planned') d.status = 'in_drawer';
                        persistMine();
                        commit();
                      }}
                    />
                  )}
                  {d.status !== 'delivered' && (
                    <Btn sm onPress={() => deliver(d, L)}>{L('Marcar entregado', 'Mark delivered')}</Btn>
                  )}
                  {!!d.blockMsg && (
                    <Text style={{ fontFamily: Fonts.body600, fontSize: 13.4, color: c.danger }}>
                      {d.blockMsg}{' '}
                      <Link
                        onPress={() => {
                          Store.focusId = d.id;
                          go('/drawer');
                        }}>
                        {L('Ir a la lista', 'Go to checklist')}
                      </Link>
                    </Text>
                  )}
                </View>
              ))}
          </View>
        </Card>

        <OpenPlan />

        {/* reminders */}
        <Card>
          <T v="h3">{L('Recordatorios', 'Reminders')}</T>
          <View style={{ gap: 8, marginTop: 10 }}>
            <Reminders list={list} myPlans={myPlans} />
          </View>
          <T v="small" muted style={{ marginTop: 10 }}>{L('Recordatorios dentro de la app. Las notificaciones push son una función futura.', 'In-app reminders. Push notifications are a future feature.')}</T>
        </Card>

        {/* impact */}
        <Card>
          <T v="h3">{L('Mi impacto', 'My impact')}</T>
          <View style={{ gap: 10, marginTop: 12 }}>
            <ImpactRow a={null} b={<Hd>{L('Planificado', 'Planned')}</Hd>} c={<Hd>{L('Confirmado', 'Confirmed')}</Hd>} />
            {(['repair', 'give_away', 'recycle'] as Route[]).map((r) => (
              <ImpactRow
                key={r}
                a={<Pill kind={r}>{L(ROUTES[r][0], ROUTES[r][1])}</Pill>}
                b={<V>{planned.filter((d) => routeOf(d) === r).length}</V>}
                c={<V>{delivered.filter((d) => routeOf(d) === r).length}</V>}
              />
            ))}
            <ImpactRow a={<T v="small">{L('Fuera del cajón', 'Out of the drawer')}</T>} b={<V>{planned.length}</V>} c={<V>{delivered.length}</V>} />
            <ImpactRow a={<T v="small">{L('kg estimados', 'Est. kg')}</T>} b={<V>{fmtKg(kg(planned), lang)}</V>} c={<V>{fmtKg(kg(delivered), lang)}</V>} />
          </View>
          <T v="small" muted style={{ marginTop: 12 }}>
            {L(
              'Sacar un aparato del cajón no prueba que se recicló ni que se evitó un residuo. "Confirmado" significa que marcaste la entrega; el destino final es el que declara cada lugar.',
              'Moving a device out of the drawer does not prove it was recycled or that waste was prevented. "Confirmed" means you marked the handover; the final route is what each place states.',
            )}
          </T>
        </Card>
      </View>
    </Page>
  );
}

function deliver(d: Device, L: Translate) {
  if (needsWipe(d) && !wipeDone(d)) {
    d.blockMsg = L('No se puede marcar como entregado: primero completa la lista de borrado de datos de este aparato.', "Can't mark as delivered: first complete this device's data-wipe checklist.");
    commit();
    return;
  }
  if (!d.dest) {
    d.blockMsg = L('Elige un destino antes de marcarlo como entregado.', 'Choose a destination before marking it as delivered.');
    commit();
    return;
  }
  d.blockMsg = null;
  d.status = 'delivered';
  d.delivered_on = iso(TODAY);
  persistMine();
  commit();
  toast(L('Marcado como entregado: ', 'Marked as delivered: ') + d.id);
}

function PlanRow({ p, L }: { p: Plan; L: Translate }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 10, alignItems: 'flex-end', marginTop: 12 }}>
      <View>
        <T v="small" muted>{L('ID de plan', 'Plan ID')}</T>
        <Text style={{ fontFamily: Fonts.mono500, fontSize: 17.6, letterSpacing: 1, color: c.ink }}>{p.id}</Text>
      </View>
      <Field label={L('Reprogramar', 'Reschedule')} style={{ maxWidth: 200 }}>
        <DateField
          value={p.date}
          label={L('Reprogramar', 'Reschedule')}
          onChange={(v) => {
            if (!v) return;
            p.date = v;
            persistMine();
            updateRemote(p);
            commit();
          }}
        />
      </Field>
      <Btn
        sm
        kind="ghost"
        onPress={() =>
          Dialog.alert(
            L('¿Borrar mi plan?', 'Delete my plan?'),
            L('¿Borrar el plan ' + p.id + ' del servidor? Los aparatos vuelven a "En el cajón". No se puede deshacer.', 'Delete plan ' + p.id + ' from the server? Devices go back to "In drawer". This can\'t be undone.'),
            [
              { text: L('Cancelar', 'Cancel'), style: 'cancel' },
              {
                text: L('Sí, borrar', 'Yes, delete'),
                style: 'destructive',
                onPress: async () => {
                  await deletePlan(p.id);
                  toast(L('Plan borrado: ', 'Plan deleted: ') + p.id);
                },
              },
            ],
          )
        }>
        {L('Borrar mi plan', 'Delete my plan')}
      </Btn>
    </View>
  );
}

function OpenPlan() {
  const { L } = useLang();
  const [id, setId] = useState('');
  const [status, setStatus] = useState<OpenResult | 'looking' | null>(null);
  const [openedId, setOpenedId] = useState('');
  return (
    <Card>
      <T v="h3">{L('Abrir un plan con su ID', 'Open a plan by ID')}</T>
      <T v="small" muted style={{ marginTop: 4 }}>{L('¿Guardaste un plan en otro dispositivo? Escribe su ID.', 'Saved a plan on another device? Enter its ID.')}</T>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end', marginTop: 10 }}>
        <Field label={L('ID de plan', 'Plan ID')} style={{ flex: 1 }}>
          <Input value={id} onChangeText={setId} placeholder="RV-XXXX-XXXX" autoCapitalize="characters" autoCorrect={false} autoComplete="off" />
        </Field>
        <Btn
          style={{ marginBottom: 1 }}
          onPress={async () => {
            setStatus('looking');
            const r = await openPlan(id);
            setOpenedId(id.trim().toUpperCase());
            setStatus(r);
            if (r === 'opened') toast(L('Plan abierto como "Mi hogar"', 'Plan opened as "My household"'));
          }}>
          {L('Abrir', 'Open')}
        </Btn>
      </View>
      <View style={{ marginTop: 10 }} accessibilityLiveRegion="polite">
        {status === 'looking' && <T v="small" muted>{L('Buscando…', 'Looking…')}</T>}
        {status === 'bad_id' && <Alert kind="danger">{L('El ID tiene la forma RV-XXXX-XXXX.', 'A plan ID looks like RV-XXXX-XXXX.')}</Alert>}
        {status === 'not_found' && (
          <Alert kind="danger">{L('No encontramos un plan con ese ID. Revisa las letras o pide el ID de nuevo.', 'No plan found with that ID. Check the characters or ask for the ID again.')}</Alert>
        )}
        {status === 'opened' && <Alert kind="ok">{L('Plan ' + openedId + ' abierto como "Mi hogar".', 'Plan ' + openedId + ' opened as "My household".')}</Alert>}
      </View>
    </Card>
  );
}

function Reminders({ list, myPlans }: { list: Device[]; myPlans: Plan[] }) {
  const c = useTheme();
  const { L } = useLang();
  const items: [string | null, string][] = [];
  myPlans.forEach((p) => {
    if (parseISO(p.date) >= TODAY) items.push([p.date, L('Entrega planificada (plan ' + p.id + ')', 'Planned handover (plan ' + p.id + ')')]);
  });
  CAMPAIGNS.filter((x) => x.comuna === hhComuna() && parseISO(x.date) >= TODAY).forEach((x) => items.push([x.date, L(x.name[0], x.name[1]) + ' · ' + x.comuna]));
  list
    .filter((d) => d.status !== 'delivered' && d.dest && routeOf(d) === 'repair')
    .forEach((d) => items.push([null, L('Aparato esperando reparación: ', 'Device awaiting repair: ') + L(TYPES[d.type][0], TYPES[d.type][1]) + ' (' + d.id + ')']));
  list
    .filter((d) => d.status !== 'delivered' && needsWipe(d) && !wipeDone(d) && d.dest)
    .forEach((d) => items.push([null, L('Borrado de datos incompleto: ', 'Data wipe incomplete: ') + L(TYPES[d.type][0], TYPES[d.type][1]) + ' (' + d.id + ')']));
  items.sort((a, b) => ((a[0] || '9') < (b[0] || '9') ? -1 : 1));
  if (!items.length) return <T v="small" muted>{L('Sin recordatorios.', 'No reminders.')}</T>;
  return (
    <>
      {items.map(([dt, t], i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Text style={{ fontFamily: Fonts.mono, fontSize: 12.5, lineHeight: 21, color: c.muted }}>{dt ? fmtDate(dt) : L('pendiente', 'to do')}</Text>
          <T style={{ flex: 1, fontSize: 14.4, lineHeight: 21 }}>{t}</T>
        </View>
      ))}
    </>
  );
}

const Hd = ({ children }: { children: string }) => {
  const c = useTheme();
  return <Text style={{ fontFamily: Fonts.mono, fontSize: 11.5, letterSpacing: 0.7, textTransform: 'uppercase', color: c.muted }}>{children}</Text>;
};
const V = ({ children }: { children: ReactNode }) => {
  const c = useTheme();
  return <Text style={{ fontFamily: Fonts.body600, fontSize: 14.1, color: c.ink, fontVariant: ['tabular-nums'] }}>{children}</Text>;
};
function ImpactRow({ a, b, c }: { a: ReactNode; b: ReactNode; c: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ width: 120 }}>{a}</View>
      <View style={{ flex: 1 }}>{b}</View>
      <View style={{ flex: 1 }}>{c}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 20, marginBottom: 8 },
  kpi: { width: '47.5%', borderWidth: 1, borderRadius: Radius.r, padding: 14, gap: 2 },
  item: { paddingVertical: 12 },
  next: { borderRadius: Radius.r, padding: 20, gap: 10 },
});
