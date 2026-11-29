// The website's drawings and icons, using the same SVG source. Colors written as
// var(--name) are filled in from the theme, so they follow light and dark mode.
import { memo } from 'react';
import { SvgXml as RawSvgXml } from 'react-native-svg';

import type { Palette } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { DeviceType } from '@/lib/data';

// var(--repair-soft) -> c.repairSoft
// SvgXml parses its whole XML string on every render. Memoized, an icon or drawing
// whose string and size haven't changed isn't parsed again when its screen
// re-renders (every store commit re-renders the screens).
const SvgXml = memo(RawSvgXml);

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
  // Lucide (ISC licence), like the gear and wrench.
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
} as const;
export type IconName = keyof typeof ICONS;

// `fill` fills the shape too, e.g. a liked heart.
export function Icon({ name, color, size = 22, stroke = 1.8, fill }: { name: IconName; color: string; size?: number; stroke?: number; fill?: string }) {
  return (
    <SvgXml
      xml={'<svg viewBox="0 0 24 24" fill="' + (fill || 'none') + '" stroke="' + color + '" stroke-width="' + stroke + '" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>'}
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

// Illustrations for the example posts on the Community tab (lib/community.ts), 4:3.
const PROJECTS = {
  homelab: `<rect width="320" height="240" fill="var(--sage-soft)"/><circle cx="250" cy="62" r="34" fill="var(--surface)" opacity=".7"/><path d="M60 150 L260 150 L280 190 L40 190 Z" fill="var(--surface)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 190 L280 190 L280 198 L40 198 Z" fill="var(--sage)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><g fill="var(--sage-soft)" stroke="var(--ink)" stroke-width="2"><rect x="78" y="158" width="18" height="8" rx="2"/><rect x="100" y="158" width="18" height="8" rx="2"/><rect x="122" y="158" width="18" height="8" rx="2"/><rect x="144" y="158" width="18" height="8" rx="2"/><rect x="166" y="158" width="18" height="8" rx="2"/><rect x="188" y="158" width="18" height="8" rx="2"/><rect x="210" y="158" width="18" height="8" rx="2"/><rect x="72" y="170" width="18" height="8" rx="2"/><rect x="94" y="170" width="130" height="8" rx="2"/><rect x="228" y="170" width="18" height="8" rx="2"/></g><path d="M92 150 v-10 h20 v10 M208 150 v-10 h20 v10" fill="var(--surface)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="250" cy="182" r="4" fill="var(--lime)" stroke="var(--ink)" stroke-width="1.5"/><path d="M280 180 C300 180 300 140 300 120" fill="none" stroke="var(--repair)" stroke-width="4" stroke-linecap="round"/><rect x="292" y="104" width="16" height="16" rx="3" fill="var(--repair)"/><g stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="var(--surface)"><rect x="44" y="54" width="62" height="44" rx="10"/><rect x="122" y="40" width="62" height="44" rx="10"/><rect x="200" y="78" width="62" height="44" rx="10" fill="var(--surface)"/></g><path d="M70 66 l16 10 l-16 10 z" fill="var(--repair)"/><path d="M153 50 l14 6 v9 c0 8 -6 12 -14 15 c-8 -3 -14 -7 -14 -15 v-9 z" fill="var(--give-soft)" stroke="var(--give)" stroke-width="2.5" stroke-linejoin="round"/><path d="M218 106 a9 9 0 0 1 3 -17 a12 12 0 0 1 22 2 a8 8 0 0 1 1 15 z" fill="var(--recycle-soft)" stroke="var(--recycle)" stroke-width="2.5" stroke-linejoin="round"/><path d="M75 98 L100 150 M153 84 L160 150 M231 122 L220 150" stroke="var(--muted)" stroke-width="2" stroke-dasharray="4 5" fill="none"/>`,
  phonecam: `<rect width="320" height="240" fill="var(--repair-soft)"/><rect x="40" y="26" width="240" height="190" rx="6" fill="var(--surface)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M160 26 v190 M40 121 h240" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M58 200 l40 -40 M70 210 l60 -60 M190 110 l40 -40 M205 112 l50 -50" stroke="var(--sage)" stroke-width="3" stroke-linecap="round"/><circle cx="160" cy="121" r="14" fill="var(--sage)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M160 121 L160 96" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="124" y="70" width="72" height="34" rx="8" fill="var(--sage)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="104" y="48" width="112" height="60" rx="10" fill="var(--ink)" stroke="var(--ink)" stroke-width="3"/><rect x="114" y="56" width="92" height="44" rx="5" fill="var(--repair)"/><circle cx="200" cy="64" r="5" fill="var(--danger)"/><path d="M126 92 l18 -18 l12 12 l10 -8 l20 14" fill="none" stroke="var(--repair-soft)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><g fill="none" stroke="var(--repair)" stroke-width="4" stroke-linecap="round"><path d="M232 168 a16 16 0 0 1 22 0"/><path d="M224 158 a28 28 0 0 1 38 0"/><path d="M216 148 a40 40 0 0 1 54 0"/></g><circle cx="243" cy="178" r="4" fill="var(--repair)"/>`,
  dashboard: `<rect width="320" height="240" fill="var(--recycle-soft)"/><path d="M0 196 H320" stroke="var(--sage)" stroke-width="3"/><rect x="70" y="40" width="180" height="128" rx="14" fill="var(--ink)" stroke="var(--ink)" stroke-width="3"/><rect x="82" y="52" width="156" height="104" rx="6" fill="var(--surface)"/><rect x="92" y="62" width="64" height="40" rx="5" fill="var(--warn-soft)"/><circle cx="112" cy="82" r="9" fill="var(--lime)" stroke="var(--warn)" stroke-width="2"/><path d="M130 76 h18 M130 86 h12" stroke="var(--warn)" stroke-width="3" stroke-linecap="round"/><rect x="164" y="62" width="64" height="84" rx="5" fill="var(--sage-soft)"/><g stroke="var(--give)" stroke-width="3" stroke-linecap="round"><path d="M174 76 h44 M174 90 h36 M174 104 h40 M174 118 h28 M174 132 h34"/></g><rect x="92" y="110" width="64" height="36" rx="5" fill="var(--repair-soft)"/><g fill="var(--repair)"><rect x="100" y="118" width="8" height="8" rx="1"/><rect x="112" y="118" width="8" height="8" rx="1"/><rect x="124" y="118" width="8" height="8" rx="1"/><rect x="136" y="118" width="8" height="8" rx="1"/><rect x="100" y="130" width="8" height="8" rx="1"/><rect x="112" y="130" width="8" height="8" rx="1" fill="var(--danger)"/><rect x="124" y="130" width="8" height="8" rx="1"/></g><path d="M160 168 C160 182 150 190 150 196" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/><path d="M240 196 v-22 h30 v22" fill="var(--surface)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M270 180 h8 a6 6 0 0 1 0 10 h-8" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M248 166 c0 -6 6 -6 6 -12 M260 166 c0 -6 6 -6 6 -12" fill="none" stroke="var(--muted)" stroke-width="2.5" stroke-linecap="round"/>`,
  nas: `<rect width="320" height="240" fill="var(--give-soft)"/><rect x="150" y="34" width="110" height="176" rx="10" fill="var(--surface)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="166" y="56" width="78" height="26" rx="4" fill="var(--sage-soft)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="166" y="90" width="78" height="26" rx="4" fill="var(--sage-soft)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="232" cy="69" r="4" fill="var(--lime)"/><circle cx="232" cy="103" r="4" fill="var(--lime)"/><path d="M176 69 h36 M176 103 h36" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"/><g stroke="var(--muted)" stroke-width="2.5" stroke-linecap="round"><path d="M170 140 h70 M170 150 h70 M170 160 h70"/></g><circle cx="205" cy="190" r="7" fill="var(--sage)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="34" y="70" width="52" height="92" rx="9" fill="var(--ink)" stroke="var(--ink)" stroke-width="3"/><rect x="40" y="80" width="40" height="66" rx="3" fill="var(--surface)"/><path d="M44 140 l10 -14 l8 9 l6 -6 l8 11 z" fill="var(--give)"/><circle cx="70" cy="96" r="5" fill="var(--lime)"/><g fill="var(--surface)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><rect x="96" y="58" width="34" height="28" rx="4" transform="rotate(-8 113 72)"/><rect x="100" y="100" width="34" height="28" rx="4" transform="rotate(6 117 114)"/></g><path d="M103 80 l7 -9 l5 6 l4 -4 l6 8 z" fill="var(--repair)" transform="rotate(-8 113 72)"/><path d="M107 122 l7 -9 l5 6 l4 -4 l6 8 z" fill="var(--recycle)" transform="rotate(6 117 114)"/><path d="M92 160 C118 170 128 150 142 150" fill="none" stroke="var(--give)" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="2 7"/><path d="M136 144 l8 6 l-8 6" fill="none" stroke="var(--give)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  monitor: `<rect width="320" height="240" fill="var(--warn-soft)"/><path d="M30 196 H290" stroke="var(--recycle)" stroke-width="3" stroke-linecap="round" opacity=".4"/><rect x="36" y="128" width="96" height="62" rx="5" fill="var(--sage)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 190 h112 l-6 8 h-100 z" fill="var(--surface)" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="44" y="136" width="80" height="46" rx="2" fill="var(--repair)"/><path d="M150 70 L286 70 L286 168 L150 168 Z" fill="var(--ink)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/><rect x="158" y="78" width="120" height="82" rx="2" fill="var(--repair)"/><path d="M166 92 h56 M166 104 h80 M166 116 h40" stroke="var(--repair-soft)" stroke-width="5" stroke-linecap="round"/><path d="M262 168 L274 196 M174 168 L166 196" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M214 168 v10" stroke="var(--muted)" stroke-width="5"/><rect x="192" y="178" width="46" height="16" rx="3" fill="var(--give)" stroke="var(--ink)" stroke-width="2"/><g fill="var(--lime)"><rect x="198" y="182" width="7" height="7" rx="1"/><rect x="209" y="182" width="12" height="8" rx="1"/></g><circle cx="230" cy="186" r="2.5" fill="var(--warn-soft)"/><path d="M132 176 C160 176 170 186 192 186" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><g fill="none" stroke="var(--warn)" stroke-width="3" stroke-linecap="round"><path d="M110 40 l8 12 M132 32 v14 M154 40 l-8 12"/></g>`,
};
export type ProjectArtName = keyof typeof PROJECTS;
export function ProjectArt({ name, width, height }: { name: ProjectArtName; width: number | `${number}%`; height?: number }) {
  return <Svg xml={'<svg viewBox="0 0 320 240">' + PROJECTS[name] + '</svg>'} width={width} height={height ?? (typeof width === 'number' ? Math.round((width * 3) / 4) : undefined)} />;
}
