// "Diagnose with AI" on My Drawer: talk through what is wrong with a device, with
// photos or a short video. Logic in lib/diagnose.ts; same API calls as the device
// form's AI check. Sits inline in the drawer's scrolling page.
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AiBoxNote, ObsView } from '@/components/ai-box';
import { CamIcon } from '@/components/art';
import { CameraModal } from '@/components/camera-modal';
import { Anchor, go, usePage } from '@/components/page';
import { ActionSheet, toast } from '@/components/sheet';
import { Accordion, AiTag, Alert, AlertText, Btn, Checkbox, Chips, Input, Link, Row, Skeleton, T } from '@/components/ui';
import { Fonts, Radius, Zen } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { API_BASE } from '@/lib/api';
import { ALL, catOf, CONDS, TYPES, type DeviceType } from '@/lib/data';
import { addPicked, addShot, removePending, send, setType, shareReport, startOver, stop, stripFlag } from '@/lib/diagnose';
import { useLang } from '@/lib/i18n';
import { setShareIssues } from '@/lib/reports';
import { addFromChat, commit, MAX_PENDING, useStore, type ChatAction, type Turn } from '@/lib/store';

export function DiagnoseChat() {
  const { L } = useLang();
  return (
    <Accordion title={L('Diagnosticar con Revo IA', 'Diagnose with Revo AI')} defaultOpen>
      <ChatBody />
    </Accordion>
  );
}

function ChatBody() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const page = usePage();
  const d = S.diag;
  const [sheet, setSheet] = useState(false);
  const [camOpen, setCamOpen] = useState(false);
  // Width of the text box, so the hint fits on one line (see below).
  const [boxW, setBoxW] = useState(0);

  const typeName = d.type ? L(TYPES[d.type][0], TYPES[d.type][1]) : '';
  const started = d.turns.length > 0;
  const room = MAX_PENDING - d.pending.length;
  const canSend = !!API_BASE && !!d.type && !d.busy && (!!d.draft.trim() || d.pending.length > 0) && (!d.pending.length || d.consent);
  const noMedia = !d.type || d.busy || room <= 0 || !API_BASE;

  // The hint ("Describe what is happening…") shrinks to fit the box on one line;
  // about 0.56 em per character in Open Sans, less the box's side padding.
  const hint = d.type ? L('Escribe qué pasa…', 'Describe what is happening…') : L('Primero elige el aparato', 'Choose the device first');
  const hintSize = boxW ? Math.max(10.5, Math.min(14.4, (boxW - 26) / (hint.length * 0.56))) : 13;

  // Keep the newest message and the box in view as the conversation grows.
  const n = d.turns.length + (d.busy ? 1 : 0);
  useEffect(() => {
    if (!n) return;
    const t = setTimeout(() => page.scrollTo('chat-end', 'center'), 150);
    return () => clearTimeout(t);
  }, [n, page]);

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
    <View key={key} style={[styles.bubble, { backgroundColor: '#FFFFFFCC', borderColor: Zen.glassEdge }]}>
      {children}
    </View>
  );

  return (
    <>
      <T v="small" muted>
        {L(
          'Cuéntale a Revo IA qué le pasa a un aparato o muéstrale fotos o un video corto. Te hace algunas preguntas y te explica las causas probables, cada una con una revisión segura.',
          'Tell Revo AI what is wrong with a device, or show it photos or a short video. It asks a few questions and explains the likely causes, each with a safe check.',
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
          <View key={i} style={{ gap: 8 }}>
            {bubble(
              <>
                <AiTag />
                <T style={styles.msg}>{stripFlag(t.text)}</T>
              </>,
            )}
            {!!t.actions?.length && <Actions turn={t} />}
            {!!t.report && <ReportNote turn={t} />}
          </View>
        ),
      )}

      {d.busy &&
        bubble(
          <>
            <Row>
              <ActivityIndicator size="small" color={c.muted} />
              <T style={{ flex: 1, fontSize: 14.4 }}>{d.status || L('Revo IA está pensando', 'Revo AI is thinking')}</T>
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

      {d.unsafe && (
        <Alert kind="danger" title={L('Alto: esto puede ser peligroso', 'Stop: this may be unsafe')}>
          <AlertText kind="danger">
            {L(
              'Si está hinchado, caliente, echando humo o mojado, no lo cargues, no lo uses ni lo abras. Desenchúfalo si es seguro. Puedes seguir preguntando, por ejemplo sobre tus datos o dónde llevarlo.',
              'If it is swollen, hot, smoking or wet, don’t charge, use or open it. Unplug it if that is safe. You can keep asking, for example about your data or where to take it.',
            )}
          </AlertText>
        </Alert>
      )}

      <Anchor name="chat-end" style={{ gap: 8 }}>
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
                    'Entiendo que estas imágenes se envían al servidor de Revive y a Revo IA solo para esta revisión, y que Revive no las guarda. Evitaré mostrar caras, documentos o pantallas con datos personales.',
                    'I understand these images are sent to the Revive server and Revo AI only for this check, and that Revive does not keep them. I will avoid showing faces, documents or screens with personal data.',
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
            disabled={noMedia}
            onPress={() => setSheet(true)}
            style={({ pressed }) => [styles.iconBtn, { borderColor: c.line, opacity: noMedia ? 0.45 : pressed ? 0.7 : 1 }]}>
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
            placeholder={hint}
            onLayout={(e) => setBoxW(e.nativeEvent.layout.width)}
            style={[styles.input, !d.draft && { fontSize: hintSize }]}
          />
          {/* Btn defaults to alignSelf: flex-start, which would pin it to the top of the row. */}
          <Btn sm disabled={!canSend} onPress={() => send(L)} style={{ alignSelf: 'center' }}>
            {L('Enviar', 'Send')}
          </Btn>
        </View>
        {started && (
          <T v="small" muted>
            {L('Es una estimación de Revo IA. Puede equivocarse y no reemplaza a un técnico.', 'This is a Revo AI estimate. It can be wrong and does not replace a repairer.')}
          </T>
        )}
      </Anchor>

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
    </>
  );
}

