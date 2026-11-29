// The website's drawings and icons, using the same SVG source. Colors written as
// var(--name) are filled in from the theme, so they follow light and dark mode.
import { SvgXml } from 'react-native-svg';

import type { Palette } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { DeviceType } from '@/lib/data';

// var(--repair-soft) -> c.repairSoft
function fill(xml: string, c: Palette) {
  return xml.replace(/var\(--([a-z-]+)\)/g, (_, name: string) => {
    const key = name.replace(/-([a-z])/g, (_m: string, ch: string) => ch.toUpperCase()) as keyof Palette;
    return c[key] || '#000';
  });
}

function Svg({ xml, width, height, label }: { xml: string; width: number | string; height?: number | string; label?: string }) {
  const c = useTheme();
  return <SvgXml xml={fill(xml, c)} width={width} height={height} accessibilityLabel={label} />;
}

const DEVICE: Record<DeviceType, string> = {
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
  tablet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M11 18h2"/>',
  laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 18.5h19"/>',
  desktop: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16v4"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8"/>',
  small_appliance: '<path d="M6 8h12l-1 12H7z"/><path d="M9 8V5h6v3"/>',
  cable_charger: '<path d="M8 3v5M16 3v5"/><rect x="6" y="8" width="12" height="6" rx="2"/><path d="M12 14v3a4 4 0 0 1-4 4"/>',
  battery_pack: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4"/><path d="M11 9l-2 3h4l-2 3"/>',
  other: '<circle cx="12" cy="12" r="8"/><path d="M12 8v5M12 16h.01"/>',
};
export function DeviceIcon({ type }: { type: DeviceType }) {
  return (
    <Svg
      xml={'<svg viewBox="0 0 24 24" fill="none" stroke="var(--ink)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (DEVICE[type] || '') + '</svg>'}
      width={26}
      height={26}
    />
  );
}

export function CamIcon({ color }: { color: string }) {
  return (
    <SvgXml
      xml={'<svg viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>'}
      width={16}
      height={16}
    />
  );
}

// Line icons in the same style as the website's device icons, for the tab bar and controls.
const ICONS = {
  drawer: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M10 14h4"/><path d="M6 9V5h12v4"/>',
  chart: '<path d="M4 20h16"/><rect x="6" y="11" width="3" height="7" rx="1"/><rect x="11" y="6" width="3" height="12" rx="1"/><rect x="16" y="13" width="3" height="5" rx="1"/>',
  // Lucide's wrench (ISC licence), like the gear and tag.
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  chat: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  more: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M21 16l-5-5-9 8"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18"/>',
  shield: '<path d="M12 3l7 3v6c0 4-3 7.5-7 9-4-1.5-7-5-7-9V6z"/>',
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, color, size = 22, stroke = 1.8 }: { name: IconName; color: string; size?: number; stroke?: number }) {
  return (
    <SvgXml
      xml={'<svg viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="' + stroke + '" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>'}
      width={size}
      height={size}
    />
  );
}

export function EmptyDrawerIcon() {
  return (
    <Svg
      xml={'<svg viewBox="0 0 56 56" fill="none" stroke="var(--sage)" stroke-width="2.4"><rect x="6" y="20" width="44" height="28" rx="5"/><path d="M22 34h12"/></svg>'}
      width={56}
      height={56}
    />
  );
}
