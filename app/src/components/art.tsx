// The website's drawings and icons, using the same SVG source. Colors written as
// var(--name) are filled in from the theme, so they follow light and dark mode.
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import type { Palette } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { DeviceType } from '@/lib/data';
import { useLang } from '@/lib/i18n';

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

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

export function HeroArt() {
  const { L } = useLang();
  const xml =
    '<svg viewBox="0 0 520 420">' +
    '<path d="M290 280 C 360 280, 370 120, 440 110" fill="none" stroke="var(--repair)" stroke-width="3" stroke-dasharray="4 10"/>' +
    '<path d="M290 300 C 370 300, 380 230, 440 225" fill="none" stroke="var(--give)" stroke-width="3" stroke-dasharray="4 10"/>' +
    '<path d="M290 325 C 370 325, 380 340, 440 340" fill="none" stroke="var(--recycle)" stroke-width="3" stroke-dasharray="4 10"/>' +
    '<g font-family="Figtree_700Bold" font-weight="700" font-size="15">' +
    '<rect x="400" y="86" width="112" height="46" rx="23" fill="var(--repair-soft)" stroke="var(--repair)" stroke-width="1.5"/><text x="456" y="114" text-anchor="middle" fill="var(--repair)">' + esc(L('Reparar', 'Repair')) + '</text>' +
    '<rect x="400" y="202" width="112" height="46" rx="23" fill="var(--give-soft)" stroke="var(--give)" stroke-width="1.5"/><text x="456" y="230" text-anchor="middle" fill="var(--give)">' + esc(L('Regalar', 'Give away')) + '</text>' +
    '<rect x="400" y="317" width="112" height="46" rx="23" fill="var(--recycle-soft)" stroke="var(--recycle)" stroke-width="1.5"/><text x="456" y="345" text-anchor="middle" fill="var(--recycle)">' + esc(L('Reciclar', 'Recycle')) + '</text></g>' +
    '<g fill="var(--surface)" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round">' +
    '<rect x="80" y="150" width="120" height="80" rx="6" transform="rotate(-6 140 190)"/><path d="M68 236 L214 222" />' +
    '<rect x="200" y="120" width="44" height="86" rx="8" transform="rotate(10 222 163)"/>' +
    '<rect x="150" y="196" width="70" height="56" rx="6" transform="rotate(4 185 224)"/>' +
    '</g>' +
    '<path d="M110 205 c20 -30 40 10 60 -12" fill="none" stroke="var(--sage)" stroke-width="3"/>' +
    '<path d="M238 212 c 20 10 10 30 30 34" fill="none" stroke="var(--ink)" stroke-width="2"/>' +
    '<rect x="40" y="240" width="270" height="140" rx="14" fill="var(--navbg)"/>' +
    '<rect x="60" y="250" width="230" height="110" rx="10" fill="var(--sage-soft)"/>' +
    '<rect x="140" y="345" width="70" height="12" rx="6" fill="var(--navbg)"/>' +
    '<text x="175" y="306" text-anchor="middle" font-family="JetBrainsMono_400Regular" font-size="13" fill="var(--muted)">' + esc(L('mi cajón', 'my drawer')) + '</text>' +
    '</svg>';
  return (
    <View style={{ width: '100%', maxWidth: 520, aspectRatio: 520 / 420, alignSelf: 'center' }}>
      <Svg
        xml={xml}
        width="100%"
        height="100%"
        label={L('Un cajón con aparatos en desuso y tres caminos: reparar, regalar o reciclar', 'A drawer of unused devices with three paths: repair, give away or recycle')}
      />
    </View>
  );
}

