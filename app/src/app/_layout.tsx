// Import each weight from its own file, so only these are bundled.
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo/800ExtraBold';
import { Archivo_900Black } from '@expo-google-fonts/archivo/900Black';
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { ToastHost } from '@/components/sheet';
import { Fonts } from '@/constants/theme';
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

export default function RootLayout() {
  const c = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    Archivo_700Bold,
    Archivo_800ExtraBold,
    Archivo_900Black,
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  });

  // Show the brand color until the fonts are ready, so text never flashes in the
  // system font. If loading fails, carry on with the system font.
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: c.navbg }} />;

  return (
    <LangProvider>
      {/* Headers are dark green in both themes, so the status bar text is light. */}
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: c.navbg },
            headerTintColor: c.navink,
            headerTitleStyle: { fontFamily: Fonts.display800, fontSize: 18 },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: c.bg },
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
