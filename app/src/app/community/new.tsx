// Share a project on the Community tab: photos, a title, what the old device was,
// and the story of what you made from it.
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CamIcon } from '@/components/art';
import { CameraModal } from '@/components/camera-modal';
import { SignInPrompt } from '@/components/market';
import { ActionSheet, toast } from '@/components/sheet';
import { Alert, AlertText, Btn, Field, Input, Select, T } from '@/components/ui';
import { Gutter, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { createPost, MAX_POST_PHOTOS } from '@/lib/community';
import { ALL, TYPES, type DeviceType } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { prepareListingPhoto, type PreparedImage } from '@/lib/image';
import { useStore } from '@/lib/store';

export default function NewPost() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const [photos, setPhotos] = useState<PreparedImage[]>([]);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<DeviceType>('laptop');
  const [body, setBody] = useState('');
  const [sheet, setSheet] = useState(false);
  const [cam, setCam] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // The camera reads the count while it's open, when this render's `photos` is stale.
  const count = useRef(0);

  if (!S.user) {
    return (
      <View style={{ flex: 1, backgroundColor: c.screen, padding: Gutter, paddingTop: 20 }}>
        <Stack.Screen options={{ title: L('Compartir un proyecto', 'Share a project') }} />
        <SignInPrompt why={L('Inicia sesión para compartir en la comunidad.', 'Sign in to share with the community.')} />
      </View>
    );
  }
  const uid = S.user.uid;

  const setAll = (next: PreparedImage[]) => {
    count.current = next.length;
    return next;
  };
  const addUris = async (uris: string[]) => {
    const out: PreparedImage[] = [];
    for (const u of uris) {
      try {
        out.push(await prepareListingPhoto(u));
      } catch {
        setErr(L('No pudimos leer una de las fotos. Prueba con otra.', "We couldn't read one of the photos. Try another."));
      }
    }
    setPhotos((p) => setAll(p.concat(out).slice(0, MAX_POST_PHOTOS)));
  };
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX_POST_PHOTOS - photos.length, quality: 1 });
    if (!r.canceled) addUris(r.assets.map((a) => a.uri));
  };

  const ok = title.trim().length >= 3 && photos.length > 0;

  const submit = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setErr('');
    try {
      const id = await createPost(uid, { title: title.trim(), device_type: type, body: body.trim() }, photos);
      toast(L('Compartido en la comunidad', 'Shared with the community'));
      router.replace(('/community/' + id) as never);
    } catch {
      setErr(L('No se pudo publicar. Revisa tu conexión e intenta de nuevo.', "Couldn't post. Check your connection and try again."));
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.screen }}
      contentContainerStyle={{ padding: Gutter, paddingBottom: 48, gap: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <Stack.Screen options={{ title: L('Compartir un proyecto', 'Share a project') }} />

      <Field label={L('Fotos', 'Photos')} hint={photos.length + ' / ' + MAX_POST_PHOTOS}>
        <View style={styles.thumbs}>
          {photos.map((p, i) => (
            <View key={p.uri} style={[styles.thumb, { backgroundColor: c.sageSoft }]}>
              <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={L('Quitar', 'Remove')}
                hitSlop={6}
                onPress={() => setPhotos((x) => setAll(x.filter((_, j) => j !== i)))}
                style={[styles.x, { backgroundColor: c.navbg }]}>
                <Text style={{ color: c.navink, fontSize: 15, lineHeight: 17 }}>×</Text>
              </Pressable>
            </View>
          ))}
          {photos.length < MAX_POST_PHOTOS && (
            <Pressable accessibilityRole="button" accessibilityLabel={L('Agregar fotos', 'Add photos')} onPress={() => setSheet(true)} style={[styles.thumb, styles.add, { borderColor: c.line }]}>
              <CamIcon color={c.muted} />
              <T v="small" muted>{L('Agregar', 'Add')}</T>
            </Pressable>
          )}
        </View>
      </Field>
      <T v="small" muted style={{ marginTop: -8 }}>
        {L('Muestra lo que hiciste. Evita caras, documentos y pantallas con datos personales.', 'Show what you made. Avoid faces, documents and screens with personal data.')}
      </T>

      <Field label={L('Título', 'Title')}>
        <Input value={title} onChangeText={setTitle} maxLength={80} placeholder={L('Ej.: Mi notebook sin pantalla ahora es un servidor', 'E.g. My screenless laptop is now a home server')} />
      </Field>

      <Field label={L('¿Qué era antes?', 'What was it before?')}>
        <Select value={type} label={L('Aparato', 'Device')} onChange={setType} options={ALL.map((t) => [t, L(TYPES[t][0], TYPES[t][1])] as [DeviceType, string])} />
      </Field>

      <Field label={L('Cuéntanos cómo lo hiciste', 'Tell us how you did it')} hint={L('opcional', 'optional')}>
        <Input
          value={body}
          onChangeText={setBody}
          maxLength={2000}
          multiline
          style={{ minHeight: 120, textAlignVertical: 'top' }}
          placeholder={L('Qué tenías, qué hiciste, qué usaste y algún consejo.', 'What you had, what you did, what you used, and any tips.')}
        />
      </Field>

      {!!err && (
        <Alert kind="danger">
          <AlertText kind="danger">{err}</AlertText>
        </Alert>
      )}

      <Btn disabled={!ok || busy} onPress={submit} style={{ alignSelf: 'stretch', paddingVertical: 14 }}>
        {busy ? L('Publicando…', 'Posting…') : L('Publicar', 'Post')}
      </Btn>
      {!photos.length && <T v="small" muted style={{ textAlign: 'center' }}>{L('Agrega al menos una foto.', 'Add at least one photo.')}</T>}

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
          max: MAX_POST_PHOTOS,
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
});
