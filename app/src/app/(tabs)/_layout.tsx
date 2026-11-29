// The bottom tab bar: My Drawer (with the Revo AI chat), Community, Marketplace and Common Fixes.
// The gear in each header opens Settings (account, language, privacy, About).
import { router, Tabs } from 'expo-router';
import { PlatformPressable } from 'expo-router/react-navigation';
import { Pressable } from 'react-native';

import { Icon, type IconName } from '@/components/art';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/lib/i18n';
import { useStore } from '@/lib/store';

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
        headerRight: () => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={L('Ajustes', 'Settings')}
            hitSlop={12}
            onPress={() => router.push('/settings' as never)}
            style={({ pressed }) => ({ marginRight: 16, opacity: pressed ? 0.7 : 1 })}>
            <Icon name="gear" color={c.navink} size={24} />
          </Pressable>
        ),
        // Android's default tab ripple fills the whole tab; keep it a small circle around the icon.
        tabBarButton: (props) => <PlatformPressable {...props} android_ripple={{ borderless: true, radius: 28 }} />,
        tabBarActiveTintColor: c.forest,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line },
        tabBarLabelStyle: { fontFamily: Fonts.body600, fontSize: 11.5 },
        sceneStyle: { backgroundColor: c.bg },
      }}>
      {/* index only redirects to My Drawer, so it has no tab. */}
      <Tabs.Screen name="index" options={{ href: null }} />
      <Tabs.Screen name="drawer" options={{ title: L('Mi cajón', 'My Drawer'), tabBarIcon: icon('drawer') }} />
      <Tabs.Screen name="community" options={{ title: L('Comunidad', 'Community'), tabBarIcon: icon('users') }} />
      <Tabs.Screen name="market" options={{ title: L('Mercado', 'Marketplace'), tabBarIcon: icon('tag') }} />
      <Tabs.Screen
        name="fixes"
        options={{ title: L('Reparaciones comunes', 'Common Fixes'), tabBarLabel: L('Reparaciones', 'Fixes'), tabBarIcon: icon('wrench') }}
      />
    </Tabs>
  );
}