export function AiCamArt() {
  const { L } = useLang();
  const xml =
    '<svg viewBox="0 0 360 440">' +
    '<rect x="70" y="20" width="220" height="400" rx="30" fill="var(--navbg)"/>' +
    '<rect x="84" y="54" width="192" height="250" rx="12" fill="var(--sage-soft)"/>' +
    '<g transform="rotate(-8 180 180)"><rect x="118" y="110" width="124" height="150" rx="10" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.5"/>' +
    '<path d="M140 128 L170 170 L158 196 L196 232 L188 250" fill="none" stroke="var(--danger)" stroke-width="2"/><path d="M170 170 L214 160" fill="none" stroke="var(--danger)" stroke-width="1.6"/></g>' +
    '<g fill="none" stroke="var(--lime)" stroke-width="4" stroke-linecap="round"><path d="M104 84v-18h18"/><path d="M256 84v-18h-18"/><path d="M104 274v18h18"/><path d="M256 274v18h-18"/></g>' +
    '<line x1="100" x2="260" y1="150" y2="150" stroke="var(--lime)" stroke-width="2" opacity=".8"/>' +
    '<rect x="96" y="316" width="168" height="64" rx="14" fill="var(--surface)"/>' +
    '<rect x="108" y="328" width="26" height="16" rx="4" fill="var(--lime)"/><text x="121" y="340" text-anchor="middle" font-family="JetBrainsMono_500Medium" font-size="10" font-weight="600" fill="var(--lime-ink)">IA</text>' +
    '<text x="142" y="341" font-family="Figtree_700Bold" font-size="12" font-weight="700" fill="var(--ink)">' + esc(L('Pantalla rota', 'Cracked screen')) + '</text>' +
    '<text x="108" y="365" font-family="Figtree_400Regular" font-size="11.5" fill="var(--muted)">' + esc(L('¿El táctil responde?', 'Does touch still work?')) + '</text>' +
    '<circle cx="180" cy="400" r="9" fill="none" stroke="var(--navink)" stroke-width="2.5"/>' +
    '</svg>';
  return (
    <Svg
      xml={xml}
      width={260}
      height={318}
      label={L('Un celular apunta su cámara a una tablet con la pantalla rota y la IA responde', 'A phone points its camera at a tablet with a cracked screen and the AI replies')}
    />
  );
}

const STEPS = [
  '<rect x="8" y="22" width="40" height="26" rx="4"/><path d="M20 22v-8h16v8M22 35h12"/>',
  '<path d="M28 8v14"/><path d="M28 22 L12 40M28 22v20M28 22l16 18"/><circle cx="12" cy="44" r="4"/><circle cx="28" cy="46" r="4"/><circle cx="44" cy="44" r="4"/>',
  '<path d="M28 50s-14-13-14-24a14 14 0 0 1 28 0c0 11-14 24-14 24z"/><circle cx="28" cy="26" r="5"/>',
  '<rect x="9" y="12" width="38" height="36" rx="4"/><path d="M9 22h38M19 8v8M37 8v8M18 32l6 6 12-12"/>',
];
export function StepIcon({ i }: { i: number }) {
  return (
    <Svg
      xml={'<svg viewBox="0 0 56 56" fill="none" stroke="var(--forest)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' + STEPS[i] + '</svg>'}
      width={56}
      height={56}
    />
  );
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

export function BrandIcon({ color }: { color: string }) {
  return (
    <SvgXml
      xml={'<svg viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linecap="round"><path d="M4 12a8 8 0 0 1 13.7-5.6"/><path d="M18 3v4h-4"/><path d="M20 12a8 8 0 0 1-13.7 5.6"/><path d="M6 21v-4h4"/></svg>'}
      width={22}
      height={22}
    />
  );
}

// Line icons in the same style as the website's device icons, for the tab bar and controls.
const ICONS = {
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-6h4v6"/>',
  drawer: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M10 14h4"/><path d="M6 9V5h12v4"/>',
  chart: '<path d="M4 20h16"/><rect x="6" y="11" width="3" height="7" rx="1"/><rect x="11" y="6" width="3" height="12" rx="1"/><rect x="16" y="13" width="3" height="5" rx="1"/>',
  wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5"/><path d="M14.5 6.5L17 4"/>',
  chat: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/><path d="M9 11h6M9 14h4"/>',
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
