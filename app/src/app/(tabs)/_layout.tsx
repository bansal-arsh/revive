// The bottom tab bar: My Drawer (with the Revo AI chat), Community, Marketplace and Common Fixes.
// The gear in each header opens Settings (account, language, privacy, About).
import { router, Tabs } from 'expo-router';
import { PlatformPressable } from 'expo-router/react-navigation';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/art';
import { contentTop, HEADER_HEIGHT, headerGloss, headerTitleStyle } from '@/components/header';
import { ZenBackdrop } from '@/components/zen';
import { Fonts, Zen } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/lib/i18n';


export default function TabLayout() {
  const c = useTheme();
  const { L } = useLang();
  const insets = useSafeAreaInsets();
  const icon = (name: IconName) =>
    function TabIcon({ color }: { color: unknown }) {
      return <Icon name={name} color={String(color)} size={24} />;
    };

  return (
    // One shared backdrop behind every tab; the tabs are see-through over it.
    <View style={{ flex: 1 }}>
      <ZenBackdrop />
      <Tabs
        screenOptions={{
          // Compact: 34pt under the status bar instead of the usual 56 (components/header.tsx).
          headerStyle: { backgroundColor: Zen.header, height: insets.top + HEADER_HEIGHT },
          headerBackground: headerGloss,
          // Content centered three quarters of the way down the rectangle (components/header.tsx).
          headerStatusBarHeight: contentTop(insets.top),
          headerTintColor: c.navink,
          headerTitleStyle,
          headerTitleAlign: 'left',
          headerShadowVisible: false,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={L('Ajustes', 'Settings')}
              hitSlop={12}
              onPress={() => router.push('/settings' as never)}
              style={({ pressed }) => ({
                marginRight: 16,
                opacity: pressed ? 0.7 : 1,
              })}>
              <Icon name="gear" color={c.navink} size={20} />
            </Pressable>
          ),
          // Pressing a tab lights up that tab's own rectangle (a quarter of the bar) in
          // faint teal, instead of Android's dark circle spreading from the icon.
          // The bottom safe-area padding sits inside the button itself, so the highlight
          // reaches the bottom of the bar (the item style only pads an outer wrapper).
          tabBarButton: (props) => (
            <PlatformPressable
              {...props}
              style={[props.style, { paddingBottom: insets.bottom + 5, borderRadius: 0 }]}
              android_ripple={{ borderless: false, color: Zen.tabPress }}
              pressOpacity={0.6}
            />
          ),
          tabBarActiveTintColor: c.forest,
          tabBarInactiveTintColor: c.muted,
          // Frosted white glass, like the website's cards.
          tabBarStyle: {
            backgroundColor: '#FFFFFFE0',
            // No top border: it sits outside the tab buttons, so it showed as a thin
            // white line between a tab's press highlight and the bar's edge.
            borderTopWidth: 0,
            // The bottom safe-area padding moves into each tab button (above), so a
            // tab's press highlight fills the whole height of the white bar.
            paddingBottom: 0,
          },
          tabBarItemStyle: { borderRadius: 0 },
          tabBarLabelStyle: { fontFamily: Fonts.body600, fontSize: 11.5 },
          sceneStyle: { backgroundColor: 'transparent' },
        }}>
        {/* index only redirects to My Drawer, so it has no tab. */}
        <Tabs.Screen name="index" options={{ href: null }} />
        <Tabs.Screen
          name="drawer"
          options={{
            title: L('Mi cajón', 'My Drawer'),
            tabBarIcon: icon('drawer'),
          }}
        />
        <Tabs.Screen
          name="community"
          options={{
            title: L('Comunidad', 'Community'),
            tabBarIcon: icon('users'),
          }}
        />
        <Tabs.Screen
          name="market"
          options={{
            title: L('Mercado', 'Marketplace'),
            tabBarIcon: icon('tag'),
          }}
        />
        <Tabs.Screen
          name="fixes"
          options={{
            title: L('Reparaciones comunes', 'Common Fixes'),
            tabBarLabel: L('Reparaciones', 'Fixes'),
            tabBarIcon: icon('wrench'),
          }}
        />
      </Tabs>
    </View>
  );
}
