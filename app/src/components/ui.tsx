// Building blocks styled after the website's CSS (public/index.html <style>).
// 1rem on the website is 16px here.
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Icon, type IconName } from '@/components/art';
import { BottomSheet, SheetRow } from '@/components/sheet';
import { Fonts, Radius, type Palette } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { iso, parseISO, type Route } from '@/lib/data';
import { useLang } from '@/lib/i18n';

// ---------------- text ----------------
type Variant = 'h1' | 'h2' | 'h3' | 'h4' | 'eyebrow' | 'lead' | 'body' | 'small' | 'label' | 'mono';

const textStyles = (c: Palette): Record<Variant, TextStyle> => ({
  // h1 clamp(2.4rem…) on the About page; other pages set 2rem at phone width.
  h1: { fontFamily: Fonts.display900, fontSize: 38, lineHeight: 40, letterSpacing: -0.8, color: c.ink },
  h2: { fontFamily: Fonts.display800, fontSize: 27, lineHeight: 29, letterSpacing: -0.3, color: c.ink },
  h3: { fontFamily: Fonts.display800, fontSize: 19, lineHeight: 21, color: c.ink },
  h4: { fontFamily: Fonts.display700, fontSize: 16, lineHeight: 18, color: c.ink },
  eyebrow: { fontFamily: Fonts.mono, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: c.muted },
  lead: { fontFamily: Fonts.body, fontSize: 18, lineHeight: 28, color: c.muted },
  body: { fontFamily: Fonts.body, fontSize: 16, lineHeight: 25, color: c.ink },
  small: { fontFamily: Fonts.body, fontSize: 13.6, lineHeight: 21, color: c.ink },
  label: { fontFamily: Fonts.body600, fontSize: 13.8, lineHeight: 20, color: c.ink },
  mono: { fontFamily: Fonts.mono, fontSize: 13.6, color: c.ink },
});

type TProps = TextProps & { v?: Variant; muted?: boolean; color?: string; bold?: boolean; style?: StyleProp<TextStyle> };

export function T({ v = 'body', muted, color, bold, style, ...rest }: TProps) {
  const c = useTheme();
  const base = textStyles(c)[v];
  return (
    <Text
      style={[base, muted && { color: c.muted }, bold && { fontFamily: Fonts.body700 }, color ? { color } : null, style]}
      {...rest}
    />
  );
}

// Page titles on Drawer, Dashboard, Fixes and Account use 2rem at phone width.
export const pageTitle: TextStyle = { fontSize: 32, lineHeight: 34, marginTop: 8 };

export function Link({ children, onPress, color, style }: { children: ReactNode; onPress: () => void; color?: string; style?: StyleProp<TextStyle> }) {
  const c = useTheme();
  return (
    <Text onPress={onPress} accessibilityRole="link" style={[{ color: color || c.forest, textDecorationLine: 'underline' }, style]}>
      {children}
    </Text>
  );
}

// ---------------- buttons ----------------
type BtnKind = 'forest' | 'lime' | 'ghost' | 'danger';

export function Btn({
  children,
  onPress,
  kind = 'forest',
  sm,
  disabled,
  icon,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  kind?: BtnKind;
  sm?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const colors = {
    forest: { bg: c.forest, border: c.forest, fg: c.forestInk },
    lime: { bg: c.lime, border: c.lime, fg: c.limeInk },
    ghost: { bg: 'transparent', border: c.line, fg: c.ink },
    danger: { bg: c.danger, border: c.danger, fg: '#FFFFFF' },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        sm && styles.btnSm,
        { backgroundColor: colors.bg, borderColor: colors.border },
        (disabled || pressed) && { opacity: disabled ? 0.5 : 0.8 },
        style,
      ]}>
      {icon}
      <Text style={{ fontFamily: Fonts.body600, fontSize: sm ? 13.4 : 15.2, lineHeight: sm ? 16 : 18, color: colors.fg }}>
        {children}
      </Text>
    </Pressable>
  );
}

// ---------------- pills, banners, alerts ----------------
export type PillKind = Route | 'grey' | 'danger';
export function pillColors(c: Palette, kind: PillKind) {
  return {
    repair: { bg: c.repairSoft, fg: c.repair },
    give_away: { bg: c.giveSoft, fg: c.give },
    recycle: { bg: c.recycleSoft, fg: c.recycle },
    needs_info: { bg: c.warnSoft, fg: c.warn },
    grey: { bg: c.sageSoft, fg: c.muted },
    danger: { bg: c.dangerSoft, fg: c.danger },
  }[kind];
}

