// One device in My Drawer. Port of the website's deviceCard(), destFinder() and wipeList().
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert as Dialog, Animated, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { DeviceIcon, Icon } from '@/components/art';
import { Anchor, go } from '@/components/page';
import { ActionSheet, toast, type SheetAction } from '@/components/sheet';
import { AiTag, Alert, Btn, Card, Checkbox, Details, Link, Pill, Radio, Row, Select, T, Tooltip, pillColors } from '@/components/ui';
import { Fonts, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  altNotes,
  catOf,
  COMUNAS,
  CONDS,
  daysSince,
  DESTS,
  fmtDate,
  fmtKg,
  GOES,
  needsWipe,
  reason,
  REPAIRABLE,
  routeOf,
  ROUTES,
  SERVICE_ROUTE,
  SERVICES,
  STATUS,
  suggest,
  TYPES,
  WEIGHT,
  wipeDone,
  type Condition,
  type Device,
  type Route,
  type Service,
  type Wipe,
} from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { commit, markDelivered, redraw, resetForm, S } from '@/lib/store';

const openUrl = (u: string) => Linking.openURL(u).catch(() => {});

export function DeviceCard({ d, flash }: { d: Device; flash: number }) {
  const c = useTheme();
  const { L, lang } = useLang();
  const [menu, setMenu] = useState(false);
  const s = suggest(d);
  const r = routeOf(d);
  const name = L(TYPES[d.type][0], TYPES[d.type][1]);
  const sub = [d.brand, d.model].filter(Boolean).join(' ');
  const meta = [
    d.age == null ? L('Edad desconocida', 'Age unknown') : d.age + L(' años', ' years'),
    L(CONDS[d.condition][0], CONDS[d.condition][1]),
    d.data === true ? L('Con datos personales', 'Personal data present') : d.data === false ? L('Sin datos personales', 'No personal data') : L('Datos: no sé', 'Data: unknown'),
    d.comuna,
  ].join(' · ');

  // The lime ring that fades out after jumping to a device (.dev.flash).
  // `flash` changes to a new number each time, so the same device can flash again.
  const [ring] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!flash) return;
    ring.setValue(1);
    Animated.timing(ring, { toValue: 0, duration: 1400, useNativeDriver: true }).start();
  }, [flash, ring]);

  const edit = () => {
    S.editId = d.id;
    resetForm();
    commit();
    go('/device');
  };
  // Removing can't be undone, so it asks first in a dialog.
  const remove = () =>
    Dialog.alert(
      L('¿Quitar este aparato?', 'Remove this device?'),
      L('¿Quitar este aparato de tu cajón? No se puede deshacer.', "Remove this device from your drawer? This can't be undone."),
      [
        { text: L('Cancelar', 'Cancel'), style: 'cancel' },
        {
          text: L('Sí, quitar', 'Yes, remove'),
          style: 'destructive',
          onPress: () => {
            S.devices = S.devices.filter((x) => x !== d);
            S.devices.forEach((x) => {
              if (x.dup_of === d.id) {
                x.dup_of = null;
                x.dup = 'none';
              }
            });
            redraw();
            toast(L('Aparato quitado', 'Device removed') + ' · ' + d.id);
          },
        },
      ],
    );
  const toFixes = () => {
    S.backTo = d.id;
    go('/fixes', { cat: catOf(d.type) });
  };
  const actions: SheetAction[] = [
    { label: L('Editar', 'Edit'), onPress: edit },
    ...(r === 'repair' ? [{ label: L('Ver problemas comunes de ' + name.toLowerCase(), 'See common ' + name.toLowerCase() + ' problems'), onPress: toFixes }] : []),
    // Your own devices can go on the marketplace, but never one with a swollen battery.
    ...(d.status !== 'delivered' && !d.swollen
      ? [{ label: L('Publicar en el mercado', 'List on the marketplace'), onPress: () => router.push(('/market/new?device=' + d.id) as never) }]
      : []),
    { label: L('Quitar', 'Remove'), onPress: remove, danger: true },
  ];

  const alts = altNotes(d, L);
  const statusKind = d.status === 'delivered' ? 'give_away' : 'grey';

  return (
    <Anchor name={'dev-' + d.id}>
      <Card style={{ gap: 14 }}>
        <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: c.lime, opacity: ring }]} />
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
          <View style={[styles.ico, { backgroundColor: c.sageSoft }]}>
            <DeviceIcon type={d.type} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <T v="h3" style={{ paddingRight: 32 }}>
              {name}
              {!!sub && <Text style={{ fontFamily: Fonts.body500, fontSize: 15.2, color: c.muted }}> · {sub}</Text>}
            </T>
            <T v="small" muted>{meta}</T>
            <Row gap={6}>
              <Pill kind="grey" mono>{d.id}</Pill>
              <Pill kind={statusKind} dot>{L(STATUS[d.status][0], STATUS[d.status][1])}</Pill>
              {WEIGHT[d.type] == null ? (
                <Pill kind="grey">{L('peso desconocido', 'weight unknown')}</Pill>
              ) : (
                <Pill kind="grey">{'≈ ' + fmtKg(WEIGHT[d.type]!, lang) + ' ' + L('(est.)', '(est.)')}</Pill>
              )}
            </Row>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={L('Opciones de ', 'Options for ') + d.id}
          hitSlop={8}
          onPress={() => setMenu(true)}
          style={[styles.more, { backgroundColor: c.sageSoft }]}>
          <Icon name="more" color={c.ink} size={20} stroke={2.4} />
        </Pressable>
        <ActionSheet visible={menu} onClose={() => setMenu(false)} title={name + ' · ' + d.id} actions={actions} cancel={L('Cancelar', 'Cancel')} />

        {d.dup === 'pending' && (
          <Alert
            kind="warn"
            title={L('¿Posible duplicado de ' + d.dup_of + '?', 'Possible duplicate of ' + d.dup_of + '?')}
            actions={
              <>
                <Btn
                  sm
                  onPress={() => {
                    d.dup = 'confirmed_distinct';
                    d.dup_of = null;
                    redraw();
                  }}>
                  {L('Son aparatos distintos', 'They are different devices')}
                </Btn>
                <Btn
                  sm
                  kind="ghost"
                  onPress={() => {
                    S.devices = S.devices.filter((x) => x !== d);
                    redraw();
                  }}>
                  {L('Es el mismo, quitar este', 'Same device, remove this one')}
                </Btn>
              </>
            }>
            {L('Mismo tipo y edad. Ambos registros se mantienen hasta que decidas.', 'Same type and age. Both records are kept until you decide.')}
          </Alert>
        )}

        {d.swollen && (
          <Alert kind="danger" title={L('Batería hinchada o dañada: riesgo de incendio', 'Swollen or damaged battery: fire risk')}>
            {L(
              'No la botes a la basura, no la cargues y no intentes repararla en casa. Llévala a un punto de pilas y baterías. Guárdala en un lugar fresco, lejos de cosas que se quemen.',
              "Don't bin it, don't charge it and don't try to repair it at home. Take it to a battery collection point. Keep it somewhere cool, away from anything flammable.",
            )}
          </Alert>
        )}

        {d.inUse === true && (
          <Alert kind="warn">
            {L(
              'Marcaste que alguien más lo usa. Si sigue en uso, no hace falta ninguna acción: puedes quitarlo del cajón.',
              'You said someone else is using it. If it is still in use, no action is needed: you can remove it from the drawer.',
            )}
          </Alert>
        )}

        {!!d.ai?.summary && (
          <View style={[styles.aibox, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Row>
              <AiTag />
              <T v="small" bold style={{ fontSize: 14.4 }}>{L('Revisión con Revo IA (fotos/video)', 'Revo AI check (photos/video)')}</T>
              {d.ai.repairable && d.ai.repairable !== 'unknown' && (
                <Pill kind={({ likely: 'give_away', maybe: 'repair', unlikely: 'recycle' } as const)[d.ai.repairable]}>
                  {L(REPAIRABLE[d.ai.repairable][0], REPAIRABLE[d.ai.repairable][1])}
                </Pill>
              )}
            </Row>
            <T style={{ fontSize: 14.4, lineHeight: 22 }}>{d.ai.summary}</T>
            <T v="small" muted>{L('Estimación de Revo IA a partir de imágenes, no un diagnóstico técnico.', 'Revo AI estimate from images, not a technical diagnosis.')}</T>
          </View>
        )}

        {d.keep === true && (
          <Alert kind="ok">
            {L(
              'Lo guardas por razones familiares. Revive no te va a presionar: la sugerencia queda aquí por si cambias de idea.',
              "You are keeping it for family reasons. Revive won't push you: the suggestion stays here in case you change your mind.",
            )}
          </Alert>
        )}

        {/* recommendation */}
        <View style={[styles.why, { backgroundColor: pillColors(c, s).bg }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 5 }}>
            <T bold style={{ fontSize: 14.4 }}>{L('Camino sugerido:', 'Suggested route:')}</T>
            <Pill kind={s}>{L(ROUTES[s][0], ROUTES[s][1])}</Pill>
            <View style={{ flex: 1 }} />
            <Tooltip text={L('Son reglas simples de partida, no un diagnóstico técnico. Tú eliges.', 'These are simple starting rules, not a technical diagnosis. You choose.')} />
          </View>
          <T style={{ fontSize: 14.4, lineHeight: 22 }}>{reason(d, L)}</T>
          {alts.length > 0 && (
            <T v="small" muted>
              {alts.map(([k, t], i) => (
                <Text key={k}>
                  {i > 0 ? ' · ' : ''}
                  <Text style={{ fontFamily: Fonts.body700 }}>{L(ROUTES[k][0], ROUTES[k][1])}:</Text> {t}
                </Text>
              ))}
            </T>
          )}
        </View>

        {s === 'needs_info' && (
          <Alert
            kind="warn"
            title={L('Una pregunta: ¿enciende y funciona?', 'One question: does it turn on and work?')}
            actions={(['works', 'partly_works', 'dead'] as Condition[]).map((k) => (
              <Btn
                key={k}
                sm
                kind="ghost"
                onPress={() => {
                  d.condition = k;
                  d.route = null;
                  S.focusId = d.id;
                  redraw();
                }}>
                {L(CONDS[k][0], CONDS[k][1])}
              </Btn>
            ))}
          />
        )}

        {/* route picker */}
        {!d.swollen && (
          <Row>
            <T v="small" muted style={{ fontSize: 13.4 }}>{L('Tu elección:', 'Your choice:')}</T>
            {(['repair', 'give_away', 'recycle'] as Route[]).map((k) => {
              const on = r === k;
              const p = pillColors(c, k);
              return (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    d.route = k === suggest(d) ? null : k;
                    if (d.dest) {
                      const x = DESTS.find((z) => z.id === d.dest);
                      if (x && SERVICE_ROUTE[x.service] !== routeOf(d)) d.dest = null;
                    }
                    S.focusId = d.id;
                    redraw();
                  }}
                  style={[styles.routeBtn, { borderColor: on ? p.fg : c.line, backgroundColor: on ? p.bg : c.bg }]}>
                  <Text style={{ fontFamily: Fonts.body600, fontSize: 13.4, color: on ? p.fg : c.ink }}>{L(ROUTES[k][0], ROUTES[k][1])}</Text>
                </Pressable>
              );
            })}
          </Row>
        )}
        {r === 'repair' && (
          <T v="small">
            {L('¿Podría tener arreglo?', 'Could it be fixed?')}{' '}
            <Link onPress={toFixes}>
              {L('Ver problemas comunes de ' + name.toLowerCase(), 'See common ' + name.toLowerCase() + ' problems')} →
            </Link>
          </T>
        )}

        {r !== 'needs_info' && <DestFinder d={d} r={r} />}
        {needsWipe(d) && <WipeList d={d} />}

        {/* Moved here from the removed Dashboard tab. */}
        {d.status !== 'delivered' && r !== 'needs_info' && (
          <Btn
            sm
            onPress={() => {
              if (markDelivered(d, L)) toast(L('Marcado como entregado: ', 'Marked as delivered: ') + d.id);
            }}>
            {L('Marcar entregado', 'Mark delivered')}
          </Btn>
        )}

        {d.status === 'delivered' && (
          <Alert kind="ok" title={L('Entregado el ', 'Delivered on ') + fmtDate(d.delivered_on)}>
            {L('Destino declarado del aparato: ', 'Stated route for the device: ') +
              (() => {
                const dest = DESTS.find((x) => x.id === d.dest);
                return dest ? L(GOES[dest.goes][0], GOES[dest.goes][1]) : L('Desconocido', 'Unknown');
              })() +
              '. ' +
              L('Revive no certifica el reciclaje.', 'Revive does not certify recycling.')}
          </Alert>
        )}
        {!!d.blockMsg && <Alert kind="danger">{d.blockMsg}</Alert>}
      </Card>
    </Anchor>
  );
}

