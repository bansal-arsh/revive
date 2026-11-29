// Dashboard (the website's #dashboard page).
import { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { go, Page } from '@/components/page';
import { toast } from '@/components/sheet';
import { Btn, Card, Link, Pill, Row, Select, T } from '@/components/ui';
import { Fonts, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  catOf,
  CONDS,
  destsFor,
  DESTS,
  fmtDate,
  fmtKg,
  iso,
  needsWipe,
  routeOf,
  ROUTES,
  STATUS,
  suggest,
  TODAY,
  TYPES,
  WEIGHT,
  wipeDone,
  type Device,
  type Route,
} from '@/lib/data';
import { useLang, type Translate } from '@/lib/i18n';
import { commit, homeComuna, myDevices, persistMine, resetForm, S as Store, useStore } from '@/lib/store';

export default function Dashboard() {
  const c = useTheme();
  const { L, lang } = useLang();
  useStore();
  const list = myDevices();
  const delivered = list.filter((d) => d.status === 'delivered');
  const kg = (arr: Device[]) => arr.reduce((s, d) => s + (WEIGHT[d.type] || 0), 0);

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

  const kpi = (n: string | number, l: string) => (
    <View key={l} style={[styles.kpi, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Text style={{ fontFamily: Fonts.display900, fontSize: 26, lineHeight: 29, color: c.ink, fontVariant: ['tabular-nums'] }}>{n}</Text>
      <T v="small" muted style={{ fontSize: 13.4 }}>{l}</T>
    </View>
  );

  return (
    <Page>
      <View style={{ gap: 12, marginBottom: 16 }}>
        <T v="lead" style={{ fontSize: 16, lineHeight: 24 }}>{L('Mi cajón', 'My drawer') + ' · ' + homeComuna()}</T>
      </View>

      <View style={styles.kpis}>
        {kpi(list.length, L('aparatos en el inventario', 'devices inventoried'))}
        {kpi(delivered.length, L('aparatos entregados', 'devices handed over'))}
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
                    <Pill kind={d.status === 'delivered' ? 'give_away' : 'grey'} dot>{L(STATUS[d.status][0], STATUS[d.status][1])}</Pill>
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

        {/* destinations */}
        <Card>
          <T v="h3">{L('Destinos', 'Destinations')}</T>
          <View style={{ marginTop: 4 }}>
            {list
              .filter((d) => d.dest || d.status === 'delivered' || routeOf(d) !== 'needs_info')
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

        {/* impact */}
        <Card>
          <T v="h3">{L('Mi impacto', 'My impact')}</T>
          <View style={{ gap: 10, marginTop: 12 }}>
            <ImpactRow a={null} b={<Hd>{L('Confirmado', 'Confirmed')}</Hd>} />
            {(['repair', 'give_away', 'recycle'] as Route[]).map((r) => (
              <ImpactRow
                key={r}
                a={<Pill kind={r}>{L(ROUTES[r][0], ROUTES[r][1])}</Pill>}
                b={<V>{delivered.filter((d) => routeOf(d) === r).length}</V>}
              />
            ))}
            <ImpactRow a={<T v="small">{L('Fuera del cajón', 'Out of the drawer')}</T>} b={<V>{delivered.length}</V>} />
            <ImpactRow a={<T v="small">{L('kg estimados', 'Est. kg')}</T>} b={<V>{fmtKg(kg(delivered), lang)}</V>} />
          </View>
          <T v="small" muted style={{ marginTop: 12 }}>
            {L(
              'Marcar un aparato como entregado no prueba que se recicló ni que se evitó un residuo. "Confirmado" significa que marcaste la entrega; el destino final es el que declara cada lugar.',
              'Marking a device as delivered does not prove it was recycled or that waste was prevented. "Confirmed" means you marked the handover; the final route is what each place states.',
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

const Hd = ({ children }: { children: string }) => {
  const c = useTheme();
  return <Text style={{ fontFamily: Fonts.mono, fontSize: 11.5, letterSpacing: 0.7, textTransform: 'uppercase', color: c.muted }}>{children}</Text>;
};
const V = ({ children }: { children: ReactNode }) => {
  const c = useTheme();
  return <Text style={{ fontFamily: Fonts.body600, fontSize: 14.1, color: c.ink, fontVariant: ['tabular-nums'] }}>{children}</Text>;
};
function ImpactRow({ a, b }: { a: ReactNode; b: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ width: 120 }}>{a}</View>
      <View style={{ flex: 1 }}>{b}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 20, marginBottom: 8 },
  kpi: { width: '47.5%', borderWidth: 1, borderRadius: Radius.r, padding: 14, gap: 2 },
  item: { paddingVertical: 12 },
  next: { borderRadius: Radius.r, padding: 20, gap: 10 },
});
