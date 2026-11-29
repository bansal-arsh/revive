// "My impact" at the bottom of My Drawer: how many of your devices you've handed
// over on each route, and their estimated weight. Moved here from the removed Dashboard.
import { type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Card, Pill, T } from '@/components/ui';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fmtKg, routeOf, ROUTES, WEIGHT, type Route } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { myDevices, useStore } from '@/lib/store';

export function MyImpact() {
  const { L, lang } = useLang();
  useStore();
  const delivered = myDevices().filter((d) => d.status === 'delivered');
  const kg = delivered.reduce((s, d) => s + (WEIGHT[d.type] || 0), 0);

  return (
    <Card>
      <T v="h3">{L('Mi impacto', 'My impact')}</T>
      <View style={{ gap: 10, marginTop: 12 }}>
        <ImpactRow a={null} b={<Hd>{L('Confirmado', 'Confirmed')}</Hd>} />
        {(['repair', 'give_away', 'recycle'] as Route[]).map((r) => (
          <ImpactRow
            key={r}
            a={<Pill kind={r}>{L(ROUTES[r][0], ROUTES[r][1])}</Pill>}
            b={<V>{delivered.filter((d) => routeOf(d) === r).length}</V>}
          />
        ))}
        <ImpactRow a={<T v="small">{L('Fuera del cajón', 'Out of the drawer')}</T>} b={<V>{delivered.length}</V>} />
        <ImpactRow a={<T v="small">{L('kg estimados', 'Est. kg')}</T>} b={<V>{fmtKg(kg, lang)}</V>} />
      </View>
      <T v="small" muted style={{ marginTop: 12 }}>
        {L(
          'Marcar un aparato como entregado no prueba que se recicló ni que se evitó un residuo. "Confirmado" significa que marcaste la entrega; el destino final es el que declara cada lugar.',
          'Marking a device as delivered does not prove it was recycled or that waste was prevented. "Confirmed" means you marked the handover; the final route is what each place states.',
        )}
      </T>
    </Card>
  );
}

const Hd = ({ children }: { children: string }) => {
  const c = useTheme();
  return <Text style={{ fontFamily: Fonts.mono, fontSize: 11.5, letterSpacing: 0.7, textTransform: 'uppercase', color: c.muted }}>{children}</Text>;
};
const V = ({ children }: { children: ReactNode }) => {
  const c = useTheme();
  return <Text style={{ fontFamily: Fonts.body600, fontSize: 14.1, color: c.ink, fontVariant: ['tabular-nums'] }}>{children}</Text>;
};
function ImpactRow({ a, b }: { a: ReactNode; b: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ width: 120 }}>{a}</View>
      <View style={{ flex: 1 }}>{b}</View>
    </View>
  );
}
