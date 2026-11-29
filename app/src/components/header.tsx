// A compact header (34pt under the status bar instead of the usual 56) with the
// teal water-glass gradient, for every screen. The tabs set the height through headerStyle. Pushed
// screens use the phone's native header, which can't change its height, so the
// root Stack draws this one instead (`header` option); it keeps the back button,
// the title and any headerLeft / headerRight a screen sets.
import { LinearGradient } from 'expo-linear-gradient';
import { getHeaderTitle, Header } from 'expo-router/react-navigation';
import type { NativeStackHeaderProps } from 'expo-router';
import { Platform, StyleSheet, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fonts, Zen } from '@/constants/theme';

export const HEADER_HEIGHT = 34;

// Zen Maru Gothic's letters sit about 1.6px below the middle of their line box at
// 19pt (tall ascent; measured from the font file). 3px of bottom padding lifts them
// 1.5px, so the letters, not the box, are centered, level with the gear and back
// arrow. Android's extra font padding is off for the same reason.
export const headerTitleStyle: TextStyle = { fontFamily: Fonts.display700, fontSize: 19, includeFontPadding: false, paddingBottom: 3 };

// The header's content row runs from the gradient's middle step (half the
// rectangle's height) to its bottom edge, so the title, back arrow and gear are
// centered between those two lines, on any status bar height.
export const contentTop = (statusBar: number) => Math.round((statusBar + HEADER_HEIGHT) / 2);

// The shiny teal glass behind every header, including the status bar strip.
export function HeaderGloss() {
  return (
    <LinearGradient
      colors={Zen.nav as unknown as [string, string, ...string[]]}
      locations={Zen.stops as unknown as [number, number, ...number[]]}
      style={[StyleSheet.absoluteFill, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#FFFFFF99' }]}
    />
  );
}
export const headerGloss = () => <HeaderGloss />;

export function StackHeader({ options, route, back }: NativeStackHeaderProps) {
  const insets = useSafeAreaInsets();
  // An iOS modal is a sheet below the status bar, so it needs no room for it.
  const sheet = options.presentation === 'modal' && Platform.OS === 'ios';
  const top = sheet ? 0 : insets.top;
  return (
    <Header
      title={getHeaderTitle(options, route.name)}
      back={back}
      modal={sheet}
      headerStatusBarHeight={contentTop(top)}
      headerStyle={{ backgroundColor: Zen.header, height: top + HEADER_HEIGHT }}
      headerBackground={headerGloss}
      headerShadowVisible={false}
      headerTintColor={options.headerTintColor}
      headerTitleStyle={headerTitleStyle}
      headerTitleAlign={Platform.OS === 'ios' ? 'center' : 'left'}
      headerLeft={options.headerLeft ? (p) => options.headerLeft!({ tintColor: p.tintColor, canGoBack: !!back }) : undefined}
      headerRight={options.headerRight ? (p) => options.headerRight!({ tintColor: p.tintColor, canGoBack: !!back }) : undefined}
    />
  );
}