export function Pill({ kind, children, mono, dot, weight }: { kind: PillKind; children: ReactNode; mono?: boolean; dot?: boolean; weight?: 'normal' }) {
  const c = useTheme();
  const p = pillColors(c, kind);
  return (
    <View style={[styles.pill, { backgroundColor: p.bg }]}>
      {dot && <View style={[styles.dot, { backgroundColor: p.fg }]} />}
      <Text
        style={{
          fontFamily: mono ? Fonts.mono500 : weight === 'normal' ? Fonts.body500 : Fonts.body600,
          fontSize: 12.5,
          lineHeight: 17,
          color: p.fg,
        }}>
        {children}
      </Text>
    </View>
  );
}

export function Dot({ color }: { color: string }) {
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }, style]}>{children}</View>;
}

export function Banner({ label, children }: { label: string; children: ReactNode }) {
  const c = useTheme();
  return (
    <View accessibilityRole="text" style={[styles.banner, { backgroundColor: c.warnSoft }]}>
      <Text style={{ fontFamily: Fonts.mono500, fontSize: 11.8, letterSpacing: 0.9, textTransform: 'uppercase', color: c.warn }}>{label}</Text>
      <Text style={{ fontFamily: Fonts.body, fontSize: 14.4, lineHeight: 21, color: c.warn }}>{children}</Text>
    </View>
  );
}

