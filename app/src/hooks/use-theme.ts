import { useColorScheme } from 'react-native';

import { Palettes, type Palette } from '@/constants/theme';

// Follows the phone's light or dark setting, like the website's prefers-color-scheme.
export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? Palettes.dark : Palettes.light;
}