// Under the reply with this chat's fault report: asks once whether to share anonymous
// reports, and says so when one was shared. The answer is kept; Settings > Privacy changes it.
function ReportNote({ turn }: { turn: Extract<Turn, { role: 'assistant' }> }) {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  if (turn.reportSent)
    return <T v="small" muted style={{ maxWidth: '92%' }}>{L('Compartiste este caso de forma anónima.', 'You shared this case anonymously.')}</T>;
  if (S.shareIssues !== null) return null;
  return (
    <View style={[styles.share, { borderColor: c.line, backgroundColor: c.surface }]}>
      <T v="small" bold>{L('¿Compartir este caso de forma anónima?', 'Share this case anonymously?')}</T>
      <T v="small" muted style={{ fontSize: 12.8, lineHeight: 18 }}>
        {L(
          'Revive guarda reportes anónimos de fallas (el aparato, los síntomas y las causas probables) y puede compartirlos o venderlos a fabricantes para que vean dónde fallan sus productos. Nunca incluye tu cuenta, tu comuna, tus fotos ni lo que escribiste. Puedes cambiarlo en Ajustes.',
          'Revive keeps anonymous fault reports (the device, its symptoms and likely causes) and may share or sell them to manufacturers so they can see where their products break. They never include your account, comuna, photos or what you typed. You can change this in Settings.',
        )}
      </T>
      <Row>
        <Btn
          sm
          onPress={() => {
            setShareIssues('yes');
            shareReport(turn, L);
          }}>
          {L('Compartir', 'Share')}
        </Btn>
        <Btn sm kind="ghost" onPress={() => setShareIssues('no')}>
          {L('No compartir', "Don't share")}
        </Btn>
      </Row>
    </View>
  );
}

// The buttons Revo AI attached to a reply: add the device, or open Common Fixes or the Marketplace.
function Actions({ turn }: { turn: Extract<Turn, { role: 'assistant' }> }) {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const type = S.diag.type;
  const button = (a: ChatAction) => {
    if (a.kind === 'open_fixes')
      return (
        <Btn key="fixes" sm kind="ghost" onPress={() => go('/fixes', type ? { cat: catOf(type) } : undefined)}>
          {L('Ver reparaciones comunes', 'See common fixes')} →
        </Btn>
      );
    if (a.kind === 'open_market')
      return (
        <Btn key="market" sm kind="ghost" onPress={() => go('/market', type ? { cat: type } : undefined)}>
          {L('Ver el mercado', 'Browse the marketplace')} →
        </Btn>
      );
    const x = a.device;
    const added = turn.addedId ? S.devices.find((d) => d.id === turn.addedId) : null;
    const name = [L(TYPES[x.type][0], TYPES[x.type][1]), [x.brand, x.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
    return (
      <View key="add" style={[styles.add, { borderColor: c.line, backgroundColor: c.surface }]}>
        <View style={{ flex: 1 }}>
          <T v="small" bold>{name}</T>
          <T v="small" muted>{L(CONDS[x.condition][0], CONDS[x.condition][1]) + (x.age != null ? ' · ' + x.age + L(' años', ' years') : '')}</T>
        </View>
        {added ? (
          <Link
            onPress={() => {
              S.focusId = added.id;
              commit();
            }}>
            {L('Agregado · Ver', 'Added · View')}
          </Link>
        ) : (
          <Btn
            sm
            onPress={() => {
              const d = addFromChat(x);
              turn.addedId = d.id;
              commit();
              toast(L('Agregado a Mi cajón: ', 'Added to My Drawer: ') + d.id);
            }}>
            {L('Agregar a Mi cajón', 'Add to My Drawer')}
          </Btn>
        )}
      </View>
    );
  };
  return <View style={{ gap: 8, maxWidth: '92%' }}>{turn.actions!.map(button)}</View>;
}

const styles = StyleSheet.create({
  share: { borderWidth: 1, borderRadius: Radius.md, paddingVertical: 12, paddingHorizontal: 14, gap: 8, maxWidth: '92%' },
  add: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: Radius.md, paddingVertical: 10, paddingHorizontal: 12 },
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
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  iconBtn: { width: 44, height: 44, borderRadius: Radius.input, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 44, maxHeight: 120, paddingTop: 10 },
});
