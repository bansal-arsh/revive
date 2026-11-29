// Bottom sheets, action sheets and toasts.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/art';
import { Fonts, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// ---------------- bottom sheet ----------------
// Slides up from the bottom while the dimmed backdrop fades in behind it (the
// backdrop itself doesn't move). Close it by swiping down on the handle, tapping
// outside, or the phone's back button.
export function BottomSheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [drag] = useState(() => new Animated.Value(0));
  // 0 = hidden, 1 = open. The Modal stays mounted until the closing animation ends.
  const [shown] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const onCloseRef = useRef(onClose);
  // onCloseRef is only read inside the gesture callbacks, when the person swipes, never while rendering.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4,
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || g.vy > 1) {
          onCloseRef.current();
        } else {
          Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
        }
      },
    }),
  );
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (visible) {
      drag.setValue(0);
      Animated.timing(shown, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else {
      Animated.timing(shown, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, drag, shown]);

  const slide = shown.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.wrap}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: shown }]}>
          <Pressable accessibilityLabel="Cerrar" style={StyleSheet.absoluteFill} onPress={onClose}>
            <View style={styles.backdrop} />
          </Pressable>
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            { backgroundColor: c.surface, paddingBottom: insets.bottom + 12, transform: [{ translateY: Animated.add(slide, drag) }] },
          ]}>
          <View {...pan.panHandlers} style={styles.handleArea}>
            <View style={[styles.handle, { backgroundColor: c.line }]} />
            {!!title && <Text style={{ fontFamily: Fonts.mono, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: c.muted, marginTop: 10 }}>{title}</Text>}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16 }}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

// One row in a sheet: a choice in a picker, or an action in an action sheet.
export function SheetRow({ label, sub, onPress, selected, danger }: { label: string; sub?: string; onPress: () => void; selected?: boolean; danger?: boolean }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderTopColor: c.line }, selected && { backgroundColor: c.sageSoft }, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: selected ? Fonts.body600 : Fonts.body500, fontSize: 16, color: danger ? c.danger : c.ink }}>{label}</Text>
        {!!sub && <Text style={{ fontFamily: Fonts.body, fontSize: 13, color: c.muted, marginTop: 2 }}>{sub}</Text>}
      </View>
      {selected && <Icon name="check" color={c.forest} size={20} />}
    </Pressable>
  );
}

export type SheetAction = { label: string; onPress: () => void; danger?: boolean };

// A short list of actions tied to what was just tapped (an iOS-style action sheet).
export function ActionSheet({ visible, onClose, title, actions, cancel }: { visible: boolean; onClose: () => void; title?: string; actions: SheetAction[]; cancel: string }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      {actions.map((a) => (
        <SheetRow
          key={a.label}
          label={a.label}
          danger={a.danger}
          onPress={() => {
            onClose();
            setTimeout(a.onPress, 250);
          }}
        />
      ))}
      <SheetRow label={cancel} onPress={onClose} />
    </BottomSheet>
  );
}

// ---------------- toasts ----------------
// A short message at the bottom that confirms something happened, then goes away.
let showToast: (msg: string) => void = () => {};
export const toast = (msg: string) => showToast(msg);

export function ToastHost() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [msg, setMsg] = useState('');
  const [fade] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    showToast = (m) => {
      setMsg(m);
      if (timer.current) clearTimeout(timer.current);
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }).start();
      timer.current = setTimeout(() => Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }).start(), 2600);
    };
    return () => {
      showToast = () => {};
    };
  }, [fade]);

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          bottom: insets.bottom + 72,
          backgroundColor: c.navbg,
          opacity: fade,
          transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
        },
      ]}>
      <Icon name="check" color={c.lime} size={18} stroke={2.4} />
      <Text style={{ flexShrink: 1, fontFamily: Fonts.body600, fontSize: 14.4, color: c.navink }}>{msg}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%' },
  handleArea: { alignItems: 'center', paddingTop: 10, paddingBottom: 8 },
  handle: { width: 40, height: 5, borderRadius: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 4, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 52, borderRadius: Radius.input },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: Radius.md,
    maxWidth: 520,
  },
});
