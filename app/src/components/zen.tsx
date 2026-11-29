// The Technozen look from the website (public/index.html, "TECHNOZEN THEME"):
// - ZenBackdrop: a solid pale-mint background (Zen.page).
// - The tabs share a single backdrop behind all of them ((tabs)/_layout.tsx) and are
//   see-through (Palette.screen), so switching tabs draws nothing new.
// - ZenScreen: a backdrop for one pushed screen (root Stack screenLayout), which has
//   to cover the screen under it.
// - Gloss: the glossy pebble fill (gradient with a sharp middle step and a shine on
//   top) used by buttons, chips and the header.
import { LinearGradient } from 'expo-linear-gradient';
import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Zen } from '@/constants/theme';

// ---------------- gloss ----------------
type GlossKind = 'water' | 'leaf' | 'ghost' | 'danger';
// Every kind gives explicit locations: switching a gradient between 4 and 2 colors
// without them leaves the old fill on screen (it looked like chips never changed).
const GLOSS: Record<GlossKind, { colors: readonly string[]; locations: readonly number[] }> = {
  water: { colors: Zen.water, locations: Zen.stops },
  leaf: { colors: Zen.leaf, locations: Zen.stops },
  ghost: { colors: Zen.ghost, locations: [0, 1] },
  danger: { colors: Zen.danger, locations: Zen.stops },
};

// Fills its parent (which needs overflow: 'hidden' and a border radius).
export const Gloss = memo(function Gloss({ kind }: { kind: GlossKind }) {
  const g = GLOSS[kind];
  return (
    <>
      {/* keyed by kind, so a chip switching between selected and not redraws its fill */}
      <LinearGradient
        key={kind}
        pointerEvents="none"
        colors={g.colors as unknown as [string, string, ...string[]]}
        locations={g.locations as unknown as [number, number, ...number[]]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        key={kind + '-shine'}
        pointerEvents="none"
        colors={kind === 'ghost' ? ['#FFFFFFE6', '#FFFFFF00'] : ['#FFFFFF99', '#FFFFFF0A']}
        locations={[0, 1]}
        style={styles.shine}
      />
    </>
  );
});

// ---------------- backdrop ----------------
// A plain solid color behind every screen: the pale mint under the website's
// Technozen background (Zen.page). No picture, nothing drawn.
export const ZenBackdrop = memo(function ZenBackdrop() {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: Zen.page }]} />;
});

// A screen on the Technozen backdrop. Used as screenLayout by the navigators.
export function ZenScreen({ children }: { children: ReactNode }) {
  return (
    <View style={styles.screen}>
      <ZenBackdrop />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Zen.page },
  shine: { position: 'absolute', left: '8%', right: '8%', top: 1, height: '42%', borderRadius: 999 },
});
