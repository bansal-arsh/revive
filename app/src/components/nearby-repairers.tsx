// "Repairers near you" on Common Fixes: from the phone's location or a typed
// address, the electronics repairers OpenStreetMap knows about (lib/repairers.ts).
// While you type, places that match show under the box; tap one to search there.
// Nothing is saved: the place and the list go when you leave the screen.
import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';

import { Icon } from '@/components/art';
import { Alert, Btn, Input, Link, Pill, Row, Skeleton, T } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useLang } from '@/lib/i18n';
import { findRepairers, KINDS, PlaceError, placeErr, RADIUS_KM, SANTIAGO, suggest, type Place, type Repairer } from '@/lib/repairers';

const open = (u: string) => Linking.openURL(u).catch(() => {});
// Wait for a pause in typing before suggesting, so each word isn't a request.
const TYPING_PAUSE_MS = 350;
const MIN_CHARS = 3;

async function here() {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) throw new PlaceError('denied');
  try {
    // A fix from the last 10 minutes is close enough and much faster than a new one.
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 600000, requiredAccuracy: 1000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { lat: pos.coords.latitude, lon: pos.coords.longitude };
  } catch {
    throw new PlaceError('no_fix');
  }
}

// Where suggestions should lean: the phone's last position if Revive may already
// see it (without asking), otherwise Santiago.
async function biasPoint() {
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return SANTIAGO;
    const pos = await Location.getLastKnownPositionAsync();
    // Rounded to about 10 km: enough to rank nearby places first.
    return pos ? { lat: Math.round(pos.coords.latitude * 10) / 10, lon: Math.round(pos.coords.longitude * 10) / 10 } : SANTIAGO;
  } catch {
    return SANTIAGO;
  }
}

// Opens the phone's maps app at the repairer; on the web, its OpenStreetMap page.
function mapUrl(r: Repairer, name: string) {
  const q = encodeURIComponent(name);
  return Platform.select({
    ios: `maps:?q=${q}&ll=${r.lat},${r.lon}`,
    android: `geo:${r.lat},${r.lon}?q=${r.lat},${r.lon}(${q})`,
    default: `https://www.openstreetmap.org/${r.id}`,
  });
}

