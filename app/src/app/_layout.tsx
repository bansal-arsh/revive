// Import each weight from its own file, so only these three are bundled.
import { Fraunces_500Medium } from '@expo-google-fonts/fraunces/500Medium';
import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { useFonts } from 'expo-font';
import { DefaultTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';

// Light mode only. The header and screen backgrounds use the app's own ramp.
const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.text,
    background: Colors.background,
    card: Colors.background,
    text: Colors.text,
    border: Colors.border,
  },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    InstrumentSans_400Regular,
    InstrumentSans_600SemiBold,
    Fraunces_500Medium,
  });

  // Show the background until the fonts are ready, so text never flashes in the
  // system font. If loading fails, carry on with the system font.
  if (!fontsLoaded && !fontError) {
    return <View style={{ flex: 1, backgroundColor: Colors.background }} />;
  }

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerTitleStyle: { fontFamily: Fonts.semibold, fontSize: 17 },
          headerShadowVisible: false,
        }}>
        <Stack.Screen name="index" options={{ title: 'Revive' }} />
        <Stack.Screen name="chat" options={{ title: 'Chat' }} />
      </Stack>
    </ThemeProvider>
  );
}
