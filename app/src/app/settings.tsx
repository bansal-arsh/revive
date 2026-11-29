// Settings, opened from the gear in every tab's header: your account (a username
// and password, through Supabase), your marketplace profile, language, privacy and About.
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert as Dialog, Linking, View } from 'react-native';

import { Icon, type IconName } from '@/components/art';
import { go, LangSwitch, Page } from '@/components/page';
import { Accordion, Alert, Btn, Card, Field, Input, Link, Row, Seg, Select, T, Toggle } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { cleanUsername, revive, USERNAME } from '@/lib/backend';
import { COMUNAS } from '@/lib/data';
import { setShareIssues } from '@/lib/reports';
import { useLang, type Translate } from '@/lib/i18n';
import { myProfile, updateProfile, type Profile } from '@/lib/market';
import { commit, useStore } from '@/lib/store';

function authErr(e: unknown, L: Translate) {
  const c = ((e as { code?: string }) || {}).code || '';
  if (c === 'username_taken') return L('Ese nombre de usuario ya existe. Elige otro o inicia sesión.', 'That username is taken. Choose another or sign in.');
  if (c === 'bad_login') return L('Usuario o contraseña incorrectos.', 'Wrong username or password.');
  if (c === 'weak_password') return L('La contraseña es muy débil. Usa al menos 8 caracteres.', 'The password is too weak. Use at least 8 characters.');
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
      {u ? <SignedIn uid={u.uid} name={u.name} msg={msg} /> : <SignIn msg={msg} />}
      <Settings />
    </Page>
  );
}

