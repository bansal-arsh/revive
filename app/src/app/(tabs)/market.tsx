// Marketplace: people list old devices; others find them and
// message the seller. Laid out like a marketplace feed: actions on top, search,
// category chips, then a two-column grid of listings.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, useWindowDimensions, View } from 'react-native';

import { Icon, type IconName } from '@/components/art';
import { ListingTile, NotConfigured } from '@/components/market';
import { Alert, AlertText, Chips, SearchBar, Select, T } from '@/components/ui';
import { Fonts, Gutter, MaxWidth, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ALL, COMUNAS, TYPES, type DeviceType } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { listListings, type Listing } from '@/lib/market';
import { useStore } from '@/lib/store';
import { configured } from '@/lib/supabase';

const GAP = 12;

export default function Market() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const { width } = useWindowDimensions();
  const [q, setQ] = useState('');
  const { cat } = useLocalSearchParams<{ cat?: string }>();
  const [category, setCategory] = useState<DeviceType | 'all'>('all');
  // Opened from Revo AI with ?cat=phone etc.: show that kind of device.
  const [seenCat, setSeenCat] = useState<string | undefined>(undefined);
  if (cat !== seenCat) {
    setSeenCat(cat);
    if (cat && (ALL as string[]).includes(cat)) setCategory(cat as DeviceType);
  }
  const [comuna, setComuna] = useState<string>('all');
  const [free, setFree] = useState(false);
  const [items, setItems] = useState<Listing[] | null>(null);
  const [err, setErr] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!configured) return;
    try {
      setItems(await listListings({ q, category, comuna, free }));
      setErr(false);
    } catch {
      setErr(true);
    }
  }, [q, category, comuna, free]);

  // Search waits for a pause in typing; filters apply at once.
  useEffect(() => {
    const t = setTimeout(load, q ? 350 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  // Back from posting or editing a listing: show the latest.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const inner = Math.min(width, MaxWidth) - Gutter * 2;
  const tile = (inner - GAP) / 2;
  const signedIn = !!S.user;
  const need = (path: string) => router.push((signedIn ? path : '/settings') as never);

  const header = (
    <View style={{ gap: 12, paddingTop: 16, paddingBottom: 4 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Action icon="plus" label={L('Vender', 'Sell')} primary onPress={() => need('/market/new')} />
        <Action icon="chat" label={L('Mensajes', 'Messages')} onPress={() => need('/market/inbox')} />
        <Action icon="tag" label={L('Mis publicaciones', 'My listings')} onPress={() => need('/market/mine')} />
      </View>
      <SearchBar value={q} onChange={setQ} placeholder={L('Buscar en el mercado', 'Search the marketplace')} />
      <Chips<DeviceType | 'all'>
        value={category}
        onChange={setCategory}
        options={[['all', L('Todo', 'All')] as [DeviceType | 'all', string]].concat(ALL.map((t) => [t, L(TYPES[t][0], TYPES[t][1])] as [DeviceType, string]))}
      />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Select
          small
          style={{ flex: 1 }}
          label={L('Comuna', 'Comuna')}
          value={comuna}
          onChange={setComuna}
          options={[['all', L('Todas las comunas', 'All comunas')] as [string, string]].concat(COMUNAS.map((x) => [x, x] as [string, string]))}
        />
        <Chips<'all' | 'free'> value={free ? 'free' : 'all'} onChange={(v) => setFree(v === 'free')} options={[['free', L('Solo gratis', 'Free only')]]} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 6 }}>
        <T v="h3">{L('Hoy en Santiago', 'Today in Santiago')}</T>
        {items && <T v="small" muted>{L(items.length + ' publicaciones', items.length + ' listings')}</T>}
      </View>
      {err && (
        <Alert kind="danger">
          <AlertText kind="danger">{L('No pudimos cargar el mercado. Revisa tu conexión y desliza hacia abajo para reintentar.', "We couldn't load the marketplace. Check your connection and pull down to retry.")}</AlertText>
        </Alert>
      )}
    </View>
  );

  if (!configured) {
    return (
      <View style={{ flex: 1, backgroundColor: c.screen, padding: Gutter, paddingTop: 20 }}>
        <NotConfigured />
      </View>
    );
  }

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: c.screen }}
      contentContainerStyle={{ paddingHorizontal: Gutter, paddingBottom: 40, width: '100%', maxWidth: MaxWidth, alignSelf: 'center' }}
      data={items || []}
      keyExtractor={(l) => l.id}
      numColumns={2}
      columnWrapperStyle={{ gap: GAP, marginBottom: 18 }}
      renderItem={({ item }) => <ListingTile l={item} width={tile} />}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={{ marginBottom: 12 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={c.muted}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
      ListEmptyComponent={
        items ? (
          <T muted style={{ textAlign: 'center', paddingVertical: 32 }}>
            {q || category !== 'all' || comuna !== 'all' || free
              ? L('Nada coincide con tu búsqueda.', 'Nothing matches your search.')
              : L('Todavía no hay publicaciones. Sé el primero en vender o regalar un aparato.', 'No listings yet. Be the first to sell or give away a device.')}
          </T>
        ) : (
          <ActivityIndicator color={c.muted} style={{ paddingVertical: 32 }} />
        )
      }
    />
  );
}

// The pill buttons along the top (Sell / Messages / My listings).
function Action({ icon, label, onPress, primary }: { icon: IconName; label: string; onPress: () => void; primary?: boolean }) {
  const c = useTheme();
  const fg = primary ? c.forestInk : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: Radius.pill,
        backgroundColor: primary ? c.forest : c.sageSoft,
        opacity: pressed ? 0.8 : 1,
      })}>
      <Icon name={icon} color={fg} size={16} stroke={2.2} />
      <Text style={{ fontFamily: Fonts.body600, fontSize: 13.4, color: fg }}>{label}</Text>
    </Pressable>
  );
}
