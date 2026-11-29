// The bottom tab bar: the website's five pages as app tabs, plus Chat (app only).
import { Tabs } from 'expo-router';
import { Text, View } from 'react-native';

import { BrandIcon, Icon, type IconName } from '@/components/art';
import { LangSwitch } from '@/components/page';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/lib/i18n';
import { signedIn, useStore } from '@/lib/store';

function Brand() {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <BrandIcon color={c.navink} />
      <Text style={{ fontFamily: Fonts.display900, fontSize: 20, letterSpacing: 1.2, color: c.navink }}>REVIVE</Text>
    </View>
  );
}

export default function TabLayout() {
  const c = useTheme();
  const { L } = useLang();
  useStore();
  const icon = (name: IconName) =>
    function TabIcon({ color }: { color: unknown }) {
      return <Icon name={name} color={String(color)} size={24} />;
    };

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: c.navbg },
        headerTintColor: c.navink,
        headerTitleStyle: { fontFamily: Fonts.display800, fontSize: 19 },
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        headerRight: () => <LangSwitch style={{ marginRight: 16 }} />,
        tabBarActiveTintColor: c.forest,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line },
        tabBarLabelStyle: { fontFamily: Fonts.body600, fontSize: 11.5 },
        sceneStyle: { backgroundColor: c.bg },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: L('Acerca de', 'About'), headerTitle: () => <Brand />, tabBarIcon: icon('home') }}
      />
      <Tabs.Screen name="drawer" options={{ title: L('Mi cajón', 'My Drawer'), tabBarIcon: icon('drawer') }} />
      <Tabs.Screen name="chat" options={{ title: L('Diagnosticar con IA', 'Diagnose with AI'), tabBarLabel: 'Chat', tabBarIcon: icon('chat') }} />
      <Tabs.Screen name="dashboard" options={{ title: L('Mi panel', 'Dashboard'), tabBarIcon: icon('chart') }} />
      <Tabs.Screen
        name="fixes"
        options={{ title: L('Reparaciones comunes', 'Common Fixes'), tabBarLabel: L('Reparaciones', 'Fixes'), tabBarIcon: icon('wrench') }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: signedIn() ? L('Mi cuenta', 'My account') : L('Iniciar sesión', 'Sign in'), tabBarIcon: icon('user') }}
      />
    </Tabs>
  );
}