function SignedIn({ uid, name, msg }: { uid: string; name: string; msg: React.ReactNode }) {
  const { L } = useLang();
  const S = useStore();

  const del = () =>
    Dialog.alert(
      L('¿Borrar tu cuenta?', 'Delete your account?'),
      L(
        'Se borran tu cuenta, tu cajón, tus publicaciones del mercado, tus mensajes y tus publicaciones, comentarios y fotos de la comunidad. No se puede deshacer.',
        "This deletes your account, drawer, marketplace listings, messages, and your community posts, comments and photos. It can't be undone.",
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
        <T v="lead" bold style={{ color: undefined }}>{'@' + name}</T>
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
          <T v="small" muted>{L('Usuario: ', 'Username: ') + (p.username ? '@' + p.username : '—')}</T>
          <Field label={L('Nombre que ven los demás', 'Name others see')} hint={L('opcional', 'optional')}>
            <Input value={name} onChangeText={setName} maxLength={80} onEndEditing={() => name.trim() !== p.display_name && save({ display_name: name.trim() || p.username || '' })} />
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

function SignIn({ msg }: { msg: React.ReactNode }) {
  const { L } = useLang();
  const S = useStore();
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [username, setUsername] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const signup = mode === 'signup';
  const fail = (m: string) => {
    S.acctMsg = ['danger', m];
    commit();
  };

  const submit = async () => {
    const u = cleanUsername(username);
    if (!u || !pw) return fail(L('Escribe tu nombre de usuario y tu contraseña.', 'Enter your username and password.'));
    if (!USERNAME.test(u)) return fail(L('El nombre de usuario debe tener de 3 a 20 letras, números o _.', 'The username must be 3 to 20 letters, numbers or _.'));
    if (signup && pw.length < 8) return fail(L('La contraseña debe tener al menos 8 caracteres.', 'The password must be at least 8 characters.'));
    if (signup && pw !== pw2) return fail(L('Las contraseñas no coinciden.', "The passwords don't match."));
    S.authBusy = true;
    S.acctMsg = null;
    commit();
    try {
      if (signup) await revive.signUp(u, pw);
      else await revive.logIn(u, pw);
    } catch (err) {
      S.acctMsg = ['danger', authErr(err, L)];
    }
    S.authBusy = false;
    commit();
  };

  return (
    <View style={{ maxWidth: 560 }}>
      <T v="h2" style={{ fontSize: 24, lineHeight: 26 }}>{signup ? L('Crea tu cuenta', 'Create your account') : L('Inicia sesión', 'Sign in')}</T>
      <T v="lead" style={{ marginTop: 8 }}>
        {L(
          'Guarda tu cajón y tus planes en cualquier teléfono, y compra, vende o regala aparatos en el mercado.',
          'Keep your drawer and plans on any phone, and buy, sell or give away devices on the marketplace.',
        )}
      </T>
      <View style={{ marginTop: 18 }}>
        <Seg
          options={[
            ['signup', L('Crear cuenta', 'Create account')],
            ['login', L('Iniciar sesión', 'Sign in')],
          ]}
          value={mode}
          onChange={(v) => {
            setMode(v);
            S.acctMsg = null;
            commit();
          }}
        />
      </View>
      <Card style={{ marginTop: 14, gap: 12 }}>
        <Field label={L('Nombre de usuario', 'Username')} hint={signup ? L('3 a 20 letras, números o _', '3 to 20 letters, numbers or _') : undefined}>
          <Input value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} autoComplete="username" maxLength={20} />
        </Field>
        <Field label={L('Contraseña', 'Password')} hint={signup ? L('mínimo 8 caracteres', 'at least 8 characters') : undefined}>
          <Input value={pw} onChangeText={setPw} secureTextEntry autoComplete={signup ? 'new-password' : 'current-password'} onSubmitEditing={signup ? undefined : submit} />
        </Field>
        {signup && (
          <Field label={L('Repite la contraseña', 'Repeat the password')}>
            <Input value={pw2} onChangeText={setPw2} secureTextEntry autoComplete="new-password" onSubmitEditing={submit} />
          </Field>
        )}
        <Btn disabled={S.authBusy} onPress={submit} style={{ alignSelf: 'stretch', paddingVertical: 13 }}>
          {S.authBusy ? L('Un momento…', 'One moment…') : signup ? L('Crear cuenta', 'Create account') : L('Iniciar sesión', 'Sign in')}
        </Btn>
        <T v="small" muted style={{ fontSize: 12.8, lineHeight: 19 }}>
          {L(
            'No pedimos correo ni teléfono. Guarda bien tu contraseña: sin correo no se puede recuperar.',
            "We don't ask for an email or phone number. Keep your password safe: without an email it can't be recovered.",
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
  const S = useStore();
  const row = (icon: IconName, title: string, right: React.ReactNode) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
      <Icon name={icon} color={c.muted} size={22} />
      <T style={{ flex: 1, fontSize: 15.2 }}>{title}</T>
      {right}
    </View>
  );
  // A small heading inside the Privacy accordion.
  const h = (t: string, en?: string) => (
    <T key={t} v="small" bold style={{ marginTop: 6 }}>
      {en ? L(t, en) : t}
    </T>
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
        {h(L('Lo que Revive guarda', 'What Revive collects'))}
        {li(L('Tu comuna y los aparatos que agregas a Mi cajón: tipo, marca, modelo, edad, estado y tus notas.', 'Your comuna and the devices you add to My Drawer: type, brand, model, age, condition and your notes.'))}
        {li(L('La cuenta es opcional: solo un nombre de usuario y una contraseña. No pedimos correo ni teléfono, así que una contraseña perdida no se puede recuperar.', "An account is optional: just a username and a password. We don't ask for an email or phone number, so a lost password can't be recovered."))}

        {h('Revo IA', 'Revo AI')}
        {li(L('Las fotos, las imágenes de video y lo que le escribes a Revo IA van al servidor de Revive, que las pasa a un modelo de IA (Google Gemini, o SPUR como respaldo) para la revisión. Revive no las guarda; el proveedor de IA las trata según sus propios términos.', "Photos, video stills and what you type to Revo AI go to Revive's server, which passes them to an AI model (Google Gemini, or SPUR as a backup) for the check. Revive doesn't keep them; the AI provider handles them under its own terms."))}
        {li(L('Los videos nunca se suben: la app toma algunas imágenes fijas, sin audio. Al guardar un aparato, se guarda con él el resumen de Revo IA.', "Videos are never uploaded: the app takes a few still frames, without audio. When you save a device, Revo AI's summary is saved with it."))}

        {h(L('Tu cuenta y este teléfono', 'Your account and this phone'))}
        {li(L('Con sesión iniciada, tu cajón, publicaciones, mensajes y proyectos se guardan en Supabase, para verlos en cualquier teléfono. Sin sesión, tu cajón queda solo en este teléfono.', 'Signed in, your drawer, listings, messages and projects are stored with Supabase, so you see them on any phone. Signed out, your drawer stays only on this phone.'))}
        {li(L('Este teléfono también guarda tu idioma, tu respuesta sobre los reportes de fallas y, por un día, los técnicos encontrados.', 'This phone also keeps your language, your answer about fault reports and, for a day, the repairers it found.'))}

        {h(L('Lo que otros ven', 'What other people see'))}
        {li(L('En el Mercado y la Comunidad son públicos tu nombre, tu nombre de usuario y tu comuna, tus publicaciones y sus fotos, y tus proyectos, comentarios y me gusta.', 'On the Marketplace and in the Community, your name, username and comuna, your listings and their photos, and your projects, comments and likes are public.'))}
        {li(L('Tus mensajes solo los ven tú y la otra persona de la conversación.', 'Your messages are only visible to you and the other person in the conversation.'))}

        {h(L('Ubicación', 'Location'))}
        {li(
          L(
            'Buscar quién repare: tu ubicación solo se usa si tocas "Usar mi ubicación", y solo sale del teléfono redondeada a unos 10 km, hacia Overpass de OpenStreetMap. Lo que escribes se envía a Photon, un buscador de OpenStreetMap. No guardamos ninguna de las dos.',
            'Find a repairer: your location is only used when you tap "Use my location", and only leaves the phone rounded to about 10 km, to OpenStreetMap\'s Overpass. What you type is sent to Photon, an OpenStreetMap search. We save neither.',
          ),
        )}

        {h(L('Notificaciones', 'Notifications'))}
        {li(L('Los avisos de mensajes nuevos se crean en este teléfono y pueden mostrar el texto en tu pantalla bloqueada. Puedes apagarlos en los ajustes del teléfono.', 'New-message notifications are created on this phone and may show the text on your lock screen. You can turn them off in your phone\'s settings.'))}

        {h(L('Reportes anónimos de fallas', 'Anonymous fault reports'))}
        {li(
          L(
            'Activados por defecto; puedes apagarlos aquí cuando quieras. Incluyen el tipo de aparato, marca, modelo, edad y estado, y un resumen de Revo IA de los síntomas y causas probables. Revive puede compartirlos o venderlos a fabricantes. Nunca incluyen tu cuenta, tu comuna, tus fotos ni lo que escribiste.',
            "On by default; you can turn them off here at any time. They contain the device type, brand, model, age and condition, and Revo AI's summary of the symptoms and likely causes. Revive may share or sell them to manufacturers. They never include your account, comuna, photos or what you typed.",
          ),
        )}
        <Toggle
          label={L('Compartir reportes anónimos de fallas', 'Share anonymous fault reports')}
          value={S.shareIssues === 'yes'}
          onChange={(v) => setShareIssues(v ? 'yes' : 'no')}
        />

        {h(L('Borrar tus datos', 'Deleting your data'))}
        {li(L('Borrar tu cuenta (arriba, en Cuenta) elimina tu perfil, cajón, publicaciones, mensajes y proyectos, comentarios, me gusta y fotos. Los reportes anónimos no se pueden borrar, porque nada los une a ti.', 'Deleting your account (Account, above) erases your profile, drawer, listings, messages, and your projects, comments, likes and photos. Anonymous fault reports can\'t be removed, because nothing links them to you.'))}
        {li(L('Revive es un prototipo. Los datos se guardan en Supabase y el servidor de Revo IA funciona en Render.', 'Revive is a prototype. Data is stored with Supabase and the Revo AI server runs on Render.'))}
      </Accordion>
      <Accordion title={L('Acerca de Revive', 'About Revive')}>
        <T v="small">
          {L(
            'Revive ayuda a los hogares de Santiago, La Florida y San Bernardo a decidir qué hacer con los aparatos que ya no usan: repararlos, regalarlos o reciclarlos, con el reciclaje al final. Alineado con el ODS 12.5.',
            'Revive helps households in Santiago, La Florida and San Bernardo decide what to do with devices they no longer use: repair, give away or recycle, with recycling last. Aligned with SDG 12.5.',
          )}
        </T>
        {li(L('Mi cajón: anota tus aparatos, conversa con Revo IA sobre lo que les pasa, recibe un camino sugerido, borra tus datos con la lista guiada y ve adónde llevarlos.', 'My Drawer: list your devices, talk through faults with Revo AI, get a suggested route, wipe your data with the guided checklist and see where to take them.'))}
        {li(L('Comunidad: proyectos que la gente hizo con tecnología vieja, y los tuyos.', 'Community: projects people made from old tech, and yours.'))}
        {li(L('Mercado: vende, regala o encuentra aparatos y repuestos, conversando sin compartir tu número.', 'Marketplace: sell, give away or find devices and parts, messaging without sharing your number.'))}
        {li(L('Reparaciones comunes: guías de fallas frecuentes, cinco preguntas antes de decidir y técnicos cerca de ti.', 'Common Fixes: guides to frequent faults, five questions before you decide, and repairers near you.'))}
        <T v="small" muted>
          {L(
            'Revo IA da estimaciones, no diagnósticos técnicos: revisa primero la seguridad y solo sugiere revisiones sin abrir el aparato.',
            'Revo AI gives estimates, not technical diagnoses: it checks safety first and only suggests checks that don\'t need the device opened.',
          )}
        </T>
        {li(L('Prototipo para K-Dub Hacks 2026, un evento sobre los ODS', 'Prototype for K-Dub Hacks 2026, an SDG event'))}
        <T v="small" bold>{L('Fuentes e investigación', 'Sources and research')}</T>
        {SOURCES.map(([u, t]) => (
          <View key={u} style={{ flexDirection: 'row', gap: 8 }}>
            <T v="small">•</T>
            <T v="small" style={{ flex: 1 }}>
              <Link onPress={() => Linking.openURL(u).catch(() => {})}>{t}</Link>
            </T>
          </View>
        ))}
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
