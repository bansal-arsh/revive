// Settings, opened from the gear in every tab's header: sign in / my account (the
// website's #account page), language, privacy and About.
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Icon, type IconName } from '@/components/art';
import { go, LangSwitch, Page } from '@/components/page';
import { Accordion, Alert, Btn, Card, Field, Input, Link, Row, Seg, T } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useLang, type Translate } from '@/lib/i18n';
import { revive } from '@/lib/firebase';
import { commit, useStore } from '@/lib/store';

function authErr(e: unknown, L: Translate) {
  const c = ((e as { code?: string }) || {}).code || '';
  const m = (
    {
      'auth/email-already-in-use': ['Ya existe una cuenta con ese correo. Inicia sesión.', 'An account with that email already exists. Sign in instead.'],
      'auth/invalid-email': ['Ese correo no parece válido.', "That email doesn't look valid."],
      'auth/weak-password': ['La contraseña es muy débil. Usa al menos 8 caracteres.', 'The password is too weak. Use at least 8 characters.'],
      'auth/invalid-credential': ['Correo o contraseña incorrectos.', 'Wrong email or password.'],
      'auth/wrong-password': ['Contraseña incorrecta.', 'Wrong password.'],
      'auth/user-not-found': ['No hay una cuenta con ese correo.', 'There is no account with that email.'],
      'auth/too-many-requests': ['Demasiados intentos. Espera unos minutos y vuelve a intentar.', 'Too many attempts. Wait a few minutes and try again.'],
      'auth/network-request-failed': ['Sin conexión. Revisa tu internet y vuelve a intentar.', 'No connection. Check your internet and try again.'],
      'auth/operation-not-allowed': ['El inicio de sesión con correo no está activado en Firebase (ver SETUP.md).', 'Email sign-in is not enabled in Firebase (see SETUP.md).'],
    } as Record<string, [string, string]>
  )[c];
  return m ? L(m[0], m[1]) : L('Algo falló. Intenta de nuevo.', 'Something went wrong. Try again.') + (c ? ' (' + c + ')' : '');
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
              'Esta app todavía no está conectada a un proyecto de Firebase. Sigue SETUP.md para activarlo. Mientras tanto puedes usar Revive como invitado.',
              "This app isn't connected to a Firebase project yet. Follow SETUP.md to turn it on. Meanwhile you can use Revive as a guest.",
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
      {u ? <SignedIn email={u.email || ''} msg={msg} /> : <SignInForm msg={msg} />}
      <Settings />
    </Page>
  );
}

function SignedIn({ email, msg }: { email: string; msg: React.ReactNode }) {
  const { L } = useLang();
  const S = useStore();
  const [pw, setPw] = useState('');
  const del = async () => {
    if (!pw) return;
    S.authBusy = true;
    S.acctMsg = null;
    commit();
    try {
      await revive.deleteAccount(pw);
      S.acctDelete = false;
      S.acctMsg = ['ok', L('Tu cuenta y tus datos se borraron.', 'Your account and data were deleted.')];
    } catch (err) {
      S.authBusy = false;
      S.acctMsg = ['danger', authErr(err, L)];
    }
    commit();
  };
  return (
    <View style={{ maxWidth: 560 }}>
      <T v="h2" style={{ fontSize: 24, lineHeight: 26 }}>{L('Hola', 'Hi')}</T>
      <T v="lead" style={{ marginTop: 8 }}>
        {L('Sesión iniciada como ', 'Signed in as ')}
        <T v="lead" bold style={{ color: undefined }}>{email}</T>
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
          {L('Los aparatos y planes de "Mi hogar" se guardan solos. Inicia sesión en otro teléfono y los verás ahí.', 'Devices and plans in "My household" save automatically. Sign in on another phone and you\'ll see them there.')}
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
      <Card style={{ marginTop: 16, gap: 10 }}>
        <T v="h3">{L('Borrar mi cuenta', 'Delete my account')}</T>
        {S.acctDelete ? (
          <>
            <T v="small">
              {L(
                'Esto borra tu cuenta, tu cajón y todos tus planes guardados. No se puede deshacer. Escribe tu contraseña para confirmar.',
                "This deletes your account, your drawer and all your saved plans. It can't be undone. Enter your password to confirm.",
              )}
            </T>
            <Field label={L('Contraseña', 'Password')}>
              <Input value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" onSubmitEditing={del} />
            </Field>
            <Row>
              <Btn sm kind="danger" disabled={S.authBusy} onPress={del}>{L('Sí, borrar mi cuenta', 'Yes, delete my account')}</Btn>
              <Btn
                sm
                kind="ghost"
                onPress={() => {
                  S.acctDelete = false;
                  commit();
                }}>
                {L('Cancelar', 'Cancel')}
              </Btn>
            </Row>
          </>
        ) : (
          <>
            <T v="small" muted>{L('Borra tu cuenta y todos tus datos de Revive.', 'Delete your account and all your Revive data.')}</T>
            <Row>
              <Btn
                sm
                kind="ghost"
                onPress={() => {
                  S.acctDelete = true;
                  S.acctMsg = null;
                  commit();
                }}>
                {L('Borrar mi cuenta…', 'Delete my account…')}
              </Btn>
            </Row>
          </>
        )}
      </Card>
    </View>
  );
}

