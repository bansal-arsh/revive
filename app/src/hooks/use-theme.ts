import { Palettes, type Palette } from '@/constants/theme';

// The Technozen look is always light, like the website.
export function useTheme(): Palette {
  return Palettes.light;
}
