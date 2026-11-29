// Settings, opened from the gear in every tab's header: your account (sign in with
// Google, Apple or Microsoft through Supabase), your marketplace profile, language,
// privacy and About.
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert as Dialog, Linking, View } from 'react-native';

import { Icon, type IconName } from '@/components/art';
import { go, LangSwitch, Page } from '@/components/page';
import { Accordion, Alert, Btn, Card, Field, Input, Link, Row, Select, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { revive, type Provider } from '@/lib/backend';
import { COMUNAS } from '@/lib/data';
import { useLang, type Translate } from '@/lib/i18n';
import { myProfile, updateProfile, type Profile } from '@/lib/market';
import { commit, useStore } from '@/lib/store';

function authErr(e: unknown, L: Translate) {
  const c = ((e as { code?: string }) || {}).code || '';
  if (c === 'cancelled') return '';
  if (c === 'oauth') return L('No se pudo iniciar sesión. Intenta de nuevo.', "Couldn't sign in. Try again.") + ' (' + (e as Error).message + ')';
  return L('Algo falló. Intenta de nuevo.', 'Something went wrong. Try again.') + (c ? ' (' + c + ')' : '');
}

export default function SettingsScreen() {
  const { L } = useLang();
  return (
    <>
      <Stack.Screen options={{ title: L('Ajustes', 'Settings') }} />
      <Account />
    </>
  );
}

function Account() {
  const { L } = useLang();
  const S = useStore();
  const u = S.user;

  if (!revive.configured) {
    return (
      <Page>
        <View style={{ maxWidth: 560 }}>
          <T v="h2" style={{ fontSize: 24, lineHeight: 26 }}>{L('Cuentas aún no configuradas', "Accounts aren't set up yet")}</T>
          <T v="lead" style={{ marginTop: 10, fontSize: 16, lineHeight: 24 }}>
            {L(
              'Esta app todavía no está conectada a Supabase. Sigue SETUP.md para activarlo. Mientras tanto puedes usar Revive como invitado; el mercado necesita una cuenta.',
              "This app isn't connected to Supabase yet. Follow SETUP.md to turn it on. Meanwhile you can use Revive as a guest; the marketplace needs an account.",
            )}
          </T>
        </View>
        <Settings />
      </Page>
    );
  }

  const msg = S.acctMsg ? (
    <Alert kind={S.acctMsg[0]} style={{ marginTop: 14 }}>
      {S.acctMsg[1]}
    </Alert>
  ) : null;

  return (
    <Page>
      {u ? <SignedIn uid={u.uid} name={u.name} email={u.email || ''} msg={msg} /> : <SignIn msg={msg} />}
      <Settings />
    </Page>
  );
}

function SignedIn({ uid, name, email, msg }: { uid: string; name: string; email: string; msg: React.ReactNode }) {
  const { L } = useLang();
  const S = useStore();

  const del = () =>
    Dialog.alert(
      L('¿Borrar tu cuenta?', 'Delete your account?'),
      L(
        'Se borran tu cuenta, tu cajón, tus publicaciones y tus mensajes. No se puede deshacer.',
        "This deletes your account, drawer, listings and messages. It can't be undone.",
      ),
      [
        { text: L('Cancelar', 'Cancel'), style: 'cancel' },
        {
          text: L('Borrar', 'Delete'),
          style: 'destructive',
          onPress: async () => {
            S.authBusy = true;
            S.acctMsg = null;
            commit();
            try {
              await revive.deleteAccount();
              S.acctMsg = ['ok', L('Tu cuenta y tus datos se borraron.', 'Your account and data were deleted.')];
            } catch (err) {
              S.acctMsg = ['danger', authErr(err, L)];
            }
            S.authBusy = false;
            commit();
          },
        },
      ],
    );

  return (
    <View style={{ maxWidth: 560 }}>
      <T v="h2" style={{ fontSize: 24, lineHeight: 26 }}>{L('Hola', 'Hi') + (name ? ', ' + name.split(' ')[0] : '')}</T>
      <T v="lead" style={{ marginTop: 8 }}>
        {L('Sesión iniciada como ', 'Signed in as ')}
        <T v="lead" bold style={{ color: undefined }}>{email || name}</T>
      </T>
      {msg}
      {S.syncError && (
        <Alert kind="danger" style={{ marginTop: 14 }}>
          {L(
            'No pudimos guardar tus últimos cambios en tu cuenta. Revisa tu conexión; se reintentará con el próximo cambio.',
            "We couldn't save your latest changes to your account. Check your connection; it will retry with your next change.",
          )}
        </Alert>
      )}
      <Card style={{ marginTop: 20, gap: 10 }}>
        <T v="h3">{L('Tu cajón está guardado en tu cuenta', 'Your drawer is saved to your account')}</T>
        <T v="small" muted>
          {L('Tus aparatos se guardan solos. Inicia sesión en otro teléfono y los verás ahí.', 'Your devices save automatically. Sign in on another phone and you\'ll see them there.')}
        </T>
        <Row>
          <Btn sm onPress={() => go('/drawer')}>{L('Ir a mi cajón', 'Go to my drawer')}</Btn>
          <Btn
            sm
            kind="ghost"
            onPress={async () => {
              await revive.logOut();
              S.acctMsg = null;
              commit();
            }}>
            {L('Cerrar sesión', 'Sign out')}
          </Btn>
        </Row>
      </Card>
      <MarketProfile uid={uid} />
      <Card style={{ marginTop: 16, gap: 10 }}>
        <T v="h3">{L('Borrar mi cuenta', 'Delete my account')}</T>
        <T v="small" muted>{L('Borra tu cuenta y todos tus datos de Revive, incluidas tus publicaciones.', 'Delete your account and all your Revive data, including your listings.')}</T>
        <Row>
          <Btn sm kind="ghost" disabled={S.authBusy} onPress={del}>
            {L('Borrar mi cuenta', 'Delete my account')}
          </Btn>
        </Row>
      </Card>
    </View>
  );
}

// How others see you on the marketplace.
function MarketProfile({ uid }: { uid: string }) {
  const c = useTheme();
  const { L } = useLang();
  const [p, setP] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState<'' | 'ok' | 'err'>('');

  useEffect(() => {
    myProfile(uid)
      .then((x) => {
        setP(x);
        setName(x.display_name);
      })
      .catch(() => setSaved('err'));
  }, [uid]);

  const save = async (patch: Partial<Pick<Profile, 'display_name' | 'comuna'>>) => {
    if (!p) return;
    setP({ ...p, ...patch });
    try {
      await updateProfile(uid, patch);
      setSaved('ok');
    } catch {
      setSaved('err');
    }
  };

  return (
    <Card style={{ marginTop: 16, gap: 12 }}>
      <T v="h3">{L('Tu perfil en el mercado', 'Your marketplace profile')}</T>
      {!p ? (
        <T v="small" muted>{saved === 'err' ? L('No pudimos cargar tu perfil.', "We couldn't load your profile.") : L('Cargando…', 'Loading…')}</T>
      ) : (
        <>
          <Field label={L('Nombre que ven los demás', 'Name others see')}>
            <Input value={name} onChangeText={setName} maxLength={80} onEndEditing={() => name.trim() && name !== p.display_name && save({ display_name: name.trim() })} />
          </Field>
          <Field label={L('Comuna', 'Comuna')}>
            <Select
              value={p.comuna || ''}
              label={L('Comuna', 'Comuna')}
              options={[['', L('Elegir', 'Choose')] as [string, string]].concat(COMUNAS.map((c) => [c, c] as [string, string]))}
              onChange={(v) => v && save({ comuna: v })}
            />
          </Field>
          {saved === 'err' && <T v="small" color={c.danger}>{L('No se guardó. Intenta de nuevo.', "Not saved. Try again.")}</T>}
          <Row>
            <Btn sm kind="ghost" onPress={() => router.push('/market/mine' as never)}>{L('Mis publicaciones', 'My listings')}</Btn>
            <Btn sm kind="ghost" onPress={() => router.push('/market/inbox' as never)}>{L('Mensajes', 'Messages')}</Btn>
          </Row>
        </>
      )}
    </Card>
  );
}

const PROVIDERS: [Provider, string][] = [
  ['google', 'Google'],
  ['apple', 'Apple'],
  ['azure', 'Microsoft'],
];

function SignIn({ msg }: { msg: React.ReactNode }) {
  const { L } = useLang();
  const S = useStore();
  const go_ = async (p: Provider) => {
    S.authBusy = true;
    S.acctMsg = null;
    commit();
    try {
      await revive.signIn(p);
    } catch (err) {
      const m = authErr(err, L);
      S.acctMsg = m ? ['danger', m] : null;
    }
    S.authBusy = false;
    commit();
  };
  return (
    <View style={{ maxWidth: 560 }}>
      <T v="h2" style={{ fontSize: 24, lineHeight: 26 }}>{L('Inicia sesión', 'Sign in')}</T>
      <T v="lead" style={{ marginTop: 8 }}>
        {L(
          'Guarda tu cajón en cualquier teléfono, y compra, vende o regala aparatos en el mercado.',
          'Keep your drawer on any phone, and buy, sell or give away devices on the marketplace.',
        )}
      </T>
      <Card style={{ marginTop: 18, gap: 10 }}>
        {PROVIDERS.map(([p, name]) => (
          <Btn key={p} kind="ghost" disabled={S.authBusy} style={{ alignSelf: 'stretch', paddingVertical: 13 }} onPress={() => go_(p)}>
            {L('Continuar con ', 'Continue with ') + name}
          </Btn>
        ))}
        <T v="small" muted style={{ fontSize: 12.8, lineHeight: 19 }}>
          {L(
            'Revive recibe tu nombre y correo de esa cuenta, y guarda tu cajón, publicaciones y mensajes en Supabase. No pedimos tu dirección ni teléfono.',
            "Revive gets your name and email from that account, and stores your drawer, listings and messages in Supabase. We don't ask for your address or phone number.",
          )}
        </T>
      </Card>
      {msg}
    </View>
  );
}

// App settings and the information that sits in the website's footer.
function Settings() {
  const c = useTheme();
  const { L } = useLang();
  const row = (icon: IconName, title: string, right: React.ReactNode) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
      <Icon name={icon} color={c.muted} size={22} />
      <T style={{ flex: 1, fontSize: 15.2 }}>{title}</T>
      {right}
    </View>
  );
  const li = (t: string) => (
    <View key={t} style={{ flexDirection: 'row', gap: 8 }}>
      <T v="small">•</T>
      <T v="small" style={{ flex: 1 }}>{t}</T>
    </View>
  );
  return (
    <View style={{ marginTop: 32, gap: 12 }}>
      <T v="eyebrow">{L('General', 'General')}</T>
      <Card style={{ paddingVertical: 6 }}>{row('globe', L('Idioma', 'Language'), <LangSwitch onDark={false} />)}</Card>
      <Accordion title={L('Privacidad', 'Privacy')}>
        {li(L('Solo pedimos la comuna.', 'We only ask for your comuna.'))}
        {li(L('Fotos y videos: solo se envían a la IA para la revisión y no se guardan.', 'Photos and videos: only sent to the AI for the check, never saved.'))}
        {li(L('Tu cuenta guarda tu nombre y correo (de Google, Apple o Microsoft), tu cajón, tus publicaciones y mensajes. Puedes borrarla cuando quieras.', 'Your account stores your name and email (from Google, Apple or Microsoft), your drawer, listings and messages. You can delete it at any time.'))}
        {li(L('En el mercado, otros ven tu nombre, tu comuna y tus publicaciones, nunca tu correo.', 'On the marketplace, others see your name, comuna and listings, never your email.'))}
      </Accordion>
      <Accordion title={L('Acerca de Revive', 'About Revive')}>
        <T v="small">{L('Una herramienta para que los hogares de Santiago decidan qué hacer con cada aparato en desuso.', 'A tool for Santiago households to decide what to do with every unused device.')}</T>
        {li(L('Contacto: [EQUIPO — agregar]', 'Contact: [TEAM — add]'))}
        {li(L('Proyecto para un evento sobre los ODS', 'Project for an SDG event'))}
        <T v="small" bold>{L('Fuentes e investigación', 'Sources and research')}</T>
        {SOURCES.map(([u, t]) => (
          <View key={u} style={{ flexDirection: 'row', gap: 8 }}>
            <T v="small">•</T>
            <T v="small" style={{ flex: 1 }}>
              <Link onPress={() => Linking.openURL(u).catch(() => {})}>{t}</Link>
            </T>
          </View>
        ))}
        <T v="small" muted>
          {L(
            'Prototipo. Todos los destinos de muestra son ficticios. Un asistente de IA (Claude) ayudó a redactar textos y buscar fuentes; el equipo revisa cada fuente.',
            'Prototype. All sample destinations are fictional. An AI assistant (Claude) helped draft text and find sources; the team checks every source.',
          )}
        </T>
      </Accordion>
    </View>
  );
}

