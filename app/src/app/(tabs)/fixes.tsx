// Common Fixes (the website's #fixes page).
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';

import { Band, go, Page } from '@/components/page';
import { Icon } from '@/components/art';
import { NearbyRepairers } from '@/components/nearby-repairers';
import { Btn, Card, Chips, Dot, Link, Pill, pillColors, Row, SearchBar, Seg, T } from '@/components/ui';
import { Fonts, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CATS, DIFF, GUIDES, TYPES, type Category, type Route } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { commit, findDevice, useStore } from '@/lib/store';

const open = (u: string) => Linking.openURL(u).catch(() => {});

export default function Fixes() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const { cat } = useLocalSearchParams<{ cat?: string }>();

  // #fixes-phones etc. pick a category; plain #fixes shows all.
  useEffect(() => {
    S.fixCat = cat && cat in CATS ? (cat as Category) : 'all';
    commit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat]);

  const back = S.backTo ? findDevice(S.backTo) : null;
  const q = S.fixQuery.trim().toLowerCase();
  const list = GUIDES.filter(
    (g) =>
      (S.fixCat === 'all' || g.cat.includes(S.fixCat)) &&
      (!q || [g.t[0], g.t[1], g.sym[0], g.sym[1], g.comp, g.cat.map((x) => CATS[x].join(' ')).join(' ')].join(' ').toLowerCase().includes(q)),
  );

  return (
    <Page>
      <T v="h2" style={{ fontSize: 24, lineHeight: 26 }}>{L('¿Se puede arreglar en vez de botarlo?', 'Can it be fixed instead of thrown away?')}</T>
      <T v="lead" style={{ marginTop: 8, fontSize: 16, lineHeight: 24 }}>
        {L('Fallas comunes, qué las suele causar y cuáles necesitan un técnico. No es un manual de reparación.', 'Common faults, what usually causes them, and which ones need a repairer. Not a repair manual.')}
      </T>

      {back && (
        <View style={{ backgroundColor: c.sageSoft, borderRadius: Radius.md, paddingVertical: 12, paddingHorizontal: 16, marginTop: 16, gap: 10 }}>
          <T>
            {L('Estás revisando opciones para tu ', 'You are checking options for your ') + L(TYPES[back.type][0], TYPES[back.type][1]).toLowerCase() + ' (' + back.id + ').'}
          </T>
          <Btn
            sm
            onPress={() => {
              S.focusId = S.backTo;
              S.backTo = null;
              commit();
              go('/drawer');
            }}>
            {L('Volver a mi aparato y elegir', 'Back to my device to decide')}
          </Btn>
        </View>
      )}

      <View style={{ gap: 10, marginVertical: 18 }}>
        <SearchBar
          value={S.fixQuery}
          onChange={(t) => {
            S.fixQuery = t;
            commit();
          }}
          placeholder={L('Busca: pantalla, batería, notebook, teclado…', 'Search: screen, battery, laptop, keyboard…')}
        />
        <Chips
          value={S.fixCat}
          onChange={(k) => {
            S.fixCat = k;
            commit();
          }}
          options={(Object.keys(CATS) as Category[]).map((k) => [k, L(CATS[k][0], CATS[k][1])] as [Category, string])}
        />
      </View>

      <View style={{ gap: 12 }}>
        {list.length ? (
          list.map((g) => {
            const row = (dt: string, dd: string, mutedDd?: boolean) => (
              <View key={dt} style={{ flexDirection: 'row', gap: 12 }}>
                <Text style={{ width: 112, fontFamily: Fonts.body600, fontSize: 13.8, lineHeight: 20, color: c.muted }}>{dt}</Text>
                <Text style={{ flex: 1, fontFamily: Fonts.body, fontSize: 13.8, lineHeight: 20, color: mutedDd ? c.muted : c.ink }}>{dd}</Text>
              </View>
            );
            return (
              <GuideCard
                key={g.t[1]}
                title={L(g.t[0], g.t[1])}
                summary={L(g.sym[0], g.sym[1])}
                pills={
                  <Row gap={6}>
                    <Pill kind={DIFF[g.diff][2]}>{L(DIFF[g.diff][0], DIFF[g.diff][1])}</Pill>
                    {g.cat.map((x) => (
                      <Pill key={x} kind="grey">{L(CATS[x][0], CATS[x][1])}</Pill>
                    ))}
                  </Row>
                }>
                <View style={{ gap: 6 }}>
                  {row(L('Síntomas', 'Symptoms'), L(g.sym[0], g.sym[1]))}
                  {row(L('Causa posible', 'Possible cause'), L(g.cause[0], g.cause[1]))}
                  {row(L('Arreglo posible', 'Potential fix'), L(g.fix[0], g.fix[1]))}
                  {row(L('Costo', 'Cost'), L('Por verificar localmente', 'To be verified locally'), true)}
                  {row(L('Seguridad', 'Safety'), L(g.safe[0], g.safe[1]))}
                </View>
              </GuideCard>
            );
          })
        ) : (
          <View style={{ borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.line, borderRadius: Radius.r, padding: 28, alignItems: 'center' }}>
            <T muted style={{ textAlign: 'center' }}>{L('No hay guías para esa búsqueda. Prueba con otra palabra o elige "Todo".', 'No guides match that search. Try another word or choose "All".')}</T>
          </View>
        )}
      </View>

      <Band style={{ marginTop: 32, gap: 32 }}>
        <View>
          <T v="eyebrow">{L('Reparar o reemplazar', 'Repair or replace')}</T>
          <T v="h2" style={{ marginTop: 10 }}>{L('Cinco preguntas antes de decidir', 'Five questions before you decide')}</T>
          <RepairOrReplace />
        </View>
        <View>
          <T v="eyebrow">{L('Dónde pedir ayuda', 'Where to get help')}</T>
          <T v="h2" style={{ marginTop: 10 }}>{L('Buscar quién repare', 'Find a repairer')}</T>
          <T muted style={{ marginTop: 10 }}>
            {L('Técnicos de electrónica cerca de ti, según OpenStreetMap.', 'Electronics repairers near you, from OpenStreetMap.')}
          </T>
          <NearbyRepairers />
          <T bold style={{ marginTop: 24 }}>{L('Otros recursos', 'Other resources')}</T>
          <T v="small" muted style={{ marginTop: 4 }}>
            {L('Solo mostramos recursos de fuentes publicadas. El equipo debe verificar direcciones y servicios antes de un piloto real.', 'We only list resources from published sources. The team must verify addresses and services before a real pilot.')}
          </T>
          <View style={{ marginTop: 8 }}>
            {[
              ['Fundación Chilenter', L('Reacondiciona computadores y los entrega a escuelas y organizaciones (Quinta Normal).', 'Refurbishes computers for schools and social groups (Quinta Normal).'), 'https://www.latercera.com/practico/noticia/como-reciclar-y-desechar-pilas-baterias-y-residuos-electronicos/BBD3YOTCNVBHDBK6MRP6EUI2OM/', 'La Tercera'],
              [L('Reparatón Universidad de Chile', 'Universidad de Chile repair event'), L('Reparación gratuita en eventos ocasionales.', 'Free repair at occasional events.'), 'https://www.paiscircular.cl/economia-circular/reciclaton-y-reparaton-de-aparatos-electricos-y-electronicos-en-la-universidad-de-chile/', 'País Circular'],
              ['Santiago Recicla', L('Mapa oficial de puntos de reciclaje de la Región Metropolitana.', 'Official recycling-point map for the Metropolitan Region.'), 'https://santiagorecicla.mma.gob.cl/mapa/', 'MMA'],
            ].map(([n, d, u, s], i, all) => (
              <View
                key={n}
                style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 8, borderBottomWidth: i < all.length - 1 ? 1 : 0, borderBottomColor: c.line }}>
                <Dot color={c.give} />
                <View style={{ flex: 1 }}>
                  <T bold style={{ fontSize: 14.4 }}>{n}</T>
                  <T v="small" muted>{d}</T>
                </View>
                <T v="small">
                  <Link onPress={() => open(u)}>{s}</Link>
                </T>
              </View>
            ))}
          </View>
          <T v="small" muted style={{ marginTop: 12 }}>{L('Costos en CLP: aún no verificados localmente, por eso no los mostramos.', "CLP costs: not yet verified locally, so we don't show them.")}</T>
        </View>
      </Band>
    </Page>
  );
}

