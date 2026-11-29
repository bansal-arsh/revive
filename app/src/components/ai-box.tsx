// "2 · Photos or video + AI check (optional)" in the device form. Port of the website's renderAi().
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { CamIcon } from '@/components/art';
import { CameraModal } from '@/components/camera-modal';
import { ActionSheet, toast } from '@/components/sheet';
import { AiTag, Alert, AlertText, Btn, Checkbox, Field, Input, Link, Row, Skeleton, T } from '@/components/ui';
import { Fonts, Radius, Zen } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addCameraShot, addMedia, aiAnalyze, aiApply, aiAsk, aiRemove, aiReset, aiSeedQuestion, aiStop, lastReply, limitMsg } from '@/lib/ai';
import { API_BASE, type Observation } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { commit, useStore } from '@/lib/store';

export function AiBox() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const ai = S.ai;
  const [camOpen, setCamOpen] = useState(false);
  const [sheet, setSheet] = useState(false);

  if (!API_BASE) {
    return <AiBoxNote extra={L(' Puedes seguir llenando el formulario sin ella.', ' You can keep filling in the form without it.')} />;
  }

  const openCamera = () => {
    if (ai.media.length >= ai.maxCount) {
      ai.err = limitMsg(L);
      commit();
      return;
    }
    ai.err = '';
    commit();
    setCamOpen(true);
  };

  const upload = async () => {
    const room = ai.maxCount - ai.media.length;
    if (room <= 0) {
      ai.err = limitMsg(L);
      commit();
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: room,
      quality: 1,
    });
    if (!r.canceled) addMedia(r.assets, L);
  };

  const o = ai.obs;
  const bubble = (children: React.ReactNode, key?: string | number) => (
    <View key={key} style={[styles.bubble, { backgroundColor: '#FFFFFFCC', borderColor: Zen.glassEdge }]}>
      {children}
    </View>
  );

  return (
    <View style={[styles.panel, { backgroundColor: c.sageSoft }]}>
      <T v="small">
        {L(
          'Saca o sube fotos (o un video corto) del aparato y de la falla. Revo IA describe lo que ve, te dice qué podría tener y puedes hacerle preguntas.',
          'Take or upload photos (or a short video) of the device and the fault. Revo AI describes what it sees, tells you what might be wrong, and you can ask it questions.',
        )}
      </T>
      <Btn kind="ghost" icon={<CamIcon color={c.ink} />} style={{ alignSelf: 'stretch' }} onPress={() => setSheet(true)}>
        {L('Agregar fotos o video', 'Add photos or video')}
      </Btn>
      <ActionSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title={L('Fotos o video', 'Photos or video')}
        cancel={L('Cancelar', 'Cancel')}
        actions={[
          { label: L('Tomar foto o video', 'Take photo or video'), onPress: openCamera },
          { label: L('Subir fotos o video', 'Upload photos or video'), onPress: upload },
        ]}
      />

      {ai.media.length > 0 && (
        <>
          <View style={styles.thumbs}>
            {ai.media.map((m, i) => (
              <View key={m.uri} style={[styles.thumb, { backgroundColor: c.bg }]}>
                <Image
                  source={{ uri: m.uri }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  accessibilityLabel={m.kind === 'frame' ? L('Imagen del video ', 'Video frame ') + (i + 1) : L('Foto ', 'Photo ') + (i + 1)}
                />
                {m.kind === 'frame' && (
                  <View style={[styles.fr, { backgroundColor: c.navbg }]}>
                    <Text style={{ fontFamily: Fonts.mono500, fontSize: 10, color: c.navink }}>{L('video', 'video')}</Text>
                  </View>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={L('Quitar', 'Remove')}
                  hitSlop={6}
                  onPress={() => aiRemove(i)}
                  style={[styles.x, { backgroundColor: c.navbg }]}>
                  <Text style={{ color: c.navink, fontSize: 15, lineHeight: 17 }}>×</Text>
                </Pressable>
              </View>
            ))}
          </View>
          <T v="small" muted>
            {L(
              ai.media.length + ' de ' + ai.maxCount + ' imágenes. De un video solo usamos algunas imágenes fijas, sin audio.',
              ai.media.length + ' of ' + ai.maxCount + ' images. From a video we only use a few still frames, no audio.',
            )}
          </T>
        </>
      )}

      {!!ai.status && !ai.busy && <T v="small" muted>{ai.status}</T>}

      {ai.media.length > 0 && !o && (
        <>
          <Checkbox
            checked={ai.consent}
            onChange={(v) => {
              ai.consent = v;
              commit();
            }}>
            <T v="small" style={{ fontFamily: Fonts.body500, fontSize: 13.1, lineHeight: 19 }}>
              {L(
                'Entiendo que estas imágenes se envían al servidor de Revive y a Revo IA solo para esta revisión, y que Revive no las guarda. Evitaré mostrar caras, documentos o pantallas con datos personales.',
                'I understand these images are sent to the Revive server and Revo AI only for this check, and that Revive does not keep them. I will avoid showing faces, documents or screens with personal data.',
              )}
            </T>
          </Checkbox>
          <Btn sm disabled={!ai.consent || ai.busy} onPress={() => ai.consent && ai.media.length && aiAnalyze(L)}>
            {L('Analizar con Revo IA', 'Analyse with Revo AI')}
          </Btn>
        </>
      )}

      {o && bubble(<ObsView o={o} />)}

      {/* history[0] is the opening question built by aiSeedQuestion(); the person never typed it. */}
      {o &&
        ai.history.slice(1).map((m, i) =>
          m.role === 'user' ? (
            <View key={i} style={[styles.user, { backgroundColor: c.forest }]}>
              <Text style={{ fontFamily: Fonts.body, fontSize: 14.4, lineHeight: 21, color: c.forestInk }}>{m.content}</Text>
            </View>
          ) : (
            bubble(
              <>
                <AiTag />
                <T style={{ fontSize: 14.4, lineHeight: 22 }}>{m.content}</T>
              </>,
              i,
            )
          ),
        )}

      {ai.busy &&
        bubble(
          <>
            <Row>
              <ActivityIndicator size="small" color={c.muted} />
              <T style={{ flex: 1, fontSize: 14.4 }}>{ai.status || L('Revo IA está pensando', 'Revo AI is thinking')}</T>
              <Link onPress={aiStop}>{L('Detener', 'Stop')}</Link>
            </Row>
            <Skeleton lines={3} />
          </>,
        )}

      {!!ai.err && (
        <Alert kind="danger">
          <AlertText kind="danger">{ai.err}</AlertText>
        </Alert>
      )}

      {o && !ai.history.length && !ai.busy && (
        <Row>
          <Btn sm onPress={() => S.ai.obs && aiAsk(aiSeedQuestion(L), L)}>{L('Preguntar qué tiene', 'Ask what is wrong')}</Btn>
        </Row>
      )}

      {ai.history.length > 0 && (
        <>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <Field label={L('Pregúntale algo más', 'Ask a follow-up question')} style={{ flex: 1 }}>
              <Input
                value={ai.draft}
                onChangeText={(t) => {
                  ai.draft = t;
                  commit();
                }}
                maxLength={500}
                autoComplete="off"
                placeholder={L('Ej.: ¿cuánto cuesta cambiar la batería?', 'E.g. is the battery worth replacing?')}
                editable={!ai.busy}
                returnKeyType="send"
                onSubmitEditing={() => aiAsk(ai.draft, L)}
              />
            </Field>
            <Btn sm disabled={ai.busy} onPress={() => aiAsk(ai.draft, L)} style={{ marginBottom: 2 }}>
              {L('Enviar', 'Send')}
            </Btn>
          </View>
          <T v="small" muted>
            {L('Es una estimación de Revo IA a partir de imágenes. Puede equivocarse y no reemplaza a un técnico.', 'This is a Revo AI estimate from images. It can be wrong and does not replace a repairer.')}
          </T>
          {ai.applied ? (
            <Alert kind="ok">
              {L(
                'La última respuesta de Revo IA quedará guardada con el aparato. Elige tú el estado en el paso 1 y guarda.',
                "Revo AI's latest answer will be saved with the device. Choose the condition in step 1 yourself, then save.",
              )}
            </Alert>
          ) : lastReply() ? (
            <Row>
              <Btn
                sm
                kind="ghost"
                onPress={() => {
                  aiApply();
                  toast(L('Respuesta guardada con el aparato', 'Answer saved with the device'));
                }}>
                {L('Guardar esta respuesta con el aparato', 'Save this answer with the device')}
              </Btn>
            </Row>
          ) : null}
        </>
      )}

      {o && (
        <T v="small">
          <Link onPress={aiReset}>{L('Empezar la revisión de nuevo', 'Start the check again')}</Link>
        </T>
      )}

      <CameraModal
        visible={camOpen}
        onClose={() => setCamOpen(false)}
        target={{ count: () => S.ai.media.length, max: ai.maxCount, onShot: addCameraShot }}
      />
    </View>
  );
}

// Shown while EXPO_PUBLIC_API_URL isn't set. Also used by the drawer's AI chat.
export function AiBoxNote({ extra = '' }: { extra?: string }) {
  const c = useTheme();
  const { L } = useLang();
  return (
    <View style={[styles.panel, { backgroundColor: c.sageSoft }]}>
      <T v="small" muted>
        {L('La revisión con Revo IA todavía no está conectada a un servidor.', "The Revo AI check isn't connected to a server yet.") + extra}
      </T>
    </View>
  );
}

// What /api/observe saw in the photos. Also shown in the drawer's AI chat.
export function ObsView({ o }: { o: Observation }) {
  const { L } = useLang();
  const list = (items: string[]) => (
    <View style={{ gap: 4 }}>
      {items.map((x, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
          <T style={{ fontSize: 14.4 }}>•</T>
          <T style={{ flex: 1, fontSize: 14.4, lineHeight: 22 }}>{x}</T>
        </View>
      ))}
    </View>
  );
  return (
    <>
      <Row>
        <AiTag />
        <T v="small" bold>{L('Esto es lo que veo', 'Here is what I can see')}</T>
      </Row>
      {!!o.device_guess && (
        <T v="small">
          <T v="small" bold>{L('Parece ser: ', 'Looks like: ')}</T>
          {o.device_guess}
        </T>
      )}
      {!!o.summary && <T style={{ fontSize: 14.4, lineHeight: 22 }}>{o.summary}</T>}
      {o.observations.length > 0 && list(o.observations)}
      {o.unclear.length > 0 && (
        <>
          <T v="small" bold>{L('No alcanzo a ver bien', "What I can't make out")}</T>
          {list(o.unclear)}
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: Radius.md, padding: 14, gap: 10 },
  thumbs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 70, height: 70, borderRadius: 9, overflow: 'hidden' },
  x: { position: 'absolute', top: 3, right: 3, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  fr: { position: 'absolute', left: 3, bottom: 3, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4 },
  bubble: { borderWidth: 1, borderRadius: Radius.md, paddingVertical: 12, paddingHorizontal: 14, gap: 8 },
  user: { alignSelf: 'flex-end', maxWidth: '85%', borderTopLeftRadius: 12, borderTopRightRadius: 12, borderBottomLeftRadius: 12, borderBottomRightRadius: 4, paddingVertical: 8, paddingHorizontal: 12 },
});
