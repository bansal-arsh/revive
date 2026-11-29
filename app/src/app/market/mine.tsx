// My listings: what you have for sale or to give away, and what's sold.
import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, useWindowDimensions, View } from 'react-native';

import { ListingTile, SignInPrompt } from '@/components/market';
import { Btn, T } from '@/components/ui';
import { Gutter, MaxWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/lib/i18n';
import { myListings, type Listing } from '@/lib/market';
import { useStore } from '@/lib/store';

export default function Mine() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const { width } = useWindowDimensions();
  const [list, setList] = useState<Listing[] | null>(null);
  const uid = S.user?.uid;

  useFocusEffect(
    useCallback(() => {
      if (uid) myListings(uid).then(setList).catch(() => setList([]));
    }, [uid]),
  );

  if (!uid)
    return (
      <View style={{ flex: 1, backgroundColor: c.screen, padding: Gutter, paddingTop: 20 }}>
        <Stack.Screen options={{ title: L('Mis publicaciones', 'My listings') }} />
        <SignInPrompt why={L('Inicia sesión para ver tus publicaciones.', 'Sign in to see your listings.')} />
      </View>
    );

  const tile = (Math.min(width, MaxWidth) - Gutter * 2 - 12) / 2;
  return (
    <FlatList
      style={{ flex: 1, backgroundColor: c.screen }}
      contentContainerStyle={{ padding: Gutter, maxWidth: MaxWidth, width: '100%', alignSelf: 'center' }}
      data={list || []}
      keyExtractor={(l) => l.id}
      numColumns={2}
      columnWrapperStyle={{ gap: 12, marginBottom: 18 }}
      renderItem={({ item }) => <ListingTile l={item} width={tile} />}
      ListHeaderComponent={
        <View style={{ marginBottom: 16 }}>
          <Stack.Screen options={{ title: L('Mis publicaciones', 'My listings') }} />
          <Btn onPress={() => router.push('/market/new' as never)} style={{ alignSelf: 'flex-start' }}>
            {L('Publicar un aparato', 'List a device')}
          </Btn>
        </View>
      }
      ListEmptyComponent={
        list ? (
          <T muted style={{ textAlign: 'center', paddingVertical: 24 }}>{L('Aún no publicas nada.', "You haven't listed anything yet.")}</T>
        ) : (
          <ActivityIndicator color={c.muted} style={{ paddingVertical: 24 }} />
        )
      }
    />
  );
}