// Moved here from the removed About screen.
const SOURCES: [string, string][] = [
  ['https://santiagorecicla.mma.gob.cl/se-publica-nuevo-decreto-de-la-ley-rep-que-se-hace-cargo-de-la-gestion-de-residuos-electronicos-en-chile/', 'MMA Santiago Recicla — nuevo decreto REP para residuos electrónicos (25-05-2026)'],
  ['https://portalinnova.cl/chile-y-las-nuevas-reglas-para-la-basura-electronica-celulares-y-computadores-entran-en-una-nueva-etapa-de-la-ley-rep/', 'Portal Innova — Decreto 22, estimación 2025'],
  ['https://www.diariosustentable.com/2024/04/94-de-la-poblacion-reconoce-estar-poco-o-nada-informada-sobre-la-ley-rep-segun-sondeo-ipp-unab/', 'Diario Sustentable — encuesta IPP UNAB (n=2.047, 2023)'],
  ['https://www.paiscircular.cl/economia-circular/el-29-de-los-chilenos-declara-reciclar-con-frecuencia-mientras-persiste-desconfianza-en-el-sistema-a-nivel-colectivo/', 'País Circular — Barómetro del reciclaje 2026'],
  ['https://eldesconcierto.cl/hoja-ruta/avanza-el-reciclaje-electronico-nuevas-empresas-se-suman-traee-y-hay-700-puntos-recepcion-aparatos-n5460934', 'El Desconcierto — red TRAEE, 700+ puntos (30-07-2026)'],
  ['https://santiagorecicla.mma.gob.cl/mapa/', 'Santiago Recicla — mapa de puntos de reciclaje'],
  ['https://sdgs.un.org/goals/goal12', 'UN — SDG 12'],
];
