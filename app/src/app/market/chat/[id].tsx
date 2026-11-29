// One conversation about a listing, between its seller and a buyer or reseller.
// New messages arrive live (Supabase Realtime).
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ago, ListingPhoto } from '@/components/market';
import { Alert, AlertText, Btn, Input, T } from '@/components/ui';
import { Fonts, Gutter } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/lib/i18n';
import { fmtPrice, getConversation, personName, messages as loadMessages, onMessage, send, type Conversation, type Message } from '@/lib/market';
import { setOpenChat } from '@/lib/notify';
import { useStore } from '@/lib/store';

export default function Chat() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const headerHeight = useHeaderHeight();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [conv, setConv] = useState<Conversation | null | undefined>(undefined);
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const list = useRef<ComponentRef<typeof FlatList<Message>>>(null);
  const me = S.user?.uid;

  // While this chat is open, its messages don't also pop up as notifications.
  useEffect(() => {
    setOpenChat(id);
    return () => setOpenChat(null);
  }, [id]);

  useEffect(() => {
    getConversation(id).then(setConv).catch(() => setConv(null));
    loadMessages(id)
      .then(setMsgs)
      .catch(() => setErr(L('No pudimos cargar los mensajes.', "We couldn't load the messages.")));
    // Add live messages once; our own sends arrive here too, so skip ids we have.
    return onMessage(id, (m) => setMsgs((xs) => (xs.some((x) => x.id === m.id) ? xs : xs.concat(m))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const submit = async () => {
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    setErr('');
    try {
      const m = await send(id, body);
      setMsgs((xs) => (xs.some((x) => x.id === m.id) ? xs : xs.concat(m)));
      setDraft('');
    } catch {
      setErr(L('No se pudo enviar. Intenta de nuevo.', "Couldn't send. Try again."));
    }
    setBusy(false);
  };

  const other = conv ? (conv.seller_id === me ? conv.buyer : conv.seller) : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.screen }} behavior="padding" keyboardVerticalOffset={headerHeight}>
      <Stack.Screen options={{ title: conv ? personName(other, L('Usuario de Revive', 'Revive user')) : L('Conversación', 'Conversation') }} />
      <SafeAreaView edges={['bottom']} style={{ flex: 1 }}>
        {conv?.listing && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(('/market/' + conv.listing!.id) as never)}
            style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, paddingHorizontal: Gutter, borderBottomWidth: 1, borderBottomColor: c.line, backgroundColor: c.surface }}>
            <ListingPhoto path={conv.listing.photos[0]} type="other" size={44} radius={8} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ fontFamily: Fonts.body600, fontSize: 14.4, color: c.ink }}>{conv.listing.title}</Text>
              <T v="small" muted>
                {fmtPrice(conv.listing.price_clp, L('Gratis', 'Free'))}
                {conv.listing.status === 'sold' ? ' · ' + L('Vendido', 'Sold') : conv.listing.status === 'removed' ? ' · ' + L('Retirado', 'Removed') : ''}
              </T>
            </View>
          </Pressable>
        )}
        <FlatList
          ref={list}
          style={{ flex: 1 }}
          data={msgs}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: Gutter, gap: 8 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            conv === null ? <T muted>{L('Esta conversación no existe o no tienes acceso.', "This conversation doesn't exist or you can't see it.")}</T> : undefined
          }
          renderItem={({ item }) => {
            const mine = item.sender_id === me;
            return (
              <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%', gap: 2 }}>
                <View
                  style={{
                    backgroundColor: mine ? c.forest : c.surface,
                    borderColor: c.line,
                    borderWidth: mine ? 0 : 1,
                    borderRadius: 16,
                    borderBottomRightRadius: mine ? 4 : 16,
                    borderBottomLeftRadius: mine ? 16 : 4,
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                  }}>
                  <Text style={{ fontFamily: Fonts.body, fontSize: 15, lineHeight: 21, color: mine ? c.forestInk : c.ink }}>{item.body}</Text>
                </View>
                <T v="small" muted style={{ fontSize: 11, alignSelf: mine ? 'flex-end' : 'flex-start' }}>{ago(item.created_at, L)}</T>
              </View>
            );
          }}
        />
        {!!err && (
          <Alert kind="danger" style={{ marginHorizontal: Gutter }}>
            <AlertText kind="danger">{err}</AlertText>
          </Alert>
        )}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', padding: 10, paddingHorizontal: Gutter, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.surface }}>
          <Input
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={2000}
            placeholder={L('Escribe un mensaje…', 'Write a message…')}
            style={{ flex: 1, minHeight: 44, maxHeight: 120, paddingTop: 10 }}
            editable={conv !== null}
          />
          <Btn sm disabled={!draft.trim() || busy || conv === null} onPress={submit} style={{ alignSelf: 'center' }}>
            {L('Enviar', 'Send')}
          </Btn>
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
