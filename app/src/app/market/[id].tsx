// One listing: photos, price, details and the seller, with a box to message the
// seller ("Is it still available?"), or Open chat once you have. The seller sees
// Mark as sold and Remove instead.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert as Dialog, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { ago, ConditionPill, ListingPhoto, PersonLine, SignInPrompt } from '@/components/market';
import { Alert, AlertText, Btn, Card, Input, Row, T } from '@/components/ui';
import { Fonts, Gutter, MaxWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { TYPES } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { findConversation, fmtPrice, getListing, openConversation, removeListing, send, setListingStatus, type Listing } from '@/lib/market';
import { useStore } from '@/lib/store';

export default function ListingScreen() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const [l, setL] = useState<Listing | null | undefined>(undefined);
  const [page, setPage] = useState(0);
  // null until the person types: shows the suggested first message in their language.
  const [typed, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // Your conversation with the seller about this listing: undefined while checking, null if none yet.
  const [conv, setConv] = useState<string | null | undefined>(undefined);
  const uid = S.user?.uid;

  const load = useCallback(() => {
    getListing(id)
      .then(setL)
      .catch(() => setL(null));
  }, [id]);
  useEffect(load, [load]);

  useEffect(() => {
    if (!uid) return;
    findConversation(uid, id)
      .then(setConv)
      .catch(() => setConv(null)); // if the check fails, offer the message box as before
  }, [uid, id]);

  const msg = typed ?? L('Hola, ¿sigue disponible?', 'Hi, is this still available?');
  const w = Math.min(width, MaxWidth);
  const mine = !!l && !!S.user && S.user.uid === l.seller_id;
  const openChat = () => conv && router.push(('/market/chat/' + conv) as never);

  const message = async () => {
    if (!l || !S.user || !msg.trim()) return;
    setBusy(true);
    setErr('');
    try {
      const c = await openConversation(S.user.uid, l);
      await send(c, msg);
      setConv(c);
      router.push(('/market/chat/' + c) as never);
    } catch {
      setErr(L('No se pudo enviar. Intenta de nuevo.', "Couldn't send. Try again."));
    }
    setBusy(false);
  };

  const status = async (s: 'active' | 'sold') => {
    if (!l) return;
    setBusy(true);
    try {
      await setListingStatus(l.id, s);
      setL({ ...l, status: s });
    } catch {
      setErr(L('No se pudo guardar. Intenta de nuevo.', "Couldn't save. Try again."));
    }
    setBusy(false);
  };

  const remove = () =>
    Dialog.alert(L('¿Retirar esta publicación?', 'Remove this listing?'), L('Deja de aparecer en el mercado. Tus conversaciones se mantienen.', 'It stops showing on the marketplace. Your conversations stay.'), [
      { text: L('Cancelar', 'Cancel'), style: 'cancel' },
      {
        text: L('Retirar', 'Remove'),
        style: 'destructive',
        onPress: async () => {
          try {
            await removeListing(id);
            router.back();
          } catch {
            setErr(L('No se pudo retirar. Intenta de nuevo.', "Couldn't remove it. Try again."));
          }
        },
      },
    ]);

  if (l === undefined)
    return (
      <View style={{ flex: 1, backgroundColor: c.screen, alignItems: 'center', justifyContent: 'center' }}>
        <Stack.Screen options={{ title: '' }} />
        <ActivityIndicator color={c.muted} />
      </View>
    );
  if (!l)
    return (
      <View style={{ flex: 1, backgroundColor: c.screen, padding: Gutter }}>
        <Stack.Screen options={{ title: L('Publicación', 'Listing') }} />
        <T muted>{L('Esta publicación ya no está disponible.', 'This listing is no longer available.')}</T>
      </View>
    );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.screen }} contentContainerStyle={{ paddingBottom: 40, maxWidth: MaxWidth, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Stack.Screen options={{ title: L(TYPES[l.category][0], TYPES[l.category][1]) }} />

      {/* Photos: swipe sideways, like a marketplace listing. */}
      <View>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / w))}>
          {(l.photos.length ? l.photos : ['']).map((p, i) => (
            <ListingPhoto key={p || i} path={p || undefined} type={l.category} size={w} height={Math.round(w * 0.85)} radius={0} />
          ))}
        </ScrollView>
        {l.photos.length > 1 && (
          <View style={{ position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 6 }}>
            {l.photos.map((p, i) => (
              <View key={p} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.5)' }} />
            ))}
          </View>
        )}
      </View>

      <View style={{ paddingHorizontal: Gutter, paddingTop: 16, gap: 14 }}>
        <View style={{ gap: 4 }}>
          <T v="h2" style={{ fontSize: 22, lineHeight: 26 }}>{l.title}</T>
          <Text style={{ fontFamily: Fonts.body700, fontSize: 20, color: c.ink }}>{fmtPrice(l.price_clp, L('Gratis', 'Free'))}</Text>
          <T v="small" muted>{L('Publicado ', 'Listed ') + ago(l.created_at, L) + L(' en ', ' in ') + l.comuna}</T>
        </View>

        {l.status !== 'active' && (
          <Alert kind="warn">
            <AlertText kind="warn">{l.status === 'sold' ? L('Marcado como vendido.', 'Marked as sold.') : L('Esta publicación fue retirada.', 'This listing was removed.')}</AlertText>
          </Alert>
        )}

        {mine ? (
          <Card style={{ gap: 10 }}>
            <T v="h4">{L('Es tu publicación', 'This is your listing')}</T>
            <Row>
              {l.status === 'active' ? (
                <Btn sm disabled={busy} onPress={() => status('sold')}>{L('Marcar como vendido', 'Mark as sold')}</Btn>
              ) : (
                <Btn sm disabled={busy} onPress={() => status('active')}>{L('Volver a publicar', 'Mark as available')}</Btn>
              )}
              <Btn sm kind="ghost" onPress={() => router.push('/market/inbox' as never)}>{L('Ver mensajes', 'See messages')}</Btn>
              <Btn sm kind="ghost" onPress={remove}>{L('Retirar', 'Remove')}</Btn>
            </Row>
          </Card>
        ) : S.user && conv ? (
          // Already messaged the seller: go back to that chat (also after it sold).
          <Card style={{ gap: 10 }}>
            <T v="h4">{L('Ya le escribiste al vendedor', "You've messaged the seller")}</T>
            <Btn onPress={openChat} style={{ alignSelf: 'stretch' }}>{L('Abrir chat', 'Open chat')}</Btn>
          </Card>
        ) : l.status === 'active' ? (
          S.user ? (
            conv === undefined ? (
              <ActivityIndicator color={c.muted} style={{ alignSelf: 'flex-start' }} />
            ) : (
              <Card style={{ gap: 10 }}>
                <T v="h4">{L('Envía un mensaje al vendedor', 'Send the seller a message')}</T>
                <Input value={msg} onChangeText={setMsg} maxLength={2000} multiline style={{ minHeight: 44, maxHeight: 120 }} />
                <Btn disabled={busy || !msg.trim()} onPress={message} style={{ alignSelf: 'stretch' }}>
                  {busy ? L('Enviando…', 'Sending…') : L('Enviar', 'Send')}
                </Btn>
              </Card>
            )
          ) : (
            <SignInPrompt why={L('Inicia sesión para escribirle al vendedor.', 'Sign in to message the seller.')} />
          )
        ) : null}

        {!!err && (
          <Alert kind="danger">
            <AlertText kind="danger">{err}</AlertText>
          </Alert>
        )}

        <View style={{ gap: 8 }}>
          <T v="h4">{L('Detalles', 'Details')}</T>
          <Row>
            <ConditionPill l={l} />
            <T v="small" muted>{L(TYPES[l.category][0], TYPES[l.category][1])}</T>
          </Row>
          {!!l.description && <T style={{ fontSize: 15.2, lineHeight: 23 }}>{l.description}</T>}
        </View>

        <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 14 }}>
          <T v="h4">{L('Vendedor', 'Seller')}</T>
          <PersonLine p={l.seller} sub={l.seller ? L('en Revive desde ', 'on Revive since ') + new Date(l.seller.created_at).getFullYear() : undefined} />
        </View>

        <T v="small" muted>
          {L(
            'Revive solo conecta a las personas. Revisa el aparato antes de pagar, reúnanse en un lugar público y borra tus datos antes de entregar un aparato.',
            'Revive only connects people. Check the device before paying, meet in a public place, and wipe your data before handing a device over.',
          )}
        </T>
      </View>
    </ScrollView>
  );
}
