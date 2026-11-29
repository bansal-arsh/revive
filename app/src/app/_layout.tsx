// Import each weight from its own file, so only these are bundled.
// Technozen type: Zen Maru Gothic headings, Open Sans body, JetBrains Mono.
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { OpenSans_400Regular } from '@expo-google-fonts/open-sans/400Regular';
import { OpenSans_500Medium } from '@expo-google-fonts/open-sans/500Medium';
import { OpenSans_600SemiBold } from '@expo-google-fonts/open-sans/600SemiBold';
import { OpenSans_700Bold } from '@expo-google-fonts/open-sans/700Bold';
import { ZenMaruGothic_700Bold } from '@expo-google-fonts/zen-maru-gothic/700Bold';
import { ZenMaruGothic_900Black } from '@expo-google-fonts/zen-maru-gothic/900Black';
import { useFonts } from 'expo-font';
import { Stack, type NativeStackHeaderProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { StackHeader } from '@/components/header';
import { ToastHost } from '@/components/sheet';
import { ZenScreen } from '@/components/zen';
import { Fonts, Zen } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LangProvider, useLang } from '@/lib/i18n';
import { openTappedChats, watchMessages } from '@/lib/notify';
import { useStore } from '@/lib/store';

// New-message notifications while signed in (lib/notify.ts).
function MessageNotifications() {
  const S = useStore();
  const { L } = useLang();
  const uid = S.user?.uid;
  const fallback = L('Usuario de Revive', 'Revive user');
  useEffect(() => (uid ? watchMessages(uid, fallback) : undefined), [uid, fallback]);
  useEffect(() => openTappedChats(), []);
  return null;
}

// Module-level so the header isn't recreated on every render.
const stackHeader = (props: NativeStackHeaderProps) => <StackHeader {...props} />;

export default function RootLayout() {
  const c = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    ZenMaruGothic_700Bold,
    ZenMaruGothic_900Black,
    OpenSans_400Regular,
    OpenSans_500Medium,
    OpenSans_600SemiBold,
    OpenSans_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  });

  // Show the brand color until the fonts are ready, so text never flashes in the
  // system font. If loading fails, carry on with the system font.
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: c.navbg }} />;

  return (
    <LangProvider>
      {/* Headers are a teal water-glass bar, so the status bar text is light. */}
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: Zen.page }}>
        <Stack
          // Every screen sits on the Technozen backdrop; the tabs draw their own.
          screenLayout={({ route, children }) => (route.name === '(tabs)' ? children : <ZenScreen>{children}</ZenScreen>)}
          screenOptions={{
            headerStyle: { backgroundColor: Zen.header },
            // Compact turquoise header (components/header.tsx); the native one can't be made shorter.
            header: stackHeader,
            headerTintColor: c.navink,
            headerTitleStyle: { fontFamily: Fonts.display700, fontSize: 18 },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: 'transparent' },
          }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          {/* The device form opens as its own screen from My Drawer. */}
          <Stack.Screen name="device" options={{ presentation: 'modal' }} />
        </Stack>
        <ToastHost />
        <MessageNotifications />
      </View>
    </LangProvider>
  );
}
