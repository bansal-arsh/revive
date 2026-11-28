/**
 * Colors, fonts and sizes for the app. The app is light mode only.
 */

import { Platform } from 'react-native';

// One warm neutral ramp (a repair bench, not a screen) plus the green accent.
// The accent is kept for Start, Send and the safe check on each cause.
export const Colors = {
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
} as const;

export type ThemeColor = keyof typeof Colors;

// Instrument Sans for the interface, Fraunces for large headlines only.
// Each weight is its own family, so set fontFamily instead of fontWeight.
// The files are loaded in app/_layout.tsx.
export const Fonts = {
  regular: 'InstrumentSans_400Regular',
  semibold: 'InstrumentSans_600SemiBold',
  display: 'Fraunces_500Medium',
} as const;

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
