import { Stack, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Composer } from '@/components/composer';
import { DemoNotice } from '@/components/demo-notice';
import { MessageBubble } from '@/components/message-bubble';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { deviceLabel, isDeviceType } from '@/constants/devices';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { chat, observe } from '@/lib/api';
import type { HistoryItem, Media, Message, Status } from '@/lib/types';

const GREETING_ID = 'greeting';

let counter = 0;
const newId = () => `${Date.now()}-${counter++}`;

function greeting(label: string): Message {
  return {
    id: GREETING_ID,
    role: 'assistant',
    text: `What's going on with your ${label.toLowerCase()}? Describe it, or add a photo or short video.`,
  };
}

// The greeting is shown on screen only. It is not part of the history sent to the API.
function toHistory(messages: Message[]): HistoryItem[] {
  return messages
    .filter((m) => m.id !== GREETING_ID)
    .map((m) => ({
      role: m.role,
      text:
        m.text ||
        (m.media?.length ? `[Sent ${m.media.length} photo or video file${m.media.length > 1 ? 's' : ''}]` : ''),
    }));
}

// Everything needed to repeat a turn that failed.
type PendingTurn = {
  history: Message[];
  observations: string[];
  media: Media[]; // still to observe; empty once observe has succeeded
  userMessageId: string;
};

export default function ChatScreen() {
  const headerHeight = useHeaderHeight();
  const keyboardOpen = useKeyboardOpen();
  const params = useLocalSearchParams<{ device?: string }>();
  const deviceType = isDeviceType(params.device) ? params.device : 'other';
  const label = deviceLabel(deviceType);

  const [messages, setMessages] = useState<Message[]>(() => [greeting(label)]);
  const [observations, setObservations] = useState<string[]>([]);
  const [status, setStatus] = useState<Status>('asking');
  const [busy, setBusy] = useState<'observing' | 'thinking' | null>(null);
  const [failed, setFailed] = useState<{ error: string; turn: PendingTurn } | null>(null);
  const listRef = useRef<FlatList<Message>>(null);

  async function runTurn(turn: PendingTurn) {
    setFailed(null);
    let { observations: obs, media } = turn;
    try {
      // New media goes to observe first, then everything goes to chat.
      if (media.length) {
        setBusy('observing');
        const found = await observe({ deviceType, media });
        obs = [...obs, ...found];
        media = [];
        setObservations(obs);
        setMessages((ms) =>
          ms.map((m) => (m.id === turn.userMessageId ? { ...m, observations: found } : m)),
        );
      }

      setBusy('thinking');
      const res = await chat({ deviceType, messages: toHistory(turn.history), observations: obs });
      setMessages((ms) => [
        ...ms,
        { id: newId(), role: 'assistant', text: res.reply, status: res.status, causes: res.causes },
      ]);
      setStatus(res.status);
    } catch (e) {
      setFailed({
        error: e instanceof Error ? e.message : 'Something went wrong.',
        turn: { ...turn, observations: obs, media },
      });
    } finally {
      setBusy(null);
    }
  }

  function send(text: string, media: Media[]) {
    const userMessage: Message = { id: newId(), role: 'user', text, media };
    const history = [...messages, userMessage];
    setMessages(history);
    runTurn({ history, observations, media, userMessageId: userMessage.id });
  }

  function startOver() {
    setMessages([greeting(label)]);
    setObservations([]);
    setStatus('asking');
    setFailed(null);
  }

  // Once any reply flags a hazard, keep the warning on screen for the rest of
  // the chat, but let the person keep asking questions about it.
  const flaggedUnsafe = messages.some((m) => m.status === 'unsafe');

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title: label,
          headerRight: () => (
            <Pressable accessibilityRole="button" onPress={startOver} hitSlop={8} disabled={!!busy}>
              <ThemedText type="small" themeColor="textSecondary">
                Start over
              </ThemedText>
            </Pressable>
          ),
        }}
      />
      {/* Expo apps are edge-to-edge on Android, so the window no longer resizes
          for the keyboard. 'padding' on both platforms keeps the composer above it. */}
      <KeyboardAvoidingView
        style={styles.container}
        behavior="padding"
        keyboardVerticalOffset={headerHeight}>
        {/* The bottom inset (home bar or Android navigation buttons) is only needed
            while the keyboard is closed. With it open, the keyboard covers that area,
            and keeping the inset leaves a gap above the keyboard. */}
        <SafeAreaView edges={keyboardOpen ? [] : ['bottom']} style={styles.container}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={({ item }) => <MessageBubble message={item} />}
            contentContainerStyle={styles.list}
            ListHeaderComponent={<DemoNotice />}
            ListFooterComponent={
              <Footer busy={busy} status={status} failed={failed} onRetry={() => failed && runTurn(failed.turn)} />
            }
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            keyboardShouldPersistTaps="handled"
          />

          {flaggedUnsafe && <SafetyBanner />}
          <Composer disabled={!!busy || !!failed} onSend={send} />
        </SafeAreaView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

// iOS sends "will" events, so the inset changes as the keyboard moves. Android
// only sends "did" events.
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, () => setOpen(true));
    const hide = Keyboard.addListener(hideEvent, () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

function Footer({
  busy,
  status,
  failed,
  onRetry,
}: {
  busy: 'observing' | 'thinking' | null;
  status: Status;
  failed: { error: string } | null;
  onRetry: () => void;
}) {
  const theme = useTheme();

  if (busy) {
    return (
      <View style={styles.footerRow}>
        <ActivityIndicator color={theme.textSecondary} />
        <ThemedText type="small" themeColor="textSecondary">
          {busy === 'observing' ? 'Looking at your photo or video…' : 'Thinking…'}
        </ThemedText>
      </View>
    );
  }

  if (failed) {
    return (
      <View style={[styles.notice, { backgroundColor: theme.dangerBackground }]}>
        <ThemedText type="small" style={{ color: theme.danger }}>
          Couldn’t get a reply. {failed.error}
        </ThemedText>
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
          <ThemedText type="smallBold" style={{ color: theme.danger }}>
            Retry
          </ThemedText>
        </Pressable>
      </View>
    );
  }

  if (status === 'not_enough_info') {
    return (
      <View style={[styles.notice, { backgroundColor: theme.noticeBackground }]}>
        <ThemedText type="small">
          Tip: a photo or short video of the problem, or exact error messages, usually helps.
        </ThemedText>
      </View>
    );
  }

  return null;
}

function SafetyBanner() {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={[styles.safety, { backgroundColor: theme.dangerBackground, borderTopColor: theme.danger }]}>
      <ThemedText type="smallBold" style={{ color: theme.danger }}>
        Stop: this may be unsafe
      </ThemedText>
      <ThemedText type="small">
        Don’t charge, use or open the device. Unplug it if that is safe. You can keep asking
        questions below, for example about your data or where to take it.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: {
    padding: Spacing.three,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  notice: { padding: Spacing.three, borderRadius: Radius.control, gap: Spacing.one },
  retry: { alignSelf: 'flex-start', paddingVertical: Spacing.one },
  safety: { padding: Spacing.three, gap: Spacing.one, borderTopWidth: 2 },
});
