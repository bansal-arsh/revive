// Shared pieces of the marketplace screens: the listing tile in the grid, the
// seller line, and the prompts shown when Supabase isn't set up or you're a guest.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DeviceIcon, Icon } from '@/components/art';
import { Btn, Card, Pill, T } from '@/components/ui';
import { Fonts, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CONDS, type DeviceType } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { fmtPrice, personName, photoUrl, type Listing, type Profile } from '@/lib/market';

// Grid tile: square photo, price, title and comuna, like a marketplace feed.
export function ListingTile({ l, width }: { l: Listing; width: number }) {
  const c = useTheme();
  const { L } = useLang();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={l.title}
      onPress={() => router.push(('/market/' + l.id) as never)}
      style={({ pressed }) => [{ width, gap: 4 }, pressed && { opacity: 0.85 }]}>
      <ListingPhoto path={l.photos[0]} type={l.category} size={width} />
      <Text style={{ fontFamily: Fonts.body700, fontSize: 15.2, color: c.ink }}>{fmtPrice(l.price_clp, L('Gratis', 'Free'))}</Text>
      <Text numberOfLines={2} style={{ fontFamily: Fonts.body, fontSize: 13.6, lineHeight: 18, color: c.ink }}>
        {l.title}
      </Text>
      <Text numberOfLines={1} style={{ fontFamily: Fonts.body, fontSize: 12.6, color: c.muted }}>
        {l.comuna}
        {l.status !== 'active' ? ' · ' + (l.status === 'sold' ? L('Vendido', 'Sold') : L('Retirado', 'Removed')) : ''}
      </Text>
    </Pressable>
  );
}

// A listing photo, or the device-type drawing when it has none.
export function ListingPhoto({ path, type, size, height, radius = Radius.md }: { path?: string; type: DeviceType; size: number | `${number}%`; height?: number; radius?: number }) {
  const c = useTheme();
  return (
    <View style={{ width: size, height: height ?? (typeof size === 'number' ? size : undefined), aspectRatio: height ? undefined : 1, borderRadius: radius, overflow: 'hidden', backgroundColor: c.sageSoft, alignItems: 'center', justifyContent: 'center' }}>
      {path ? <Image source={{ uri: photoUrl(path) }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : <DeviceIcon type={type} />}
    </View>
  );
}

export function ConditionPill({ l }: { l: Pick<Listing, 'condition'> }) {
  const { L } = useLang();
  const kind = l.condition === 'works' ? 'give_away' : l.condition === 'partly_works' ? 'repair' : l.condition === 'dead' ? 'recycle' : 'grey';
  return (
    <Pill kind={kind} dot>
      {L(CONDS[l.condition][0], CONDS[l.condition][1])}
    </Pill>
  );
}

// "Ana" over "@ana · La Florida": who is selling or asking.
export function PersonLine({ p, sub }: { p: Pick<Profile, 'username' | 'display_name' | 'comuna'> | null | undefined; sub?: string }) {
  const c = useTheme();
  const { L } = useLang();
  const name = personName(p, L('Usuario de Revive', 'Revive user'));
  const handle = p?.username && name !== '@' + p.username ? '@' + p.username : '';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, overflow: 'hidden', backgroundColor: c.forest, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: Fonts.display800, fontSize: 18, color: c.forestInk }}>{name.replace('@', '').slice(0, 1).toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T bold>{name}</T>
        <T v="small" muted>
          {[handle, p?.comuna, sub].filter(Boolean).join(' · ')}
        </T>
      </View>
    </View>
  );
}

export function NotConfigured() {
  const { L } = useLang();
  return (
    <Card style={{ gap: 8 }}>
      <T v="h3">{L('El mercado aún no está conectado', "The marketplace isn't connected yet")}</T>
      <T v="small" muted>
        {L(
          'Falta conectar la app a Supabase (EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY). Sigue SETUP.md.',
          'The app still needs to be connected to Supabase (EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY). Follow SETUP.md.',
        )}
      </T>
    </Card>
  );
}

// Selling and messaging need an account.
export function SignInPrompt({ why }: { why: string }) {
  const c = useTheme();
  const { L } = useLang();
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="user" color={c.muted} />
        <T style={{ flex: 1 }}>{why}</T>
      </View>
      <Btn sm onPress={() => router.push('/settings' as never)} style={{ alignSelf: 'flex-start' }}>
        {L('Iniciar sesión', 'Sign in')}
      </Btn>
    </Card>
  );
}

// "hace 3 h" / "3 h ago", for listings and messages.
export function ago(iso: string, L: (es: string, en: string) => string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return L('ahora', 'now');
  const m = s / 60;
  if (m < 60) return L('hace ' + Math.floor(m) + ' min', Math.floor(m) + ' min ago');
  const h = m / 60;
  if (h < 24) return L('hace ' + Math.floor(h) + ' h', Math.floor(h) + ' h ago');
  const d = Math.floor(h / 24);
  if (d < 30) return L('hace ' + d + (d === 1 ? ' día' : ' días'), d + (d === 1 ? ' day ago' : ' days ago'));
  return new Date(iso).toLocaleDateString('es-CL');
}
