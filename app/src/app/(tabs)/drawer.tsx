// My Drawer: the AI chat, your devices and a search with route filters.
// "+ Add device" opens the form as its own screen.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { EmptyDrawerIcon } from '@/components/art';
import { DeviceCard } from '@/components/device-card';
import { DiagnoseChat } from '@/components/diagnose-chat';
import { go, Page, usePage } from '@/components/page';
import { Banner, Chips, Fab, SearchBar, T } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { routeOf, ROUTES, TYPES, type Route } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { commit, myDevices, resetForm, S as Store, useStore } from '@/lib/store';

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
  const all = myDevices();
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
        <Banner label={L('Destinos de muestra', 'Sample destinations')}>
          {L('Tus aparatos son tuyos, pero los destinos de este prototipo son ficticios.', "Your devices are yours, but this prototype's destinations are fictional.")}
        </Banner>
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
        {L('Agrega tu primer aparato con el botón +. Se guarda en este teléfono, o en tu cuenta si inicias sesión.', 'Add your first device with the + button. It is saved on this phone, or to your account if you sign in.')}
      </T>
    </View>
  );
}
