// Chat: diagnose a device by talking it through, with photos or a short video.
// Logic in lib/diagnose.ts; same API calls as the device form's AI check.
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AiBoxNote, ObsView } from '@/components/ai-box';
import { CamIcon } from '@/components/art';
import { CameraModal } from '@/components/camera-modal';
import { ActionSheet } from '@/components/sheet';
import { AiTag, Alert, AlertText, Btn, Checkbox, Chips, Input, Link, Row, Skeleton, T } from '@/components/ui';
import { Fonts, Gutter, MaxWidth, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { API_BASE } from '@/lib/api';
import { ALL, TYPES, type DeviceType } from '@/lib/data';
import { addPicked, addShot, removePending, send, setType, startOver, stop, stripFlag } from '@/lib/diagnose';
import { useLang } from '@/lib/i18n';
import { commit, MAX_PENDING, useStore } from '@/lib/store';

export default function Chat() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const d = S.diag;
  const headerHeight = useHeaderHeight();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [sheet, setSheet] = useState(false);
  const [camOpen, setCamOpen] = useState(false);

  const typeName = d.type ? L(TYPES[d.type][0], TYPES[d.type][1]) : '';
  const started = d.turns.length > 0;
  const room = MAX_PENDING - d.pending.length;
  const canSend = !!API_BASE && !!d.type && !d.busy && (!!d.draft.trim() || d.pending.length > 0) && (!d.pending.length || d.consent);

  const upload = async () => {
    if (room <= 0) return;
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: room,
      quality: 1,
    });
    if (!r.canceled) addPicked(r.assets, L);
  };

  const bubble = (children: ReactNode, key?: string | number) => (
    <View key={key} style={[styles.bubble, { backgroundColor: c.surface, borderColor: c.line }]}>
      {children}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior="padding" keyboardVerticalOffset={headerHeight}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onContentSizeChange={() => started && scroll.current?.scrollToEnd({ animated: true })}>
        <T v="h2" style={{ fontSize: 24, lineHeight: 26 }}>{L('¿Qué le pasa a tu aparato?', "What's wrong with your device?")}</T>
        <T v="lead" style={{ fontSize: 16, lineHeight: 24 }}>
          {L(
            'Cuéntale a la IA qué pasa o muéstrale fotos o un video corto. Te hace algunas preguntas y te explica las causas probables, cada una con una revisión segura.',
            'Tell the AI what is happening, or show it photos or a short video. It asks a few questions and explains the likely causes, each with a safe check.',
          )}
        </T>

        {!API_BASE && <AiBoxNote />}

        {started ? (
          <Row>
            <T v="small" muted>{typeName}</T>
            <T v="small" muted>·</T>
            <T v="small">
              <Link onPress={startOver}>{L('Empezar de nuevo', 'Start over')}</Link>
            </T>
          </Row>
        ) : (
          <View style={{ gap: 8 }}>
            <T v="label">{L('¿Qué aparato es?', 'Which device is it?')}</T>
            <Chips<DeviceType | ''>
              options={ALL.map((t) => [t, L(TYPES[t][0], TYPES[t][1])] as [DeviceType, string])}
              value={d.type || ''}
              onChange={(t) => t && setType(t)}
            />
          </View>
        )}

        {!!d.type &&
          !started &&
          bubble(
            <>
              <AiTag />
              <T style={styles.msg}>
                {L(
                  '¿Qué le pasa a tu ' + typeName.toLowerCase() + '? Descríbelo, o agrega una foto o un video corto.',
                  "What's going on with your " + typeName.toLowerCase() + '? Describe it, or add a photo or a short video.',
                )}
              </T>
            </>,
          )}

        {d.turns.map((t, i) =>
          t.role === 'user' ? (
            <View key={i} style={{ gap: 10 }}>
              <View style={[styles.user, { backgroundColor: c.forest }]}>
                {t.images.length > 0 && (
                  <View style={styles.thumbs}>
                    {t.images.map((uri) => (
                      <Image key={uri} source={{ uri }} style={styles.sentThumb} contentFit="cover" />
                    ))}
                  </View>
                )}
                {!!t.text && <Text style={[styles.msg, { fontFamily: Fonts.body, color: c.forestInk }]}>{t.text}</Text>}
              </View>
              {t.obs && bubble(<ObsView o={t.obs} />)}
            </View>
          ) : (
            bubble(
              <>
                <AiTag />
                <T style={styles.msg}>{stripFlag(t.text)}</T>
              </>,
              i,
            )
          ),
        )}

        {d.busy &&
          bubble(
            <>
              <Row>
                <ActivityIndicator size="small" color={c.muted} />
                <T style={{ flex: 1, fontSize: 14.4 }}>{d.status || L('La IA está pensando', 'The AI is thinking')}</T>
                <Link onPress={stop}>{L('Detener', 'Stop')}</Link>
              </Row>
              <Skeleton lines={3} />
            </>,
          )}

        {!!d.err && (
          <Alert kind="danger">
            <AlertText kind="danger">{d.err}</AlertText>
          </Alert>
        )}

        {started && (
          <T v="small" muted>
            {L('Es una estimación de IA. Puede equivocarse y no reemplaza a un técnico.', 'This is an AI estimate. It can be wrong and does not replace a repairer.')}
          </T>
        )}
      </ScrollView>

      {d.unsafe && (
        <View accessibilityRole="alert" style={[styles.safety, { backgroundColor: c.dangerSoft, borderTopColor: c.danger }]}>
          <T v="small" bold color={c.danger}>{L('Alto: esto puede ser peligroso', 'Stop: this may be unsafe')}</T>
          <T v="small">
            {L(
              'Si está hinchado, caliente, echando humo o mojado, no lo cargues, no lo uses ni lo abras. Desenchúfalo si es seguro. Puedes seguir preguntando, por ejemplo sobre tus datos o dónde llevarlo.',
              'If it is swollen, hot, smoking or wet, don’t charge, use or open it. Unplug it if that is safe. You can keep asking, for example about your data or where to take it.',
            )}
          </T>
        </View>
      )}

      <View style={[styles.composer, { backgroundColor: c.surface, borderTopColor: c.line }]}>
        {d.pending.length > 0 && (
          <>
            <View style={styles.thumbs}>
              {d.pending.map((m, i) => (
                <View key={m.uri} style={[styles.thumb, { backgroundColor: c.bg }]}>
                  <Image source={{ uri: m.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={L('Quitar', 'Remove')}
                    hitSlop={6}
                    onPress={() => removePending(i)}
                    style={[styles.x, { backgroundColor: c.navbg }]}>
                    <Text style={{ color: c.navink, fontSize: 15, lineHeight: 17 }}>×</Text>
                  </Pressable>
                </View>
              ))}
            </View>
            {!d.consent && (
              <Checkbox
                checked={d.consent}
                onChange={(v) => {
                  d.consent = v;
                  commit();
                }}>
                <T v="small" style={{ fontSize: 12.8, lineHeight: 18 }}>
                  {L(
                    'Entiendo que estas imágenes se envían al servidor de Revive y a su modelo de IA solo para esta revisión, y que Revive no las guarda. Evitaré mostrar caras, documentos o pantallas con datos personales.',
                    'I understand these images are sent to the Revive server and its AI model only for this check, and that Revive does not keep them. I will avoid showing faces, documents or screens with personal data.',
                  )}
                </T>
              </Checkbox>
            )}
          </>
        )}
        {!!d.status && !d.busy && <T v="small" muted>{d.status}</T>}
        <View style={styles.inputRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={L('Agregar fotos o video', 'Add photos or video')}
            disabled={!d.type || d.busy || room <= 0 || !API_BASE}
            onPress={() => setSheet(true)}
            style={({ pressed }) => [
              styles.iconBtn,
              { borderColor: c.line, opacity: !d.type || d.busy || room <= 0 || !API_BASE ? 0.45 : pressed ? 0.7 : 1 },
            ]}>
            <CamIcon color={c.ink} />
          </Pressable>
          <Input
            value={d.draft}
            onChangeText={(t) => {
              d.draft = t;
              commit();
            }}
            multiline
            maxLength={500}
            autoComplete="off"
            editable={!!d.type && !d.busy && !!API_BASE}
            placeholder={d.type ? L('Escribe qué pasa…', 'Describe what is happening…') : L('Primero elige el aparato', 'Choose the device first')}
            style={styles.input}
          />
          <Btn sm disabled={!canSend} onPress={() => send(L)} style={{ marginBottom: 2 }}>
            {L('Enviar', 'Send')}
          </Btn>
        </View>
      </View>

      <ActionSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title={L('Fotos o video', 'Photos or video')}
        cancel={L('Cancelar', 'Cancel')}
        actions={[
          { label: L('Tomar foto o video', 'Take photo or video'), onPress: () => setCamOpen(true) },
          { label: L('Subir fotos o video', 'Upload photos or video'), onPress: upload },
        ]}
      />
      <CameraModal
        visible={camOpen}
        onClose={() => setCamOpen(false)}
        target={{ count: () => S.diag.pending.length, max: MAX_PENDING, onShot: addShot }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: Gutter, paddingTop: 20, paddingBottom: 24, gap: 14, width: '100%', maxWidth: MaxWidth, alignSelf: 'center' },
  msg: { fontSize: 14.4, lineHeight: 22 },
  bubble: { borderWidth: 1, borderRadius: Radius.md, paddingVertical: 12, paddingHorizontal: 14, gap: 8, maxWidth: '92%' },
  user: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    gap: 8,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sentThumb: { width: 64, height: 64, borderRadius: 8 },
  thumb: { width: 60, height: 60, borderRadius: 9, overflow: 'hidden' },
  x: { position: 'absolute', top: 3, right: 3, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  safety: { paddingHorizontal: Gutter, paddingVertical: 10, gap: 4, borderTopWidth: 2 },
  composer: { borderTopWidth: 1, paddingHorizontal: Gutter, paddingVertical: 10, gap: 8 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  iconBtn: { width: 44, height: 44, borderRadius: Radius.input, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 44, maxHeight: 120, paddingTop: 10 },
});
