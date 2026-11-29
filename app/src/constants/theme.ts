/**
 * Colors, fonts and sizes from the website's Technozen theme (public/index.html,
 * "TECHNOZEN THEME"): a misty sky over still water, white frosted glass, water-teal
 * and leaf-green pebble buttons, rounded Zen Maru Gothic headings. Like the website,
 * it's always light. Alpha colors are written as #RRGGBBAA.
 */

const technozen = {
  // Element backgrounds (inputs, chat bubbles); whole screens use `screen`.
  bg: '#FFFFFFD1',
  // See-through: screens sit on the shared backdrop (components/zen.tsx).
  screen: 'transparent',
  // Frosted glass for cards; see Glass below for the edge and shadow.
  surface: '#FFFFFFB8',
  // Solid white for things that slide or pop over other content (bottom sheets,
  // dialogs), where see-through glass would show the screen behind.
  overlay: '#FFFFFF',
  ink: '#1F3A3A',
  muted: '#5D7774',
  line: '#46786E2E',
  forest: '#2B8A85',
  forestInk: '#FFFFFF',
  sage: '#9CBFAE',
  sageSoft: '#D6EAE0BF',
  lime: '#7CB46A',
  limeInk: '#FFFFFF',
  repair: '#2D7AA0',
  repairSoft: '#D6EAF4E6',
  give: '#4F8F45',
  giveSoft: '#E0F0D6EB',
  recycle: '#94732C',
  recycleSoft: '#F5ECD2EB',
  navbg: '#2B6F6B',
  navink: '#FFFFFF',
  warn: '#9A6214',
  warnSoft: '#FCEED2EB',
  danger: '#B3392D',
  dangerSoft: '#FAE0DCEB',
};

// Same palette both ways: the Technozen look is always light.
export const Palettes = { light: technozen, dark: technozen } as const;

export type Palette = { [K in keyof typeof technozen]: string };

// Glossy pebble gradients (top to bottom) and their borders, for buttons, the
// header, chips and the user's chat bubbles.
export const Zen = {
  water: ['#A9E4DD', '#4FB3AA', '#2B8A85', '#5CBDB3'] as const,
  waterBorder: '#24736F',
  leaf: ['#D3EFB8', '#8CC76F', '#6AA955', '#98CF7C'] as const,
  leafBorder: '#55903F',
  ghost: ['#FFFFFF', '#E8F4EFD9'] as const,
  ghostBorder: '#508C8259',
  danger: ['#F2B2A8', '#D6604F', '#B3392D', '#DA6D5C'] as const,
  dangerBorder: '#8F2B21',
  // The sharp step in the middle of each gloss, like the website's 48% / 52%.
  stops: [0, 0.48, 0.52, 1] as const,
  // Headers: the website's teal water-glass gradient (top to bottom, sharp middle
  // step); `header` is the solid color under it.
  header: '#2B8A85',
  nav: ['#78C4BA', '#348C84', '#267670', '#3C968C'] as const,
  // Tab press: a faint teal fill over the whole tab.
  tabPress: '#2B8A8533',
  // Card glass: bright edge and a soft teal shadow.
  glassEdge: '#FFFFFFF2',
  shadow: '#285A55',
  // Behind everything, under the backdrop drawing.
  page: '#EEF6F2',
} as const;

// --display (Zen Maru Gothic), --body (Open Sans), --mono (JetBrains Mono).
// Each weight is its own family, so set fontFamily, not fontWeight.
// The files are loaded in app/_layout.tsx. The display700/800/900 names are kept
// so existing screens don't change; Zen Maru Gothic headings are 700 like the website.
export const Fonts = {
  display700: 'ZenMaruGothic_700Bold',
  display800: 'ZenMaruGothic_700Bold',
  display900: 'ZenMaruGothic_900Black',
  body: 'OpenSans_400Regular',
  body500: 'OpenSans_500Medium',
  body600: 'OpenSans_600SemiBold',
  body700: 'OpenSans_700Bold',
  mono: 'JetBrainsMono_400Regular',
  mono500: 'JetBrainsMono_500Medium',
} as const;

// --r (22px in Technozen) and the other radii used on the website.
export const Radius = { r: 22, md: 16, sm: 12, input: 11, pill: 999 } as const;

// Page side padding (.wrap) and the widest the content gets.
export const Gutter = 16;
export const MaxWidth = 1180;
