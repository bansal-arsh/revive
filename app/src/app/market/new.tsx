// Sell or give away a device on the marketplace. Opened from "Sell" on the
// Marketplace tab, or from a device in My Drawer (?device=<id> fills the form in).
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CamIcon } from '@/components/art';
import { CameraModal } from '@/components/camera-modal';
import { SignInPrompt } from '@/components/market';
import { ActionSheet, toast } from '@/components/sheet';
import { Alert, AlertText, Btn, Field, Input, Row, Select, T, Toggle } from '@/components/ui';
import { Gutter, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ALL, COMUNAS, CONDS, TYPES, type Condition, type DeviceType } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { prepareListingPhoto, type PreparedImage } from '@/lib/image';
import { createListing, MAX_PHOTOS } from '@/lib/market';
import { findDevice, homeComuna, useStore } from '@/lib/store';

export default function NewListing() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const { device } = useLocalSearchParams<{ device?: string }>();
  const d = device ? findDevice(device) : null;

  const [photos, setPhotos] = useState<PreparedImage[]>([]);
  const [title, setTitle] = useState(d ? [d.brand, d.model].filter(Boolean).join(' ') || L(TYPES[d.type][0], TYPES[d.type][1]) : '');
  const [free, setFree] = useState(d ? d.route === 'give_away' : false);
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<DeviceType>(d ? d.type : 'phone');
  const [condition, setCondition] = useState<Condition>(d ? d.condition : 'unknown');
  const [comuna, setComuna] = useState(d?.comuna || homeComuna());
  const [description, setDescription] = useState(d?.cause || '');
  const [sheet, setSheet] = useState(false);
  const [cam, setCam] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // The camera reads the count while recording, when this render's `photos` is stale,
  // so every change to `photos` also updates it.
  const count = useRef(0);

  if (!S.user) {
    return (
      <View style={{ flex: 1, backgroundColor: c.screen, padding: Gutter, paddingTop: 20 }}>
        <Stack.Screen options={{ title: L('Vender', 'Sell') }} />
        <SignInPrompt why={L('Inicia sesión para publicar en el mercado.', 'Sign in to list on the marketplace.')} />
      </View>
    );
  }
  const uid = S.user.uid;

  const addUris = async (uris: string[]) => {
    const out: PreparedImage[] = [];
    for (const u of uris) {
      try {
        out.push(await prepareListingPhoto(u));
      } catch {
        setErr(L('No pudimos leer una de las fotos. Prueba con otra.', "We couldn't read one of the photos. Try another."));
      }
    }
    setPhotos((p) => {
      const next = p.concat(out).slice(0, MAX_PHOTOS);
      count.current = next.length;
      return next;
    });
  };

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX_PHOTOS - photos.length, quality: 1 });
    if (!r.canceled) addUris(r.assets.map((a) => a.uri));
  };

  const n = Number(price.replace(/\D/g, ''));
  const ok = title.trim().length >= 3 && (free || n > 0);

  const submit = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setErr('');
    try {
      const id = await createListing(
        uid,
        { title: title.trim(), description: description.trim(), category, condition, comuna, price_clp: free ? null : n },
        photos,
      );
      toast(L('Publicado en el mercado', 'Listed on the marketplace'));
      router.replace(('/market/' + id) as never);
    } catch {
      setErr(L('No se pudo publicar. Revisa tu conexión e intenta de nuevo.', "Couldn't publish. Check your connection and try again."));
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.screen }}
      contentContainerStyle={{ padding: Gutter, paddingBottom: 48, gap: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <Stack.Screen options={{ title: free ? L('Regalar un aparato', 'Give away a device') : L('Vender un aparato', 'Sell a device') }} />

      <Field label={L('Fotos', 'Photos')} hint={photos.length + ' / ' + MAX_PHOTOS}>
        <View style={styles.thumbs}>
          {photos.map((p, i) => (
            <View key={p.uri} style={[styles.thumb, { backgroundColor: c.sageSoft }]}>
              <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              {i === 0 && (
                <View style={[styles.cover, { backgroundColor: c.navbg }]}>
                  <Text style={{ color: c.navink, fontSize: 10 }}>{L('Portada', 'Cover')}</Text>
                </View>
              )}
              <Pressable accessibilityRole="button" accessibilityLabel={L('Quitar', 'Remove')} hitSlop={6} onPress={() => setPhotos((x) => {
                const next = x.filter((_, j) => j !== i);
                count.current = next.length;
                return next;
              })} style={[styles.x, { backgroundColor: c.navbg }]}>
                <Text style={{ color: c.navink, fontSize: 15, lineHeight: 17 }}>×</Text>
              </Pressable>
            </View>
          ))}
          {photos.length < MAX_PHOTOS && (
            <Pressable accessibilityRole="button" accessibilityLabel={L('Agregar fotos', 'Add photos')} onPress={() => setSheet(true)} style={[styles.thumb, styles.add, { borderColor: c.line }]}>
              <CamIcon color={c.muted} />
              <T v="small" muted>{L('Agregar', 'Add')}</T>
            </Pressable>
          )}
        </View>
      </Field>
      <T v="small" muted style={{ marginTop: -8 }}>
        {L('Muestra el aparato y cualquier daño. Evita caras, documentos y pantallas con datos personales.', 'Show the device and any damage. Avoid faces, documents and screens with personal data.')}
      </T>

      <Field label={L('Título', 'Title')}>
        <Input value={title} onChangeText={setTitle} maxLength={80} placeholder={L('Ej.: Notebook Lenovo con batería nueva', 'E.g. Lenovo laptop with a new battery')} />
      </Field>

      <Toggle label={L('Lo regalo', "I'm giving it away")} sub={L('Gratis para quien lo retire', 'Free to whoever picks it up')} value={free} onChange={setFree} />
      {!free && (
        <Field label={L('Precio (CLP)', 'Price (CLP)')}>
          <Input value={price ? '$' + (n ? n.toLocaleString('es-CL') : '') : ''} onChangeText={setPrice} keyboardType="number-pad" placeholder="$0" />
        </Field>
      )}

      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <Field label={L('Tipo', 'Type')} style={{ flex: 1, minWidth: 150 }}>
          <Select value={category} label={L('Tipo', 'Type')} onChange={setCategory} options={ALL.map((t) => [t, L(TYPES[t][0], TYPES[t][1])] as [DeviceType, string])} />
        </Field>
        <Field label={L('Estado', 'Condition')} style={{ flex: 1, minWidth: 150 }}>
          <Select value={condition} label={L('Estado', 'Condition')} onChange={setCondition} options={(Object.keys(CONDS) as Condition[]).map((k) => [k, L(CONDS[k][0], CONDS[k][1])] as [Condition, string])} />
        </Field>
      </Row>

      <Field label={L('Comuna para retirar', 'Pick-up comuna')}>
        <Select value={comuna} label={L('Comuna', 'Comuna')} onChange={setComuna} options={COMUNAS.map((x) => [x, x] as [string, string])} />
      </Field>

      <Field label={L('Descripción', 'Description')} hint={L('opcional', 'optional')}>
        <Input
          value={description}
          onChangeText={setDescription}
          maxLength={2000}
          multiline
          style={{ minHeight: 96, textAlignVertical: 'top' }}
          placeholder={L('Qué funciona, qué falla, qué incluye (cargador, caja…)', "What works, what doesn't, what's included (charger, box…)")}
        />
      </Field>

      <Alert kind="warn">
        <AlertText kind="warn">
          {L(
            'Antes de entregarlo, respalda y borra tus datos y cierra tus cuentas. Un reinicio de fábrica borra todo lo que tenga el aparato.',
            'Before handing it over, back up and wipe your data and sign out of your accounts. A factory reset erases everything on the device.',
          )}
        </AlertText>
      </Alert>

      {!!err && (
        <Alert kind="danger">
          <AlertText kind="danger">{err}</AlertText>
        </Alert>
      )}

      <Btn disabled={!ok || busy} onPress={submit} style={{ alignSelf: 'stretch', paddingVertical: 14 }}>
        {busy ? L('Publicando…', 'Publishing…') : L('Publicar', 'Publish')}
      </Btn>

      <ActionSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title={L('Fotos', 'Photos')}
        cancel={L('Cancelar', 'Cancel')}
        actions={[
          { label: L('Tomar foto', 'Take photo'), onPress: () => setCam(true) },
          { label: L('Elegir de la galería', 'Choose from gallery'), onPress: pick },
        ]}
      />
      <CameraModal
        visible={cam}
        onClose={() => setCam(false)}
        target={{
          count: () => count.current,
          max: MAX_PHOTOS,
          onShot: async (uri) => {
            await addUris([uri]);
            return true;
          },
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 92, height: 92, borderRadius: Radius.sm, overflow: 'hidden' },
  add: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4 },
  x: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  cover: { position: 'absolute', left: 4, bottom: 4, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 },
});