// A guide: title, difficulty and symptoms; tap to see causes, fixes and safety.
function GuideCard({ title, summary, pills, children }: { title: string; summary: string; pills: React.ReactNode; children: React.ReactNode }) {
  const c = useTheme();
  const { L } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ padding: 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? L('Ocultar detalles', 'Hide details') : L('Ver detalles', 'Show details')}
        onPress={() => setOpen(!open)}
        style={{ padding: 16, gap: 8 }}>
        {pills}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <T v="h3" style={{ flex: 1 }}>{title}</T>
          <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
            <Icon name="chevron" color={c.muted} size={20} />
          </View>
        </View>
        {!open && (
          <T v="small" muted numberOfLines={2}>
            {summary}
          </T>
        )}
      </Pressable>
      {open && <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>{children}</View>}
    </Card>
  );
}

function RepairOrReplace() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const Q: [string, string][] = [
    ['useful', L('¿El aparato todavía te sirve a ti o a alguien?', 'Is the device still useful to you or someone else?')],
    ['repairable', L('¿La falla parece reparable (ver guías)?', 'Does the fault look repairable (see the guides)?')],
    ['cost', L('¿Un presupuesto de reparación sería razonable frente a comprar otro?', 'Would a repair quote be reasonable compared with buying new?')],
    ['near', L('¿Hay un técnico cerca de ti?', 'Is there a repairer near you?')],
    ['donate', L('¿Otra persona podría usarlo si lo donas?', 'Could someone else use it if donated?')],
  ];
  const ans = (k: string) => S.rvr[k] || 'unk';
  const y = (k: string) => ans(k) === 'yes';
  const n = (k: string) => ans(k) === 'no';
  let cls: Route;
  let out: string;
  if (y('useful') && y('repairable') && !n('cost')) {
    cls = 'repair';
    out = L('Vale la pena pedir un diagnóstico y un presupuesto antes de decidir.', 'Worth getting a diagnosis and a quote before deciding.');
  } else if (y('donate') && !y('repairable')) {
    cls = 'give_away';
    out = L('Considera regalarlo o donarlo tal como está, después de borrar tus datos.', 'Consider giving it away as it is, after wiping your data.');
  } else if (n('useful') && n('donate')) {
    cls = 'recycle';
    out = L('Probablemente el mejor camino es un punto de reciclaje formal.', 'A formal recycling point is probably the best route.');
  } else {
    cls = 'needs_info';
    out = L('Aún falta información. Responde más preguntas o consulta a un técnico.', 'Not enough information yet. Answer more questions or ask a repairer.');
  }
  return (
    <View style={{ gap: 10, marginTop: 16 }}>
      {Q.map(([k, t]) => (
        <View key={k} style={{ gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <T style={{ fontSize: 14.7, lineHeight: 22 }}>{t}</T>
          <Seg
            options={[
              ['yes', L('Sí', 'Yes')],
              ['no', 'No'],
              ['unk', L('No sé', 'Not sure')],
            ]}
            value={ans(k)}
            onChange={(v) => {
              S.rvr[k] = v;
              commit();
            }}
          />
        </View>
      ))}
      <View style={{ backgroundColor: pillColors(c, cls).bg, borderRadius: 11, paddingVertical: 12, paddingHorizontal: 14, gap: 6 }}>
        <T bold style={{ fontSize: 14.4 }}>{L('Orientación', 'Guidance')}</T>
        <T style={{ fontSize: 14.4, lineHeight: 22 }}>{out}</T>
        <T v="small" muted>{L('Esto no confirma que el aparato se pueda reparar.', 'This does not confirm the device can be repaired.')}</T>
      </View>
    </View>
  );
}