function SignInForm({ msg }: { msg: React.ReactNode }) {
  const { L } = useLang();
  const S = useStore();
  const signup = S.acctMode === 'signup';
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const fail = (m: string) => {
    S.acctMsg = ['danger', m];
    commit();
  };

  const submit = async () => {
    const e = email.trim();
    if (!e || !pw) return fail(L('Escribe tu correo y tu contraseña.', 'Enter your email and password.'));
    if (signup && pw.length < 8) return fail(L('La contraseña debe tener al menos 8 caracteres.', 'The password must be at least 8 characters.'));
    if (signup && pw !== pw2) return fail(L('Las contraseñas no coinciden.', "The passwords don't match."));
    S.authBusy = true;
    S.acctMsg = null;
    commit();
    try {
      if (signup) await revive.signUp(e, pw);
      else await revive.logIn(e, pw);
      S.acctMsg = null; // onAuth re-renders the page as signed in
    } catch (err) {
      S.authBusy = false;
      fail(authErr(err, L));
    }
  };

  const reset = async () => {
    if (!email.trim()) return fail(L('Escribe tu correo arriba y vuelve a tocar "Olvidé mi contraseña".', 'Enter your email above, then tap "Forgot my password" again.'));
    try {
      await revive.resetPassword(email.trim());
      S.acctMsg = ['ok', L('Si existe una cuenta con ese correo, te enviamos un enlace para cambiar la contraseña.', 'If an account exists for that email, we sent a link to reset the password.')];
    } catch (err) {
      S.acctMsg = ['danger', authErr(err, L)];
    }
    commit();
  };

  return (
    <View style={{ maxWidth: 560 }}>
      <T v="h2" style={{ fontSize: 24, lineHeight: 26 }}>{signup ? L('Crea tu cuenta', 'Create your account') : L('Inicia sesión', 'Sign in')}</T>
      <T v="lead" style={{ marginTop: 8 }}>{L('Guarda tu cajón y tus planes, y ábrelos en cualquier teléfono.', 'Save your drawer and plans, and open them on any phone.')}</T>
      <View style={{ marginTop: 18 }}>
        <Seg
          options={[
            ['signup', L('Crear cuenta', 'Create account')],
            ['login', L('Iniciar sesión', 'Sign in')],
          ]}
          value={S.acctMode}
          onChange={(v) => {
            S.acctMode = v;
            S.acctMsg = null;
            commit();
          }}
        />
      </View>
      <Card style={{ marginTop: 14, gap: 12 }}>
        <Field label={L('Correo', 'Email')}>
          <Input value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        </Field>
        <Field label={L('Contraseña', 'Password')} hint={signup ? L('mínimo 8 caracteres', 'at least 8 characters') : undefined}>
          <Input value={pw} onChangeText={setPw} secureTextEntry autoComplete={signup ? 'new-password' : 'current-password'} />
        </Field>
        {signup && (
          <>
            <Field label={L('Repite la contraseña', 'Repeat the password')}>
              <Input value={pw2} onChangeText={setPw2} secureTextEntry autoComplete="new-password" />
            </Field>
            <T v="small" muted style={{ fontSize: 12.8, lineHeight: 19 }}>
              {L('Guardamos tu correo, tu cajón y tus planes en Firebase (Google). No pedimos tu nombre, dirección ni teléfono.', "We store your email, drawer and plans in Firebase (Google). We don't ask for your name, address or phone number.")}
            </T>
          </>
        )}
        <Row>
          <Btn disabled={S.authBusy} onPress={submit}>
            {S.authBusy ? L('Un momento…', 'One moment…') : signup ? L('Crear cuenta', 'Create account') : L('Iniciar sesión', 'Sign in')}
          </Btn>
          {!signup && (
            <T v="small">
              <Link onPress={reset}>{L('Olvidé mi contraseña', 'Forgot my password')}</Link>
            </T>
          )}
        </Row>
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
        {li(L('Tu cuenta guarda tu correo, tu cajón y tus planes. Puedes borrarla cuando quieras.', 'Your account stores your email, your drawer and your plans. You can delete it at any time.'))}
        {li(L('"Borrar mi plan" lo elimina del servidor.', '"Delete my plan" removes it from the server.'))}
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
            'Prototipo. Todos los hogares, aparatos, destinos y campañas de muestra son ficticios. Un asistente de IA (Claude) ayudó a redactar textos y buscar fuentes; el equipo revisa cada fuente.',
            'Prototype. All sample households, devices, destinations and campaigns are fictional. An AI assistant (Claude) helped draft text and find sources; the team checks every source.',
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
