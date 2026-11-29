// Messages: every conversation you're in, as a buyer or a seller, newest first.
import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';

import { ago, ListingPhoto, SignInPrompt } from '@/components/market';
import { Alert, AlertText, T } from '@/components/ui';
import { Fonts, Gutter, MaxWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/lib/i18n';
import { inbox, personName, type Conversation } from '@/lib/market';
import { useStore } from '@/lib/store';

export default function Inbox() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const [list, setList] = useState<Conversation[] | null>(null);
  const [err, setErr] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setList(await inbox());
      setErr(false);
    } catch {
      setErr(true);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      if (S.user) load();
    }, [load, S.user]),
  );

  if (!S.user)
    return (
      <View style={{ flex: 1, backgroundColor: c.screen, padding: Gutter, paddingTop: 20 }}>
        <Stack.Screen options={{ title: L('Mensajes', 'Messages') }} />
        <SignInPrompt why={L('Inicia sesión para ver tus mensajes.', 'Sign in to see your messages.')} />
      </View>
    );
  const me = S.user.uid;

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: c.screen }}
      contentContainerStyle={{ padding: Gutter, gap: 4, maxWidth: MaxWidth, width: '100%', alignSelf: 'center' }}
      data={list || []}
      keyExtractor={(x) => x.id}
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
      ListHeaderComponent={
        <>
          <Stack.Screen options={{ title: L('Mensajes', 'Messages') }} />
          {err && (
            <Alert kind="danger" style={{ marginBottom: 12 }}>
              <AlertText kind="danger">{L('No pudimos cargar tus mensajes. Desliza hacia abajo para reintentar.', "We couldn't load your messages. Pull down to retry.")}</AlertText>
            </Alert>
          )}
        </>
      }
      ListEmptyComponent={
        list ? (
          <T muted style={{ textAlign: 'center', paddingVertical: 32 }}>
            {L('Aún no tienes mensajes. Escríbele a un vendedor desde una publicación.', 'No messages yet. Message a seller from a listing.')}
          </T>
        ) : (
          <ActivityIndicator color={c.muted} style={{ paddingVertical: 32 }} />
        )
      }
      renderItem={({ item }) => {
        const selling = item.seller_id === me;
        const other = selling ? item.buyer : item.seller;
        const last = item.messages[0];
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(('/market/chat/' + item.id) as never)}
            style={({ pressed }) => ({ flexDirection: 'row', gap: 12, paddingVertical: 10, alignItems: 'center', opacity: pressed ? 0.7 : 1 })}>
            <ListingPhoto path={item.listing?.photos[0]} type="other" size={56} radius={10} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={1} style={{ fontFamily: Fonts.body700, fontSize: 15.2, color: c.ink }}>
                {personName(other, L('Usuario de Revive', 'Revive user')) + ' · ' + (item.listing?.title || L('Publicación', 'Listing'))}
              </Text>
              <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 13.6, color: c.muted }}>
                {last ? (last.sender_id === me ? L('Tú: ', 'You: ') : '') + last.body : L('Sin mensajes', 'No messages')}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <T v="small" muted style={{ fontSize: 12 }}>{ago(item.last_message_at, L)}</T>
              <T v="small" style={{ fontSize: 11.5, color: selling ? c.give : c.repair }}>{selling ? L('Vendes', 'Selling') : L('Compras', 'Buying')}</T>
            </View>
          </Pressable>
        );
      }}
    />
  );
}
