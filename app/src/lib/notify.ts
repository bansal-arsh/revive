// Notifications for new marketplace messages. While you're signed in, the app listens
// to Supabase Realtime for messages in your conversations (row-level security only
// sends those) and shows a phone notification for each one from someone else,
// unless that chat is already open. Tapping it opens the chat.
//
// These are local notifications: they only arrive while the app is running (open
// or recently in the background), not after the phone has closed it.
//
// expo-notifications needs native code that Expo Go (and older development builds)
// don't include, and loading it there throws. So the app first checks that those
// native modules exist and only then loads the package; otherwise there are simply
// no notifications.
import { requireOptionalNativeModule } from 'expo';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { getConversation, personName, type Message } from '@/lib/market';
import { supabase } from '@/lib/supabase';

type NotificationsModule = typeof import('expo-notifications');
type Response = import('expo-notifications').NotificationResponse;

const CHANNEL = 'messages';
// The native modules expo-notifications loads first (it also pulls in expo-application).
const NATIVE = ['ExpoApplication', 'ExpoNotificationsEmitter', 'ExpoNotificationScheduler', 'ExpoNotificationPermissionsModule'];
const supported = Platform.OS !== 'web' && NATIVE.every((m) => !!requireOptionalNativeModule(m));

let loading: Promise<NotificationsModule | null> | null = null;
function notifications() {
  if (!supported) return Promise.resolve(null);
  loading ??= import('expo-notifications')
    .then((N) => {
      N.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
      });
      return N;
    })
    .catch((e) => {
      console.warn('[Revive] notifications unavailable', e?.message);
      return null;
    });
  return loading;
}

// The chat on screen right now, so its own messages don't notify.
let openChat: string | null = null;
export const setOpenChat = (id: string | null) => {
  openChat = id;
};

async function allowed(N: NotificationsModule) {
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync(CHANNEL, {
      name: 'Messages',
      importance: N.AndroidImportance.HIGH,
    }).catch(() => {});
  }
  const now = await N.getPermissionsAsync();
  if (now.granted) return true;
  if (!now.canAskAgain) return false;
  return (await N.requestPermissionsAsync()).granted;
}

// Who sent it, per conversation, so each message doesn't look them up again.
const names = new Map<string, { title: string; listing: string }>();

async function show(N: NotificationsModule, m: Message, uid: string, fallback: string) {
  let who = names.get(m.conversation_id);
  if (!who) {
    const conv = await getConversation(m.conversation_id).catch(() => null);
    const other = conv ? (conv.seller_id === uid ? conv.buyer : conv.seller) : null;
    who = { title: personName(other, fallback), listing: conv?.listing?.title || '' };
    names.set(m.conversation_id, who);
  }
  await N.scheduleNotificationAsync({
    content: {
      title: who.title,
      subtitle: who.listing || undefined,
      body: m.body,
      data: { conversationId: m.conversation_id },
    },
    trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
  });
}

// Starts listening for the signed-in person. Returns a function that stops it.
export function watchMessages(uid: string, fallbackName: string) {
  if (!supported || !supabase) return () => {};
  const sb = supabase;
  let stopped = false;
  let ch: ReturnType<typeof sb.channel> | null = null;
  notifications().then(async (N) => {
    if (!N || stopped || !(await allowed(N).catch(() => false)) || stopped) return;
    ch = sb
      .channel('inbox:' + uid)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (p) => {
        const m = p.new as Message;
        if (m.sender_id === uid || m.conversation_id === openChat) return;
        show(N, m, uid, fallbackName).catch(() => {});
      })
      .subscribe();
  });
  return () => {
    stopped = true;
    if (ch) sb.removeChannel(ch);
    names.clear();
  };
}

// Tapping a notification opens its chat, also when it started the app.
export function openTappedChats() {
  let sub: { remove: () => void } | null = null;
  let stopped = false;
  const open = (r: Response | null) => {
    const id = r?.notification.request.content.data?.conversationId;
    if (typeof id === 'string') router.push(('/market/chat/' + id) as never);
  };
  notifications().then((N) => {
    if (!N || stopped) return;
    N.getLastNotificationResponseAsync().then(open).catch(() => {});
    sub = N.addNotificationResponseReceivedListener(open);
  });
  return () => {
    stopped = true;
    sub?.remove();
  };
}