export type AlertKind = 'danger' | 'warn' | 'ok';
export function Alert({ kind, title, children, actions, style }: { kind: AlertKind; title?: string; children?: ReactNode; actions?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const col = { danger: [c.dangerSoft, c.danger], warn: [c.warnSoft, c.warn], ok: [c.giveSoft, c.give] }[kind];
  return (
    <View accessibilityRole={kind === 'danger' ? 'alert' : undefined} style={[styles.alert, { backgroundColor: col[0] }, style]}>
      {!!title && <Text style={{ fontFamily: Fonts.body700, fontSize: 14.4, lineHeight: 21, color: col[1] }}>{title}</Text>}
      {typeof children === 'string' ? <Text style={{ fontFamily: Fonts.body, fontSize: 14.4, lineHeight: 21, color: col[1] }}>{children}</Text> : children}
      {actions && <View style={styles.acts}>{actions}</View>}
    </View>
  );
}
// Text inside an Alert, in the alert's own color.
export function AlertText({ kind, children, style }: { kind: AlertKind; children: ReactNode; style?: StyleProp<TextStyle> }) {
  const c = useTheme();
  const color = { danger: c.danger, warn: c.warn, ok: c.give }[kind];
  return <Text style={[{ fontFamily: Fonts.body, fontSize: 14.4, lineHeight: 21, color }, style]}>{children}</Text>;
}

// ---------------- yes / no / not sure ----------------
export function Seg<V extends string>({ options, value, onChange }: { options: [V, string][]; value: V; onChange: (v: V) => void }) {
  const c = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={[styles.seg, { borderColor: c.line, backgroundColor: c.bg }]}>
      {options.map(([k, label]) => {
        const on = k === value;
        return (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(k)}
            style={[styles.segBtn, on && { backgroundColor: c.forest }]}>
            <Text style={{ fontFamily: Fonts.body600, fontSize: 12.8, color: on ? c.forestInk : c.muted }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Yes / No / Not sure for a value that can be true, false or unknown (null).
export function YesNo({ value, onChange }: { value: boolean | null; onChange: (v: boolean | null) => void }) {
  const { L } = useLang();
  const k = value === true ? 'yes' : value === false ? 'no' : 'unk';
  return (
    <Seg
      options={[
        ['yes', L('Sí', 'Yes')],
        ['no', 'No'],
        ['unk', L('No sé', 'Not sure')],
      ]}
      value={k}
      onChange={(v) => onChange(v === 'yes' ? true : v === 'no' ? false : null)}
    />
  );
}

// ---------------- form fields ----------------
export function Field({ label, hint, children, style }: { label: ReactNode; hint?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return (
    <View style={[{ gap: 5 }, style]}>
      <Text style={{ fontFamily: Fonts.body600, fontSize: 13.8, lineHeight: 19, color: c.ink }}>
        {label}
        {hint ? <Text style={{ fontFamily: Fonts.body, color: c.muted }}> ({hint})</Text> : null}
      </Text>
      {children}
    </View>
  );
}

export function Input(props: TextInputProps) {
  const c = useTheme();
  return (
    <TextInput
      placeholderTextColor={c.muted}
      {...props}
      style={[styles.input, { borderColor: c.line, backgroundColor: c.bg, color: c.ink }, props.editable === false && { opacity: 0.6 }, props.style]}
    />
  );
}

// A dropdown: shows the chosen option, and opens a bottom sheet to pick from.
export function Select<V extends string>({
  value,
  options,
  onChange,
  label,
  small,
  style,
}: {
  value: V;
  options: [V, string][];
  onChange: (v: V) => void;
  label?: string;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o[0] === value);
  return (
    <>
      <Pressable
        accessibilityRole="combobox"
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.input,
          small && styles.inputSm,
          styles.select,
          { borderColor: open ? c.forest : c.line, backgroundColor: c.bg, minHeight: small ? 36 : 44 },
          pressed && { opacity: 0.8 },
          style,
        ]}>
        <Text numberOfLines={1} style={{ flex: 1, fontFamily: Fonts.body, fontSize: small ? 13.4 : 15.2, color: c.ink }}>
          {current ? current[1] : '—'}
        </Text>
        <Icon name="chevron" color={c.muted} size={small ? 16 : 18} />
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label}>
        {options.map(([k, t]) => (
          <SheetRow
            key={k}
            label={t}
            selected={k === value}
            onPress={() => {
              setOpen(false);
              onChange(k);
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
}

// An <input type="date">, as YYYY-MM-DD.
export function DateField({ value, onChange, min, label }: { value: string; onChange: (v: string) => void; min?: string; label?: string }) {
  const c = useTheme();
  const { L } = useLang();
  const [iosOpen, setIosOpen] = useState(false);
  const [iosDate, setIosDate] = useState(() => (value ? parseISO(value) : new Date()));
  const date = value ? parseISO(value) : new Date();
  const minDate = min ? parseISO(min) : undefined;
  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        minimumDate: minDate,
        mode: 'date',
        onChange: (e, d) => {
          if (e.type === 'set' && d) onChange(iso(d));
        },
      });
    } else {
      setIosDate(date);
      setIosOpen(true);
    }
  };
  const [y, m, d] = value ? value.split('-') : ['', '', ''];
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={open} style={[styles.input, styles.select, { borderColor: c.line, backgroundColor: c.bg }]}>
        <Text style={{ flex: 1, fontFamily: Fonts.body, fontSize: 15.2, color: c.ink }}>{value ? d + '-' + m + '-' + y : 'dd-mm-aaaa'}</Text>
      </Pressable>
      {Platform.OS !== 'android' && (
        <Modal visible={iosOpen} transparent animationType="fade" onRequestClose={() => setIosOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setIosOpen(false)}>
            <Pressable style={[styles.sheet, { backgroundColor: c.surface, padding: 12 }]}>
              <DateTimePicker value={iosDate} minimumDate={minDate} mode="date" display="inline" onChange={(_, dt) => dt && setIosDate(dt)} />
              <Btn
                sm
                onPress={() => {
                  setIosOpen(false);
                  onChange(iso(iosDate));
                }}>
                {L('Listo', 'Done')}
              </Btn>
            </Pressable>
          </Pressable>
        </Modal>
      )}
    </>
  );
}

export function Checkbox({ checked, onChange, children, disabled }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; disabled?: boolean }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={[styles.box, { borderColor: checked ? c.forest : c.muted, backgroundColor: checked ? c.forest : 'transparent' }]}>
        {checked && <Text style={{ color: c.forestInk, fontSize: 11, lineHeight: 13, fontFamily: Fonts.body700 }}>✓</Text>}
      </View>
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <T v="small" style={{ fontSize: 14.4 }}>{children}</T> : children}</View>
    </Pressable>
  );
}

export function Radio({ checked, disabled }: { checked: boolean; disabled?: boolean }) {
  const c = useTheme();
  return (
    <View style={[styles.radio, { borderColor: checked ? c.forest : c.muted, opacity: disabled ? 0.5 : 1 }]}>
      {checked && <View style={[styles.radioDot, { backgroundColor: c.forest }]} />}
    </View>
  );
}

// A <details> block with a dashed top border.
export function Details({ summary, defaultOpen, children }: { summary: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const c = useTheme();
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <View style={[styles.details, { borderTopColor: c.line }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <View style={{ transform: [{ rotate: open ? '0deg' : '-90deg' }] }}>
          <Icon name="chevron" color={c.ink} size={16} />
        </View>
        {typeof summary === 'string' ? <Text style={{ fontFamily: Fonts.body600, fontSize: 14.7, color: c.ink }}>{summary}</Text> : summary}
      </Pressable>
      {open && children}
    </View>
  );
}

// The small lime "IA" tag.
export function AiTag() {
  const c = useTheme();
  return (
    <View style={{ backgroundColor: c.lime, borderRadius: 5, paddingVertical: 2, paddingHorizontal: 6 }}>
      <Text style={{ fontFamily: Fonts.mono500, fontSize: 10.6, letterSpacing: 0.6, color: c.limeInk }}>IA</Text>
    </View>
  );
}

export const Row =({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap, alignItems: 'center' }, style]}>{children}</View>
);


// ---------------- mobile controls ----------------

// A card whose content shows or hides when its title is tapped.
export function Accordion({ title, children, defaultOpen }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const c = useTheme();
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line, padding: 0 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, minHeight: 56 }}>
        <T v="h3" style={{ flex: 1 }}>{title}</T>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="chevron" color={c.muted} size={20} />
        </View>
      </Pressable>
      {open && <View style={{ paddingHorizontal: 18, paddingBottom: 18, gap: 12 }}>{children}</View>}
    </View>
  );
}