export function NearbyRepairers() {
  const c = useTheme();
  const { L, lang } = useLang();
  const [address, setAddress] = useState('');
  const [options, setOptions] = useState<Place[]>([]);
  const [near, setNear] = useState<string | null>(null);
  const [list, setList] = useState<Repairer[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ctl = useRef<AbortController | null>(null);
  const bias = useRef(SANTIAGO);
  // The text a suggestion put in the box, so it doesn't suggest itself again.
  const picked = useRef('');

  useEffect(() => {
    biasPoint().then((p) => (bias.current = p));
    return () => ctl.current?.abort();
  }, []);

  // Suggestions for what is typed, after a pause. A newer keystroke cancels the older request.
  useEffect(() => {
    const text = address.trim();
    if (text.length < MIN_CHARS || text === picked.current) {
      setOptions([]);
      return;
    }
    const me = new AbortController();
    const timer = setTimeout(() => {
      suggest(text, bias.current, me.signal)
        .then((o) => !me.signal.aborted && setOptions(o))
        .catch(() => !me.signal.aborted && setOptions([])); // the Search button reports errors
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      me.abort();
    };
  }, [address]);

  // A new search cancels the one before it.
  async function search(from: 'here' | 'address' | Place) {
    ctl.current?.abort();
    const me = (ctl.current = new AbortController());
    setOptions([]);
    setBusy(true);
    setErr('');
    setList(null);
    try {
      let p: Place;
      if (from === 'here') p = { ...(await here()), label: L('tu ubicación', 'your location'), detail: '' };
      else if (from === 'address') {
        // Search without picking a suggestion: take the best match for the whole text.
        const best = (await suggest(address.trim(), bias.current, me.signal))[0];
        if (!best) throw new PlaceError('not_found');
        p = best;
      } else p = from;
      // Show where we are searching straight away, so a wrong match is easy to spot.
      setNear(p.detail ? p.label + ', ' + p.detail : p.label);
      const found = await findRepairers(p.lat, p.lon, me.signal);
      if (me.signal.aborted) return;
      setList(found);
    } catch (e) {
      if (me.signal.aborted) return;
      setErr(placeErr(e, L));
    } finally {
      if (ctl.current === me) setBusy(false);
    }
  }

  function pick(p: Place) {
    picked.current = p.label;
    setAddress(p.label);
    search(p);
  }

  return (
    <View style={{ marginTop: 14, gap: 10 }}>
      <Btn onPress={() => search('here')} disabled={busy} icon={<Icon name="globe" color={c.forestInk} size={18} />}>
        {L('Usar mi ubicación', 'Use my location')}
      </Btn>
      <T v="small" muted style={{ textAlign: 'center' }}>{L('o escribe una dirección', 'or type an address')}</T>
      <View>
        <Row gap={8}>
          <Input
            value={address}
            onChangeText={(t) => {
              picked.current = '';
              setAddress(t);
            }}
            placeholder={L('Calle, número y comuna', 'Street, number and comuna')}
            returnKeyType="search"
            autoCorrect={false}
            onSubmitEditing={() => address.trim() && search('address')}
            accessibilityLabel={L('Dirección', 'Address')}
            style={{ flex: 1 }}
          />
          <Btn kind="ghost" onPress={() => search('address')} disabled={busy || !address.trim()}>
            {L('Buscar', 'Search')}
          </Btn>
        </Row>
        {options.length > 0 && (
          <View
            accessibilityRole="list"
            style={{ marginTop: 6, borderWidth: 1, borderColor: c.line, borderRadius: Radius.md, backgroundColor: c.surface, overflow: 'hidden' }}>
            {options.map((o, i) => (
              <Pressable
                key={o.lat + ',' + o.lon + o.label}
                accessibilityRole="button"
                onPress={() => pick(o)}
                style={({ pressed }) => ({
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: c.line,
                  backgroundColor: pressed ? c.sageSoft : 'transparent',
                })}>
                <T bold style={{ fontSize: 14.4 }}>{o.label}</T>
                {!!o.detail && <T v="small" muted>{o.detail}</T>}
              </Pressable>
            ))}
          </View>
        )}
      </View>
      <T v="small" muted>
        {L(
          'Lo que escribes se envía a Photon, un buscador de OpenStreetMap. Tu ubicación solo sale del teléfono redondeada a unos 10 km. No guardamos ninguna de las dos.',
          'What you type is sent to Photon, an OpenStreetMap search. Your location only leaves the phone rounded to about 10 km. We save neither.',
        )}
      </T>

      {!!near && (busy || err || list) && (
        <T bold style={{ fontSize: 14.4 }}>
          {list
            ? list.length
              ? L(`${list.length} a menos de ${RADIUS_KM} km de ${near}`, `${list.length} within ${RADIUS_KM} km of ${near}`)
              : L(`Ninguno a menos de ${RADIUS_KM} km de ${near}`, `None within ${RADIUS_KM} km of ${near}`)
            : L('Buscando cerca de ', 'Searching near ') + near}
        </T>
      )}
      {busy && <Skeleton lines={4} />}
      {!!err && <Alert kind="warn">{err}</Alert>}

      {list && (
        <View>
          {!list.length && (
            <T v="small" muted>
              {L(
                'OpenStreetMap aún tiene pocos técnicos registrados en Chile. Prueba los recursos de abajo.',
                'OpenStreetMap still lists few repairers in Chile. Try the resources below.',
              )}
            </T>
          )}
          {list.map((r, i) => {
            const name = r.name || L('Técnico sin nombre', 'Unnamed repairer');
            return (
              <View
                key={r.id}
                style={{ gap: 4, paddingVertical: 10, borderBottomWidth: i < list.length - 1 ? 1 : 0, borderBottomColor: c.line }}>
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'baseline' }}>
                  <T bold style={{ flex: 1, fontSize: 14.4 }}>{name}</T>
                  <T v="small" muted>{r.km.toLocaleString(lang === 'es' ? 'es-CL' : 'en-GB', { maximumFractionDigits: 1 })} km</T>
                </View>
                <Row gap={6}>
                  {r.kinds.map((k) => (
                    <Pill key={k} kind="grey">{L(KINDS[k][0], KINDS[k][1])}</Pill>
                  ))}
                </Row>
                {!!r.address && <T v="small" muted>{r.address}</T>}
                {!!r.hours && <T v="small" muted>{L('Horario: ', 'Hours: ') + r.hours}</T>}
                <Row gap={16} style={{ marginTop: 2 }}>
                  <T v="small"><Link onPress={() => open(mapUrl(r, name))}>{L('Ver en el mapa', 'Show on map')}</Link></T>
                  {!!r.phone && <T v="small"><Link onPress={() => open('tel:' + r.phone!.replace(/[^\d+]/g, ''))}>{L('Llamar', 'Call')}</Link></T>}
                  {!!r.website && <T v="small"><Link onPress={() => open(/^https?:\/\//.test(r.website!) ? r.website! : 'https://' + r.website)}>{L('Sitio web', 'Website')}</Link></T>}
                </Row>
              </View>
            );
          })}
          <T v="small" muted style={{ marginTop: 10 }}>
            {L('Datos de mapa sin verificar por Revive. Llama antes de ir. ', 'Map data not checked by Revive. Call before you go. ')}
            <Link onPress={() => open('https://www.openstreetmap.org/copyright')}>© {L('colaboradores de OpenStreetMap', 'OpenStreetMap contributors')}</Link>
          </T>
        </View>
      )}
    </View>
  );
}
