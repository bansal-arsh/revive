/**
 * Colors, fonts and sizes, copied from the website (public/index.html, :root).
 * Light and dark follow the phone's setting, like the website.
 */

export const Palettes = {
  light: {
    bg: '#F7F4EC',
    surface: '#FFFDF8',
    ink: '#16271D',
    muted: '#56645A',
    line: '#DCDCCC',
    forest: '#1F3D2B',
    forestInk: '#F7F4EC',
    sage: '#A9BFA5',
    sageSoft: '#E4EBDF',
    lime: '#B5D334',
    limeInk: '#1F3D2B',
    repair: '#2D6A8E',
    repairSoft: '#DDEAF1',
    give: '#2F7A3E',
    giveSoft: '#DDEEDD',
    recycle: '#7A5A12',
    recycleSoft: '#F3E8CB',
    navbg: '#1F3D2B',
    navink: '#F7F4EC',
    warn: '#8A4B00',
    warnSoft: '#FBE7C8',
    danger: '#A3261B',
    dangerSoft: '#F8DAD5',
  },
  dark: {
    bg: '#0F1A14',
    surface: '#16241B',
    ink: '#EDEBDF',
    muted: '#A3B0A3',
    line: '#2B3B30',
    forest: '#B5D334',
    forestInk: '#10200F',
    sage: '#4E6650',
    sageSoft: '#1D2E22',
    lime: '#B5D334',
    limeInk: '#10200F',
    repair: '#7DB7D8',
    repairSoft: '#16303D',
    give: '#7FCB8C',
    giveSoft: '#173321',
    recycle: '#E2BE68',
    recycleSoft: '#352B12',
    navbg: '#14281B',
    navink: '#EDEBDF',
    warn: '#F0B467',
    warnSoft: '#3A2A12',
    danger: '#F08B80',
    dangerSoft: '#3E1C18',
  },
} as const;

export type Palette = { [K in keyof typeof Palettes.light]: string };

// --display (Archivo), --body (Figtree), --mono (JetBrains Mono).
// Each weight is its own family, so set fontFamily, not fontWeight.
// The files are loaded in app/_layout.tsx.
export const Fonts = {
  display700: 'Archivo_700Bold',
  display800: 'Archivo_800ExtraBold',
  display900: 'Archivo_900Black',
  body: 'Figtree_400Regular',
  body500: 'Figtree_500Medium',
  body600: 'Figtree_600SemiBold',
  body700: 'Figtree_700Bold',
  mono: 'JetBrainsMono_400Regular',
  mono500: 'JetBrainsMono_500Medium',
} as const;

// --r and the other radii used on the website.
export const Radius = { r: 14, md: 12, sm: 11, input: 9, pill: 999 } as const;

// Page side padding (.wrap) and the widest the content gets.
export const Gutter = 16;
export const MaxWidth = 1180;
