// The live camera dialog from the website ("Take photo or video"). "Record video"
// keeps a still every 1.5 s, like an uploaded video: no recording file, no audio.
// Used by the device form's AI check and by the drawer's AI chat; each passes where shots go.
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Linking, Modal, StyleSheet, Text, View } from 'react-native';

import { CamIcon } from '@/components/art';
import { Btn, Row, T } from '@/components/ui';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/lib/i18n';
import { useStore } from '@/lib/store';

export type CameraTarget = {
  // Images already added; read on every shot so "Record video" stops at the limit.
  count: () => number;
  max: number;
  // Adds one photo; resolves false if it couldn't be used.
  onShot: (uri: string, kind: 'photo' | 'frame') => Promise<boolean>;
};

export function CameraModal({ visible, onClose, target }: { visible: boolean; onClose: () => void; target: CameraTarget }) {
  const c = useTheme();
  const { L } = useLang();
  useStore();
  const count = target.count();
  const max = target.max;
  const [perm, requestPerm] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<CameraType>('back');
  const [rec, setRec] = useState<{ room: number; taken: number } | null>(null);
  const recRef = useRef<{ room: number; taken: number; tries: number; timer: ReturnType<typeof setTimeout> | null } | null>(null);
  const [failed, setFailed] = useState('');

  const full = count >= max;

  useEffect(() => {
    if (visible && perm && !perm.granted && perm.canAskAgain) requestPerm();
    if (!visible) stopRec();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, perm?.granted]);

  useEffect(() => () => stopRec(), []);

  function stopRec() {
    if (recRef.current?.timer) clearTimeout(recRef.current.timer);
    recRef.current = null;
    setRec(null);
  }

  async function grab() {
    if (!cam.current) return null;
    try {
      const pic = await cam.current.takePictureAsync({ quality: 0.85, shutterSound: false });
      return pic?.uri || null;
    } catch {
      return null;
    }
  }

  async function snap(kind: 'photo' | 'frame') {
    if (target.count() >= target.max) return false;
    const uri = await grab();
    if (!uri) return false;
    return target.onShot(uri, kind);
  }

  function record() {
    const room = Math.min(4, target.max - target.count());
    if (room <= 0 || !ready) return;
    recRef.current = { room, taken: 0, tries: 0, timer: null };
    setRec({ room, taken: 0 });
    const tick = async () => {
      const r = recRef.current;
      if (!r) return;
      if ((await snap('frame')) && recRef.current) r.taken++;
      if (!recRef.current) return;
      if (++r.tries > room + 6) return stopRec(); // the camera stopped giving frames
      if (r.taken >= r.room || target.count() >= target.max) return stopRec();
      setRec({ room: r.room, taken: r.taken });
      r.timer = setTimeout(tick, 1500);
    };
    recRef.current.timer = setTimeout(tick, 500);
  }

  function close() {
    stopRec();
    setReady(false);
    onClose();
  }

  let msg = '';
  if (perm && !perm.granted)
    msg = perm.canAskAgain
      ? L('Abriendo la cámara…', 'Opening the camera…')
      : L(
          'El acceso a la cámara está bloqueado. Permítelo en los ajustes del teléfono, o usa "Subir fotos o video".',
          'Camera access is blocked. Allow it in your phone settings, or use "Upload photos or video".',
        );
  else if (failed) msg = failed;
  else if (!ready) msg = L('Abriendo la cámara…', 'Opening the camera…');
  else if (full) msg = L('Llegaste al máximo de ' + max + ' imágenes.', 'You reached the limit of ' + max + ' images.');
  else if (rec) msg = L('Mueve la cámara despacio alrededor del aparato y de la falla. Guardamos una imagen cada 1,5 s, sin audio.', 'Move slowly around the device and the fault. We keep a still every 1.5 s, no audio.');
  else msg = L(count + ' de ' + max + ' imágenes. Enfoca el aparato y la falla.', count + ' of ' + max + ' images. Point the camera at the device and the fault.');

  const blocked = !!perm && !perm.granted && !perm.canAskAgain;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={[styles.dlg, { backgroundColor: c.surface }]}>
          <View style={styles.view}>
            {perm?.granted && visible && (
              <CameraView
                ref={cam}
                style={StyleSheet.absoluteFill}
                facing={facing}
                onCameraReady={() => {
                  setFailed('');
                  setReady(true);
                }}
                onMountError={() => setFailed(L('No pudimos abrir la cámara. Usa "Subir fotos o video".', 'We couldn\'t open the camera. Use "Upload photos or video".'))}
              />
            )}
            {rec && (
              <View style={[styles.recBadge, { backgroundColor: c.danger }]}>
                <Text style={{ fontFamily: Fonts.mono500, fontSize: 12, color: '#fff' }}>
                  ● {L('Grabando', 'Recording')} {rec.taken}/{rec.room}
                </Text>
              </View>
            )}
          </View>
          <T v="small" accessibilityLiveRegion="polite">{msg}</T>
          <Row>
            {blocked ? (
              <>
                <Btn sm onPress={() => Linking.openSettings()}>{L('Abrir ajustes', 'Open settings')}</Btn>
                <Btn sm kind="ghost" onPress={close}>{L('Cerrar', 'Close')}</Btn>
              </>
            ) : failed ? (
              <>
                <Btn
                  sm
                  onPress={() => {
                    setFailed('');
                    setReady(false);
                    setFacing((f) => f);
                  }}>
                  {L('Reintentar', 'Try again')}
                </Btn>
                <Btn sm kind="ghost" onPress={close}>{L('Cerrar', 'Close')}</Btn>
              </>
            ) : rec ? (
              <Btn sm onPress={stopRec}>{L('Detener', 'Stop')}</Btn>
            ) : !ready ? (
              <Btn sm kind="ghost" onPress={close}>{L('Cerrar', 'Close')}</Btn>
            ) : (
              <>
                {!full && (
                  <Btn sm icon={<CamIcon color={c.forestInk} />} onPress={() => snap('photo')}>
                    {L('Tomar foto', 'Take photo')}
                  </Btn>
                )}
                {!full && (
                  <Btn sm kind="ghost" onPress={record}>
                    {L('Grabar video', 'Record video')}
                  </Btn>
                )}
                <Btn
                  sm
                  kind="ghost"
                  onPress={() => {
                    setReady(false);
                    setFacing((f) => (f === 'back' ? 'front' : 'back'));
                  }}>
                  {L('Cambiar cámara', 'Switch camera')}
                </Btn>
                <Btn sm kind={full ? 'forest' : 'ghost'} onPress={close}>
                  {count ? L('Listo', 'Done') : L('Cerrar', 'Close')}
                </Btn>
              </>
            )}
          </Row>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 14 },
  dlg: { borderRadius: 16, padding: 14, gap: 10 },
  view: { backgroundColor: '#000', borderRadius: 12, overflow: 'hidden', aspectRatio: 3 / 4, maxHeight: '70%', width: '100%' },
  recBadge: { position: 'absolute', top: 10, left: 10, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999 },
});
