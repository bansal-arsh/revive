// My Drawer: the AI chat, your devices, a search with route filters, and the handover plan.
// "+ Add device" opens the form as its own screen.
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { EmptyDrawerIcon } from '@/components/art';
import { DeviceCard } from '@/components/device-card';
import { DiagnoseChat } from '@/components/diagnose-chat';
import { hhName, HouseholdSwitch } from '@/components/household';
import { Anchor, go, Page, usePage } from '@/components/page';
import { toast } from '@/components/sheet';
import { Alert, AlertText, Banner, Btn, Card, Chips, DateField, Fab, Field, SearchBar, T, Toggle } from '@/components/ui';
import { Fonts, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CAMPAIGNS, DESTS, fmtLong, iso, needsWipe, parseISO, routeOf, ROUTES, TODAY, TYPES, wipeDone, type Device, type Plan, type Route } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { savePlan, type SaveResult } from '@/lib/plans';
import { commit, hhComuna, hhDevices, isSample, resetForm, setHousehold, S as Store, useStore } from '@/lib/store';

const openForm = () => {
  if (Store.editId) {
    Store.editId = null;
    resetForm();
    commit();
  }
  go('/device');
};

export default function Drawer() {
  const { a } = useLocalSearchParams<{ a?: string }>();
  const { L } = useLang();
  return (
    <Page anchor={a} overlay={<Fab label={L('Agregar aparato', 'Add device')} onPress={openForm} />}>
      <DrawerBody />
    </Page>
  );
}

type Filter = 'all' | Route;

function DrawerBody() {
  const { L } = useLang();
  const S = useStore();
  const page = usePage();
  const all = hhDevices();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null);

  // After adding, editing or answering, jump to that device and flash it.
  const focusId = S.focusId;
  useEffect(() => {
    if (!focusId) return;
    S.focusId = null;
    const t = setTimeout(() => {
      page.scrollTo('dev-' + focusId, 'center');
      setFlash({ id: focusId, n: Date.now() });
    }, 350);
    return () => clearTimeout(t);
  }, [focusId, S, page]);

  const q = query.trim().toLowerCase();
  const list = all.filter(
    (d) =>
      (filter === 'all' || routeOf(d) === filter) &&
      (!q || [d.id, TYPES[d.type][0], TYPES[d.type][1], d.brand, d.model].join(' ').toLowerCase().includes(q)),
  );
  const count = (r: Filter) => all.filter((d) => r === 'all' || routeOf(d) === r).length;

  return (
    <View>
      <T v="lead" style={{ fontSize: 16, lineHeight: 24 }}>{L('Agrega cada aparato. Revive sugiere un camino; tú decides.', 'Add each device. Revive suggests a route; you decide.')}</T>
      <View style={{ marginTop: 14 }}>
        <HouseholdSwitch withComuna />
      </View>
      <View style={{ marginTop: 14 }}>
        {isSample() ? (
          <Banner label={L('Datos de muestra', 'Sample data')}>
            {L(
              'Estás viendo un hogar ficticio con aparatos y destinos inventados. Usa "Mi hogar" para empezar tu propio cajón.',
              'You are viewing a fictional household with made-up devices and destinations. Use "My household" to start your own drawer.',
            )}
          </Banner>
        ) : (
          <Banner label={L('Destinos de muestra', 'Sample destinations')}>
            {L('Tus aparatos son tuyos, pero los destinos y campañas de este prototipo son ficticios.', "Your devices are yours, but this prototype's destinations and campaigns are fictional.")}
          </Banner>
        )}
      </View>

      <View style={{ marginTop: 18 }}>
        <DiagnoseChat />
      </View>

      {all.length > 0 && (
        <View style={{ gap: 10, marginTop: 18 }}>
          <SearchBar value={query} onChange={setQuery} placeholder={L('Busca por aparato, marca o ID', 'Search by device, brand or ID')} />
          <Chips
            value={filter}
            onChange={setFilter}
            options={(['all', 'repair', 'give_away', 'recycle', 'needs_info'] as Filter[])
              .filter((r) => r === 'all' || count(r) > 0)
              .map((r) => [r, (r === 'all' ? L('Todos', 'All') : L(ROUTES[r][0], ROUTES[r][1])) + ' · ' + count(r)] as [Filter, string])}
          />
        </View>
      )}

      <View style={{ gap: 14, marginTop: 16 }}>
        {!all.length ? (
          <EmptyDrawer />
        ) : list.length ? (
          list.map((d) => <DeviceCard key={d.id} d={d} flash={flash && flash.id === d.id ? flash.n : 0} />)
        ) : (
          <T muted style={{ textAlign: 'center', paddingVertical: 24 }}>{L('Ningún aparato coincide con la búsqueda.', 'No device matches the search.')}</T>
        )}
      </View>
      {all.length > 0 && (
        <View style={{ marginTop: 24 }}>
          <PlanPanel key={S.current} />
        </View>
      )}
    </View>
  );
}

