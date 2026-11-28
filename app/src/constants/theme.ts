/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  // One warm neutral ramp (a repair bench, not a screen) plus the green accent.
  // The accent is kept for Start, Send and the safe check on each cause.
  light: {
    text: '#1F1B16',
    textSecondary: '#5E554A',
    textMuted: '#7B7266',
    background: '#F7F4EE',
    surface: '#FDFBF7',
    backgroundElement: '#EFE9DF',
    backgroundSelected: '#E5DDD0',
    border: '#1F1B161A',
    tint: '#1F7A5C',
    onTint: '#FFFFFF',
    danger: '#B3261E',
    dangerBackground: '#F9E7E2',
    noticeBackground: '#F6ECD2',
  },
  dark: {
    text: '#EFE9DE',
    textSecondary: '#AAA398',
    textMuted: '#8A847A',
    background: '#161513',
    surface: '#1C1A18',
    backgroundElement: '#262421',
    backgroundSelected: '#302D29',
    border: '#EFE9DE14',
    tint: '#4CC79A',
    onTint: '#04241A',
    danger: '#FFB4AB',
    dangerBackground: '#3A1814',
    noticeBackground: '#332B16',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

// Corner radius by size. A box inside a padded box uses outer radius minus padding, at least 4.
export const Radius = {
  control: 10,
  card: 14,
} as const;

export const IconSize = 18;
export const IconStroke = 1.5;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