// An on/off switch for settings with exactly two states.
export function Toggle({ label, sub, value, onChange }: { label: string; sub?: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
      <View style={{ flex: 1 }}>
        <T style={{ fontSize: 15.2, lineHeight: 21 }}>{label}</T>
        {!!sub && <T v="small" muted>{sub}</T>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: c.line, true: c.forest }}
        thumbColor={Platform.OS === 'android' ? (value ? c.lime : c.surface) : undefined}
        ios_backgroundColor={c.line}
      />
    </Pressable>
  );
}

// A search field with a magnifier and a clear button.
export function SearchBar({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const c = useTheme();
  const { L } = useLang();
  return (
    <View style={[styles.search, { borderColor: c.line, backgroundColor: c.surface }]}>
      <Icon name="search" color={c.muted} size={18} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        accessibilityLabel={L('Buscar', 'Search')}
        returnKeyType="search"
        autoCorrect={false}
        style={{ flex: 1, fontFamily: Fonts.body, fontSize: 15.2, color: c.ink, paddingVertical: 10 }}
      />
      {!!value && (
        <Pressable accessibilityRole="button" accessibilityLabel={L('Borrar búsqueda', 'Clear search')} hitSlop={10} onPress={() => onChange('')}>
          <Icon name="close" color={c.muted} size={18} />
        </Pressable>
      )}
    </View>
  );
}

// Filter chips in one row that scrolls sideways.
export function Chips<V extends string>({ options, value, onChange }: { options: [V, string][]; value: V; onChange: (v: V) => void }) {
  const c = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 16 }}>
      {options.map(([k, t]) => {
        const on = k === value;
        return (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(k)}
            style={[styles.chip, { borderColor: on ? c.forest : c.line, backgroundColor: on ? c.forest : c.surface }]}>
            {on && <Icon name="check" color={c.forestInk} size={14} stroke={2.4} />}
            <Text style={{ fontFamily: Fonts.body600, fontSize: 13.4, color: on ? c.forestInk : c.ink }}>{t}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// How far along a multi-step form is.
export function ProgressBar({ step, total, label }: { step: number; total: number; label?: string }) {
  const c = useTheme();
  const [w] = useState(() => new Animated.Value(step / total));
  useEffect(() => {
    Animated.timing(w, { toValue: step / total, duration: 220, useNativeDriver: false }).start();
  }, [step, total, w]);
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: step }} style={{ gap: 6 }}>
      {!!label && <Text style={{ fontFamily: Fonts.mono, fontSize: 12, color: c.muted }}>{label}</Text>}
      <View style={{ height: 6, borderRadius: 3, backgroundColor: c.sageSoft, overflow: 'hidden' }}>
        <Animated.View style={{ height: 6, borderRadius: 3, backgroundColor: c.forest, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </View>
    </View>
  );
}

// A small "i" button that shows a short hint underneath when tapped.
export function Tooltip({ text }: { text: string }) {
  const c = useTheme();
  const { L } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={L('Más información', 'More information')} hitSlop={10} onPress={() => setOpen(!open)}>
        <Icon name="info" color={open ? c.forest : c.muted} size={18} />
      </Pressable>
      {open && (
        <Pressable onPress={() => setOpen(false)} style={[styles.tip, { backgroundColor: c.navbg }]}>
          <Text style={{ fontFamily: Fonts.body, fontSize: 13, lineHeight: 18, color: c.navink }}>{text}</Text>
        </Pressable>
      )}
    </View>
  );
}

// Grey placeholder lines that pulse while content is loading.
export function Skeleton({ lines = 3 }: { lines?: number }) {
  const c = useTheme();
  const [pulse] = useState(() => new Animated.Value(0.4));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View style={{ gap: 8, opacity: pulse }}>
      {Array.from({ length: lines }, (_, i) => (
        <View key={i} style={{ height: 12, borderRadius: 6, backgroundColor: c.line, width: i === lines - 1 ? '60%' : '100%' }} />
      ))}
    </Animated.View>
  );
}