function EmptyDrawer() {
  const c = useTheme();
  const { L } = useLang();
  return (
    <View style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.line, borderRadius: Radius.r, padding: 28, alignItems: 'center', gap: 10 }}>
      <EmptyDrawerIcon />
      <T v="h3">{L('Tu cajón está vacío', 'Your drawer is empty')}</T>
      <T muted style={{ textAlign: 'center' }}>
        {L('Agrega tu primer aparato con el botón +. Se guarda solo en este teléfono hasta que guardes un plan.', 'Add your first device with the + button. It stays on this phone until you save a plan.')}
      </T>
      <Btn sm kind="ghost" onPress={() => setHousehold('H-03')}>
        {L('O carga el hogar de ejemplo H-03', 'Or load sample household H-03')}
      </Btn>
    </View>
  );
}

function SavedMsg({ p }: { p: Plan }) {
  const c = useTheme();
  const { L, lang } = useLang();
  return (
    <Alert
      kind="ok"
      actions={
        <>
          <Btn
            sm
            kind="ghost"
            onPress={() =>
              Clipboard.setStringAsync(p.id)
                .then(() => toast(L('ID copiado: ', 'ID copied: ') + p.id))
                .catch(() => {})
            }>
            {L('Copiar ID', 'Copy ID')}
          </Btn>
          <Btn sm kind="ghost" onPress={() => go('/dashboard')}>{L('Ver en mi panel', 'View on dashboard')}</Btn>
        </>
      }>
      <AlertText kind="ok">{L('Plan guardado. Tu ID de plan:', 'Plan saved. Your plan ID:')}</AlertText>
      <Text selectable style={{ fontFamily: Fonts.mono500, fontSize: 22.4, letterSpacing: 1.3, color: c.give }}>{p.id}</Text>
      <AlertText kind="ok">
        {L('Entrega: ', 'Handover: ') + fmtLong(p.date, lang) + '. '}
        {p.where === 'shared'
          ? L('Ábrelo en otro dispositivo con este ID desde "Mi panel".', 'Open it on another device with this ID from the Dashboard.')
          : p.where === 'sample'
            ? L('Plan de muestra.', 'Sample plan.')
            : L('Guardado solo en este teléfono. Inicia sesión para guardarlo en tu cuenta y abrirlo en otro dispositivo.', 'Saved on this phone only. Sign in to save it to your account and open it on another device.')}
      </AlertText>
    </Alert>
  );
}

