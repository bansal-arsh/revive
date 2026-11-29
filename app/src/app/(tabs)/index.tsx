// About: the app's home screen, with the website's About content.
import { useLocalSearchParams } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { AiCamArt, CamIcon, HeroArt, StepIcon } from '@/components/art';
import { Anchor, go, Page } from '@/components/page';
import { Accordion, AiTag, Btn, Card, Carousel, Link, Row, T } from '@/components/ui';
import { Fonts, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/lib/i18n';

const open = (u: string) => Linking.openURL(u).catch(() => {});

export default function About() {
  const c = useTheme();
  const { L } = useLang();
  const { a } = useLocalSearchParams<{ a?: string }>();

  const stat = (n: string, l: string, s: string) => (
    <View key={n} style={[styles.stat, { borderTopColor: c.forest }]}>
      <Text style={[styles.statN, { color: c.ink }]}>{n}</Text>
      <T v="small">{l}</T>
      <T v="small" muted style={{ fontSize: 12.2 }}>{s}</T>
    </View>
  );
  const src = (u: string, t: string) => (
    <View key={u} style={{ flexDirection: 'row', gap: 8 }}>
      <T v="small">•</T>
      <T v="small" style={{ flex: 1 }}>
        <Link onPress={() => open(u)}>{t}</Link>
      </T>
    </View>
  );

  const steps = [
    [L('Anota tus aparatos', 'List your devices'), L('Agrega los celulares, notebooks, cargadores y otros aparatos que tienes guardados. Si quieres, sube fotos o un video y la IA te ayuda a ver qué tiene.', 'Add the unused phones, laptops, chargers and other electronics sitting around your home. Add photos or a video if you like, and the AI helps you see what is wrong.')],
    [L('Recibe una recomendación', 'Get a recommendation'), L('Revive sugiere si reparar, regalar o reciclar cada aparato, y explica por qué.', 'Revive suggests whether each device should be repaired, given away or recycled, and explains why.')],
    [L('Encuentra dónde va', 'Find where it belongs'), L('Ve talleres, reacondicionadores, lugares de donación y puntos de reciclaje que aceptan ese aparato.', 'See repairers, refurbishers, donation places and recycling points that accept that device.')],
    [L('Arma un plan', 'Make a plan'), L('Elige destinos, junta tus aparatos en un solo viaje y fija un recordatorio.', 'Choose destinations, group your devices into one trip and set a reminder.')],
  ];

  return (
    <Page anchor={a}>
      {/* hero */}
      <View style={{ gap: 20, paddingBottom: 28 }}>
        <View>
          <T v="eyebrow">Santiago · La Florida · San Bernardo</T>
          <T v="h1" style={{ marginTop: 12, fontSize: 32, lineHeight: 35 }}>
            {L('Ese celular viejo en el cajón: ¿reparar, regalar o reciclar?', 'That old phone in your drawer: repair, give away or recycle?')}
          </T>
          <T v="lead" style={{ marginTop: 14, fontSize: 16.5, lineHeight: 25 }}>
            {L(
              'Anota los aparatos que ya no usas. Revive sugiere un camino para cada uno, muestra qué lugares de tu comuna lo reciben y guarda un plan con fecha para la entrega.',
              'List the devices you no longer use. Revive suggests a route for each one, shows which places in your comuna take it, and keeps a dated plan for the handover.',
            )}
          </T>
        </View>
        <HeroArt />
        <View style={{ gap: 10 }}>
          <Btn kind="lime" style={styles.wide} onPress={() => go('/drawer')}>{L('Ordenar mi cajón', 'Organise my drawer')}</Btn>
          <Btn style={styles.wide} icon={<CamIcon color={c.forestInk} />} onPress={() => go('/device', { a: 'camera' })}>
            {L('Probar la cámara IA', 'Try the AI camera')}
          </Btn>
        </View>
      </View>

      {/* AI camera */}
      <Card style={{ gap: 12 }}>
        <Row gap={8}>
          <AiTag />
          <T v="eyebrow">{L('Cámara IA', 'AI camera')}</T>
        </Row>
        <T v="h2" style={{ fontSize: 24, lineHeight: 26 }}>{L('¿No sabes qué tiene? Muéstraselo a la cámara.', "Not sure what's wrong with it? Show it to the camera.")}</T>
        <T muted>
          {L(
            'Toma una foto o un video corto y recibe la falla más probable y si parece valer la pena repararlo. Después puedes hacerle más preguntas.',
            'Take a photo or a short video and get the most likely fault and whether it looks worth repairing. Then ask it anything else you want to know.',
          )}
        </T>
        <View style={{ alignItems: 'center' }}>
          <AiCamArt />
        </View>
        <View style={{ gap: 12 }}>
          {[
            [L('Muéstralo', 'Show it'), L('Toma fotos o graba un video corto del aparato y de la falla.', 'Take photos or record a short video of the device and the fault.')],
            [L('Entiende', 'Understand'), L('La IA describe lo que ve y te dice qué probablemente tiene y si parece reparable.', 'The AI describes what it sees and tells you what is probably wrong and whether it looks repairable.')],
            [L('Pregunta', 'Ask'), L('Hazle preguntas de seguimiento con tus palabras antes de decidir.', 'Ask follow-up questions in your own words before you decide.')],
          ].map(([t, d], i) => (
            <View key={t} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={[styles.num, { backgroundColor: c.lime }]}>
                <Text style={{ fontFamily: Fonts.mono500, fontSize: 12, color: c.limeInk }}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <T bold style={{ fontSize: 14.4 }}>{t}</T>
                <T muted style={{ fontSize: 14.4, lineHeight: 21 }}>{d}</T>
              </View>
            </View>
          ))}
        </View>
        <Btn kind="lime" style={styles.wide} icon={<CamIcon color={c.limeInk} />} onPress={() => go('/device', { a: 'camera' })}>
          {L('Probar la cámara IA', 'Try the AI camera')}
        </Btn>
        <T v="small" muted>
          {L(
            'Las imágenes solo se usan para la revisión y no se guardan; de un video solo se usan algunas imágenes fijas, sin audio. Es una estimación de IA, no un diagnóstico técnico, y nunca da instrucciones caseras para baterías o electricidad.',
            'Images are only used for the check and are not saved; from a video only a few still frames are used, no audio. It is an AI estimate, not a technical diagnosis, and never gives DIY steps for batteries or mains electricity.',
          )}
        </T>
      </Card>

      {/* how it works, as a carousel */}
      <Anchor name="how" style={{ marginTop: 32 }}>
        <T v="h2" style={{ fontSize: 24, lineHeight: 26, marginBottom: 14 }}>{L('Cómo funciona', 'How it works')}</T>
        <Carousel>
          {steps.map(([t, d], i) => (
            <Card key={t} style={{ gap: 8, minHeight: 230 }}>
              <Text style={{ fontFamily: Fonts.mono, fontSize: 12.8, color: c.muted }}>{i + 1 + ' / ' + steps.length}</Text>
              <StepIcon i={i} />
              <T v="h3">{t}</T>
              <T muted>{d}</T>
            </Card>
          ))}
        </Carousel>
        <T v="small" muted style={{ marginTop: 14 }}>
          {L(
            'Santiago Recicla ya tiene un mapa de puntos de reciclaje. Revive sirve para el paso anterior: decidir si un aparato debería reciclarse, y adónde llevarlo si no.',
            'Santiago Recicla already maps recycling points. Revive is for the step before that: deciding whether a device should be recycled at all, and where it should go if not.',
          )}{' '}
          <Link onPress={() => open('https://santiagorecicla.mma.gob.cl/mapa/')}>Santiago Recicla</Link>
        </T>
      </Anchor>

      {/* recycling comes last */}
      <View style={{ marginTop: 32, gap: 12 }}>
        <T v="h2" style={{ fontSize: 24, lineHeight: 26 }}>{L('Reciclar va al final', 'Recycling comes last')}</T>
        {(
          [
            [c.repairSoft, L('Reparar', 'Repair'), L('Muchas veces una pantalla, batería o puerto que falla se puede cambiar, y el aparato sigue en uso.', 'A failing screen, battery or port can often be replaced, and the device stays in use.')],
            [c.giveSoft, L('Regalar o donar', 'Give away or donate'), L('Otra persona puede reutilizar un aparato que aún funciona.', 'Someone else can reuse a device that still works.')],
            [c.recycleSoft, L('Reciclar', 'Recycle'), L('Lo que ya no se puede reutilizar va a un punto de recolección o reciclaje formal.', "What can't reasonably be reused goes to a formal collection or recycling point.")],
          ] as const
        ).map(([bg, t, d], i) => (
          <View key={t} style={{ backgroundColor: bg, borderRadius: Radius.r, padding: 16, flexDirection: 'row', gap: 12 }}>
            <Text style={{ fontFamily: Fonts.display900, fontSize: 22, color: c.ink, opacity: 0.5 }}>{i + 1}</Text>
            <View style={{ flex: 1, gap: 4 }}>
              <T v="h3">{t}</T>
              <T style={{ fontSize: 14.7, lineHeight: 22 }}>{d}</T>
            </View>
          </View>
        ))}
        <T v="small" muted>
          {L('El decreto de la ley REP para aparatos electrónicos (2026) también cuenta la preparación para la reutilización.', "Chile's 2026 REP decree for electronics also counts preparation for reuse.")}
        </T>
      </View>

      {/* longer sections, folded away */}
      <View style={{ marginTop: 32, gap: 12 }}>
        <Accordion title={L('Los residuos electrónicos en Chile', 'Electronic waste in Chile')}>
          <View style={styles.grid2}>
            {stat('220.000 t', L('residuos electrónicos generados al año en Chile (aprox.)', 'e-waste generated in Chile each year (approx.)'), 'MMA 2026')}
            {stat('4,1–4,9%', L('se recicla formalmente (según la fuente)', 'formally recycled (depends on source)'), 'MMA 2026 · Decreto 22')}
            {stat('58%', L('de quienes guardan aparatos no ha encontrado dónde llevarlos', "of people keeping devices haven't found where to take them"), 'IPP UNAB 2024')}
            {stat('94%', L('los llevaría si hubiera un punto cerca de su casa', 'would take them to a drop-off point near home'), 'IPP UNAB 2024')}
          </View>
          <T v="small" muted>
            {L(
              'Estimaciones nacionales y resultados de encuestas, no cifras propias de las tres comunas. El 94% es una intención declarada, no una conducta medida.',
              'National estimates and survey results, not figures for the three comunas. The 94% is stated intent, not measured behaviour.',
            )}
          </T>
          <T v="h4" style={{ marginTop: 8 }}>{L('Por qué los aparatos se quedan en el cajón', 'Why devices stay in the drawer')}</T>
          {[
            L('No sabemos si se pueden reparar.', "We don't know whether they can be repaired."),
            L('No sabemos dónde donarlos o reciclarlos.', "We don't know where to donate or recycle them."),
            L('Nos preocupan los datos personales que quedan dentro.', 'We worry about the personal data left on them.'),
            L('Desconfiamos de lo que pasa después de entregarlos.', 'We doubt what happens after we hand them over.'),
          ].map((t) => (
            <View key={t} style={{ backgroundColor: c.sageSoft, borderRadius: Radius.md, padding: 12 }}>
              <T style={{ fontSize: 14.7, lineHeight: 21 }}>{t}</T>
            </View>
          ))}
        </Accordion>

        <Accordion title={L('A quién ayuda', 'Who it helps')}>
          {[
            [L('Hogares', 'Households'), L('Saben qué hacer con cada aparato y adónde llevarlo.', 'Know what to do with each device and where to take it.')],
            [L('Técnicos', 'Repairers'), L('Podrían recibir aparatos reparables.', 'Could receive repairable devices.')],
            [L('Reacondicionadores', 'Refurbishers'), L('Encuentran aparatos aptos para reutilizar.', 'Find devices suitable for reuse.')],
            [L('Municipios y sistemas de gestión', 'Municipalities and collection systems'), L('Podrían aumentar la participación de los hogares.', 'Could raise household participation.')],
          ].map(([t, d]) => (
            <View key={t} style={{ gap: 2 }}>
              <T v="h4">{t}</T>
              <T v="small" muted>{d}</T>
            </View>
          ))}
        </Accordion>

        <Accordion title={L('ODS 12.5', 'SDG 12.5')}>
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'baseline' }}>
            <Text style={{ fontFamily: Fonts.display900, fontSize: 24, color: c.give }}>12.5</Text>
            <T style={{ flex: 1 }}>
              {L('Reducir la generación de residuos mediante prevención, reducción, reciclaje y reutilización.', 'Reduce waste through prevention, reduction, recycling and reuse.')}{' '}
              <Link onPress={() => open('https://sdgs.un.org/goals/goal12')}>{L('ONU', 'UN')}</Link>
            </T>
          </View>
        </Accordion>

        <Anchor name="sources">
          <Accordion key={a === 'sources' ? 'open' : 'closed'} title={L('Fuentes', 'Sources')} defaultOpen={a === 'sources'}>
            {src('https://santiagorecicla.mma.gob.cl/se-publica-nuevo-decreto-de-la-ley-rep-que-se-hace-cargo-de-la-gestion-de-residuos-electronicos-en-chile/', 'MMA Santiago Recicla — nuevo decreto REP para residuos electrónicos (25-05-2026)')}
            {src('https://portalinnova.cl/chile-y-las-nuevas-reglas-para-la-basura-electronica-celulares-y-computadores-entran-en-una-nueva-etapa-de-la-ley-rep/', 'Portal Innova — Decreto 22, estimación 2025')}
            {src('https://www.diariosustentable.com/2024/04/94-de-la-poblacion-reconoce-estar-poco-o-nada-informada-sobre-la-ley-rep-segun-sondeo-ipp-unab/', 'Diario Sustentable — encuesta IPP UNAB (n=2.047, 2023)')}
            {src('https://www.paiscircular.cl/economia-circular/el-29-de-los-chilenos-declara-reciclar-con-frecuencia-mientras-persiste-desconfianza-en-el-sistema-a-nivel-colectivo/', 'País Circular — Barómetro del reciclaje 2026')}
            {src('https://eldesconcierto.cl/hoja-ruta/avanza-el-reciclaje-electronico-nuevas-empresas-se-suman-traee-y-hay-700-puntos-recepcion-aparatos-n5460934', 'El Desconcierto — red TRAEE, 700+ puntos (30-07-2026)')}
            {src('https://santiagorecicla.mma.gob.cl/mapa/', 'Santiago Recicla — mapa de puntos de reciclaje')}
            {src('https://sdgs.un.org/goals/goal12', 'UN — SDG 12')}
          </Accordion>
        </Anchor>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  wide: { alignSelf: 'stretch', paddingVertical: 14 },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  stat: { borderTopWidth: 3, paddingTop: 10, gap: 4, width: '46%' },
  statN: { fontFamily: Fonts.display900, fontSize: 28, lineHeight: 30 },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
});