function DestFinder({ d, r }: { d: Device; r: Route }) {
  const c = useTheme();
  const { L } = useLang();
  const f = d.filter || { comuna: d.comuna, service: 'route' };
  const list = DESTS.filter(
    (x) =>
      (d.swollen ? x.service === 'battery' : SERVICE_ROUTE[x.service] === r) &&
      x.types.includes(d.type) &&
      (f.comuna === 'all' || x.comuna === f.comuna) &&
      (f.service === 'route' || x.service === f.service),
  );
  const svcOpts = (Object.keys(SERVICES) as Service[]).filter((k) => (d.swollen ? k === 'battery' : SERVICE_ROUTE[k] === r));
  const chosen = DESTS.find((x) => x.id === d.dest);
  const setFilter = (k: 'comuna' | 'service', v: string) => {
    d.filter = d.filter || { comuna: d.comuna, service: 'route' };
    d.filter[k] = v;
    commit();
  };
  return (
    <Details
      defaultOpen={!d.dest}
      summary={
        <Text style={{ fontFamily: Fonts.body600, fontSize: 14.7, color: c.ink, flexShrink: 1 }}>
          {L('¿Dónde llevarlo?', 'Where should it go?')}
          {chosen ? ' — ' + chosen.name : ''}
        </Text>
      }>
      <Row>
        <Select
          small
          label="Comuna"
          value={f.comuna}
          options={[['all', L('Todas las comunas', 'All comunas')] as [string, string], ...COMUNAS.map((x) => [x, x] as [string, string])]}
          onChange={(v) => setFilter('comuna', v)}
        />
        <Select
          small
          label={L('Tipo de servicio', 'Service type')}
          value={f.service}
          options={[['route', L('Todos los servicios', 'All services')] as [string, string], ...svcOpts.map((k) => [k, L(SERVICES[k][0], SERVICES[k][1])] as [string, string])]}
          onChange={(v) => setFilter('service', v)}
        />
        <T v="small" muted>{L('Acepta: ', 'Accepts: ') + L(TYPES[d.type][0], TYPES[d.type][1])}</T>
      </Row>
      <View style={{ gap: 8 }}>
        {!list.length && (
          <T v="small" muted>
            {L('Ningún destino de muestra coincide. Prueba con "Todas las comunas" o revisa el mapa de Santiago Recicla.', 'No sample destination matches. Try "All comunas" or check the Santiago Recicla map.')}
          </T>
        )}
        {list.map((x) => {
          const old = daysSince(x.verified) > 90;
          const on = d.dest === x.id;
          const locked = d.status === 'delivered';
          const dl = { fontFamily: Fonts.body, fontSize: 12.8, lineHeight: 18, color: c.muted };
          return (
            <Pressable
              key={x.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: locked }}
              disabled={locked}
              onPress={() => {
                d.dest = x.id;
                d.blockMsg = null;
                S.focusId = null;
                redraw();
              }}
              style={[styles.dest, { borderColor: c.line, backgroundColor: c.bg }]}>
              <Radio checked={on} disabled={locked} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row gap={6}>
                  <Text style={{ fontFamily: Fonts.body600, fontSize: 14.7, color: c.ink }}>{x.name}</Text>
                  <Pill kind="grey" weight="normal">{L('ficticio', 'fictional')}</Pill>
                </Row>
                <Text style={dl}>{L(x.area[0], x.area[1]) + ' · ' + x.comuna + ' · ' + L(SERVICES[x.service][0], SERVICES[x.service][1])}</Text>
                <Text style={dl}>{L('Acepta: ', 'Accepts: ') + x.types.map((t) => L(TYPES[t][0], TYPES[t][1])).join(', ')}</Text>
                <Text style={dl}>{L('Destino declarado: ', 'Stated route: ') + L(GOES[x.goes][0], GOES[x.goes][1])}</Text>
                <Text style={[dl, old && { color: c.warn, fontFamily: Fonts.body600 }]}>
                  {L('Verificado el ', 'Last verified ') + fmtDate(x.verified)}
                  {old ? ' — ' + L('puede estar desactualizado, confirma antes de ir', 'may be out of date, check before you go') : ''}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Details>
  );
}

function WipeList({ d }: { d: Device }) {
  const c = useTheme();
  const { L } = useLang();
  const done = wipeDone(d);
  const items: [keyof Wipe, string][] = [
    ['backup', L('Respalda tu información importante', 'Back up important information')],
    ['signout', L('Cierra sesión en tus cuentas (Google, Apple ID, correo)', 'Sign out of your accounts (Google, Apple ID, email)')],
    ['sim', L('Saca la tarjeta SIM y la de memoria', 'Remove SIM and memory cards')],
    ['reset', L('Restablece el aparato a valores de fábrica', 'Factory-reset the device')],
    ['confirm', L('Confirmo que borré mi información personal', 'I confirm my personal information is removed')],
  ];
  return (
    <Anchor name={'wipe-' + d.id}>
      <Details
        defaultOpen={!done}
        summary={
          <Row gap={6}>
            <Text style={{ fontFamily: Fonts.body600, fontSize: 14.7, color: c.ink }}>{L('Borrado de datos', 'Data-wipe checklist')}</Text>
            {done ? <Pill kind="give_away">{L('completo', 'complete')}</Pill> : <Pill kind="needs_info">{L('pendiente', 'pending')}</Pill>}
          </Row>
        }>
        {d.data === null && (
          <T v="small" muted>{L('No sabes si tiene datos, así que mostramos la lista por si acaso.', "You don't know if it holds data, so we show the checklist just in case.")}</T>
        )}
        <View style={{ gap: 6 }}>
          {items.map(([k, t]) => (
            <Checkbox
              key={k}
              checked={d.wipe[k]}
              onChange={(v) => {
                d.wipe[k] = v;
                if (wipeDone(d)) d.blockMsg = null;
                redraw();
              }}>
              {t}
            </Checkbox>
          ))}
        </View>
        <T v="small" muted>
          {L('Guías oficiales: ', 'Official guides: ')}
          <Link onPress={() => openUrl('https://support.apple.com/en-lamr/109511')}>Apple (iPhone/iPad)</Link>
          {' · '}
          <Link onPress={() => openUrl('https://consumer.ftc.gov/node/79497')}>{'FTC: ' + L('cómo borrar tu información', 'removing your personal information')}</Link>
          {' · '}
          {L('Android: busca "restablecer valores de fábrica" en la ayuda de tu marca.', 'Android: search your brand\'s help pages for "factory reset".')}{' '}
          {L('Revive no borra ni certifica el borrado.', 'Revive does not wipe or certify deletion.')}
        </T>
      </Details>
    </Anchor>
  );
}

const styles = StyleSheet.create({
  more: { position: 'absolute', top: 14, right: 14, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: -5, left: -5, right: -5, bottom: -5, borderWidth: 4, borderRadius: Radius.r + 4 },
  ico: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  aibox: { borderWidth: 1, borderRadius: Radius.md, paddingVertical: 12, paddingHorizontal: 14, gap: 8 },
  why: { borderRadius: 11, paddingVertical: 12, paddingHorizontal: 14, gap: 6 },
  routeBtn: { borderWidth: 1.5, borderRadius: Radius.pill, paddingVertical: 5, paddingHorizontal: 12 },
  dest: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', borderWidth: 1, borderRadius: 11, paddingVertical: 10, paddingHorizontal: 12 },
});