function PlanPanel() {
  const c = useTheme();
  const { L, lang } = useLang();
  const S = useStore();
  const page = usePage();
  const list = hhDevices();
  const withDest = list.filter((d) => d.dest && d.status !== 'delivered');
  const myPlans = S.plans[S.current] || [];
  const last = myPlans[myPlans.length - 1];
  const groups: Record<string, Device[]> = {};
  withDest.forEach((d) => (groups[d.dest!] = groups[d.dest!] || []).push(d));
  const noDest = list.filter((d) => !d.dest && d.status === 'in_drawer');
  const camp = CAMPAIGNS.filter((x) => x.comuna === hhComuna() && parseISO(x.date) >= TODAY);
  const defDate = (last && last.date) || (camp[0] && camp[0].date) || iso(new Date(TODAY.getTime() + 14 * 86400000));
  const [date, setDate] = useState(defDate);
  const [status, setStatus] = useState<SaveResult | 'saving' | null>(null);

  const save = async () => {
    setStatus('saving');
    const r = await savePlan(date);
    setStatus(r.kind === 'saved' ? null : r);
    if (r.kind === 'saved') {
      toast(L('Plan guardado: ', 'Plan saved: ') + r.plan.id);
      setTimeout(() => page.scrollTo('plan', 'center'), 100);
    }
  };
  const retry = () => {
    S.offlineSim = false;
    commit();
    save();
  };

  return (
    <Anchor name="plan">
      <Card>
        <T v="eyebrow">{L('Mi plan de entrega', 'My handover plan')}</T>
        <T v="h3" style={{ marginTop: 6 }}>{hhName(S.current, L) + ' · ' + hhComuna()}</T>
        {!withDest.length ? (
          <T muted style={{ marginTop: 10 }}>
            {L('Elige un destino para al menos un aparato y aparecerá aquí, agrupado en un solo viaje por lugar.', 'Choose a destination for at least one device and it will appear here, grouped into one trip per place.')}
          </T>
        ) : (
          <View style={{ gap: 10, marginVertical: 12 }}>
            {Object.keys(groups).map((id) => {
              const x = DESTS.find((z) => z.id === id)!;
              return (
                <View key={id} style={{ borderLeftWidth: 3, borderLeftColor: c.sage, paddingVertical: 4, paddingLeft: 12 }}>
                  <T v="h4" style={{ fontSize: 15.2 }}>
                    {x.name} <Text style={{ fontFamily: Fonts.body500, fontSize: 13.6, color: c.muted }}>· {x.comuna}</Text>
                  </T>
                  <View style={{ marginTop: 4, gap: 2 }}>
                    {groups[id].map((d) => {
                      const r = routeOf(d);
                      return (
                        <T key={d.id} v="small" muted style={{ fontSize: 14.1 }}>
                          {'• ' + L(TYPES[d.type][0], TYPES[d.type][1]) + ' (' + d.id + ') — ' + L(ROUTES[r][0], ROUTES[r][1])}
                          {needsWipe(d) && !wipeDone(d) ? <Text style={{ color: c.warn }}>{' · ' + L('falta borrar datos', 'data wipe pending')}</Text> : null}
                        </T>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        )}
        {noDest.length > 0 && <T v="small" muted>{L(noDest.length + ' aparato(s) aún sin destino.', noDest.length + ' device(s) still without a destination.')}</T>}
        {camp.length > 0 && (
          <T v="small" style={{ marginTop: 6 }}>
            {L('Próxima campaña en tu comuna: ', 'Next campaign in your comuna: ')}
            <Text style={{ fontFamily: Fonts.body700 }}>{fmtLong(camp[0].date, lang)}</Text>
            {' — ' + L(camp[0].name[0], camp[0].name[1])}
          </T>
        )}
        <View style={{ marginTop: 14, gap: 12 }}>
          <Field label={L('Fecha de entrega', 'Handover date')}>
            <DateField value={date} onChange={setDate} min={iso(TODAY)} label={L('Fecha de entrega', 'Handover date')} />
          </Field>
          <Toggle
            label={L('Simular sin conexión', 'Simulate offline')}
            value={S.offlineSim}
            onChange={(v) => {
              S.offlineSim = v;
              commit();
            }}
          />
          <Btn style={{ alignSelf: 'stretch', paddingVertical: 13 }} disabled={!withDest.length || status === 'saving'} onPress={save}>
            {status === 'saving' ? L('Guardando…', 'Saving…') : L('Guardar plan', 'Save plan')}
          </Btn>
        </View>
        <View style={{ marginTop: 12 }} accessibilityLiveRegion="polite">
          {status && status !== 'saving' && status.kind === 'no_date' ? (
            <Alert kind="danger">{L('Elige una fecha de entrega.', 'Choose a handover date.')}</Alert>
          ) : status && status !== 'saving' && status.kind === 'offline' ? (
            <Alert kind="danger" title={L('No se guardó', 'Not saved')} actions={<Btn sm onPress={retry}>{L('Reintentar', 'Retry')}</Btn>}>
              {L('No hay conexión. Tu plan sigue en pantalla; nada se perdió.', 'No connection. Your plan is still on screen; nothing was lost.')}
            </Alert>
          ) : status && status !== 'saving' && status.kind === 'server' ? (
            <Alert kind="danger" title={L('No se guardó', 'Not saved')} actions={<Btn sm onPress={retry}>{L('Reintentar', 'Retry')}</Btn>}>
              {L('El servidor no respondió. Tu plan sigue en pantalla.', 'The server did not respond. Your plan is still on screen.')}
            </Alert>
          ) : last && status !== 'saving' ? (
            <SavedMsg p={last} />
          ) : null}
        </View>
      </Card>
    </Anchor>
  );
}