// The floating action button: the one main action on a screen.
export function Fab({ label, icon = 'plus', onPress }: { label: string; icon?: IconName; onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.fab, { backgroundColor: c.lime, shadowColor: '#000' }, pressed && { transform: [{ scale: 0.96 }] }]}>
      <Icon name={icon} color={c.limeInk} size={22} stroke={2.4} />
      <Text style={{ fontFamily: Fonts.body700, fontSize: 15.2, color: c.limeInk }}>{label}</Text>
    </Pressable>
  );
}

// Cards you swipe through sideways, with dots showing where you are.
export function Carousel({ children }: { children: ReactNode[] }) {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const pageW = Math.min(width, 1180) - 32;
  const [i, setI] = useState(0);
  return (
    <View style={{ gap: 12 }}>
      <ScrollView
        horizontal
        pagingEnabled
        snapToInterval={pageW + 12}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12 }}
        onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / (pageW + 12)))}>
        {children.map((ch, k) => (
          <View key={k} style={{ width: pageW }}>
            {ch}
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }} accessibilityLabel={i + 1 + ' / ' + children.length}>
        {children.map((_, k) => (
          <View key={k} style={{ width: k === i ? 18 : 7, height: 7, borderRadius: 4, backgroundColor: k === i ? c.forest : c.line }} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    alignSelf: 'flex-start',
  },
  btnSm: { paddingVertical: 7, paddingHorizontal: 12 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3, paddingHorizontal: 10, borderRadius: Radius.pill, alignSelf: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  card: { borderWidth: 1, borderRadius: Radius.r, padding: 20 },
  banner: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 8, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14 },
  alert: { borderRadius: Radius.sm, paddingVertical: 12, paddingHorizontal: 14, gap: 6 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  seg: { flexDirection: 'row', borderWidth: 1, borderRadius: Radius.pill, overflow: 'hidden', alignSelf: 'flex-start' },
  segBtn: { paddingVertical: 5, paddingHorizontal: 11 },
  input: { borderWidth: 1, borderRadius: Radius.input, paddingVertical: 9, paddingHorizontal: 11, fontFamily: Fonts.body, fontSize: 15.2 },
  inputSm: { paddingVertical: 6, paddingHorizontal: 9 },
  select: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  sheet: { borderRadius: 16, maxHeight: '75%', overflow: 'hidden' },
  box: { width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  radioDot: { width: 9, height: 9, borderRadius: 5 },
  details: { borderTopWidth: 1, borderStyle: 'dashed', paddingTop: 12, gap: 10 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: Radius.pill, paddingHorizontal: 14, minHeight: 44 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1.5, borderRadius: Radius.pill, paddingVertical: 7, paddingHorizontal: 12 },
  tip: { position: 'absolute', top: 24, right: -8, width: 240, borderRadius: 10, padding: 10, zIndex: 10 },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: Radius.pill,
    elevation: 6,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});
