// "Add a device" / "Edit D-0001", as a 4-step form. Same fields, questions and
// checks as the website's deviceForm(); each fieldset is one step.
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AiBox } from '@/components/ai-box';
import { Btn, Field, Input, ProgressBar, Radio, Select, T, YesNo } from '@/components/ui';
import { Fonts, Gutter, MaxWidth, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { COMUNAS, CONDS, TYPES, type Condition, type DeviceType } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { commit, findDevice, submitForm, useStore } from '@/lib/store';

export function DeviceForm({ startStep = 1, onDone }: { startStep?: number; onDone: (id: string | null) => void }) {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const insets = useSafeAreaInsets();
  const f = S.form;
  const d = S.editId ? findDevice(S.editId) : null;
  const [step, setStep] = useState(startStep);
  const [err, setErr] = useState('');
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    f[k] = v;
    commit();
  };
  const titles = [
    L('El aparato', 'Device'),
    L('Fotos o video + revisión con Revo IA (opcional)', 'Photos or video + Revo AI check (optional)'),
    L('Más detalles (opcional)', 'More details (optional)'),
    L('Ubicación', 'Location'),
  ];
  const yn = (label: string, k: 'data' | 'keep' | 'inUse' | 'swollen') => (
    <View style={[styles.yn, { borderBottomColor: c.line }]}>
      <T style={{ fontSize: 15.2, lineHeight: 21 }}>{label}</T>
      <YesNo value={f[k]} onChange={(v) => set(k, v)} />
    </View>
  );

  const submit = () => {
    const before = S.nextNum;
    const editing = S.editId;
    const e = submitForm(L);
    if (e) {
      setErr(e);
      return;
    }
    onDone(editing || 'D-' + String(before).padStart(4, '0'));
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.screen }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.top, { borderBottomColor: c.line, backgroundColor: c.surface }]}>
        <ProgressBar step={step} total={4} label={L('Paso ' + step + ' de 4', 'Step ' + step + ' of 4') + ' · ' + titles[step - 1]} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.body}>
        {step === 1 && (
          <View style={{ gap: 16 }}>
            <Field label={L('Tipo de aparato', 'Device type') + ' *'}>
              <Select
                label={L('Tipo de aparato', 'Device type')}
                value={f.type}
                options={(Object.keys(TYPES) as DeviceType[]).map((k) => [k, L(TYPES[k][0], TYPES[k][1])])}
                onChange={(v) => set('type', v)}
              />
            </Field>
            <Field label={L('Marca', 'Brand')} hint={L('opcional', 'optional')}>
              <Input value={f.brand} onChangeText={(t) => set('brand', t)} maxLength={40} />
            </Field>
            <Field label={L('Modelo', 'Model')} hint={L('opcional', 'optional')}>
              <Input value={f.model} onChangeText={(t) => set('model', t)} maxLength={40} />
            </Field>
            <Field label={L('Edad aproximada (años)', 'Approximate age (years)')} hint={L('déjalo vacío si no sabes', 'leave empty if unsure')}>
              <Input value={f.age} onChangeText={(t) => set('age', t)} keyboardType="number-pad" maxLength={2} />
            </Field>
            <View style={{ gap: 8 }}>
              <Text style={{ fontFamily: Fonts.body600, fontSize: 13.8, color: c.ink }}>{L('Estado', 'Condition')} *</Text>
              <View accessibilityRole="radiogroup" accessibilityLabel={L('Estado', 'Condition')} style={{ gap: 8 }}>
                {(Object.keys(CONDS) as Condition[]).map((k) => {
                  const on = f.condition === k;
                  return (
                    <Pressable
                      key={k}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => set('condition', k)}
                      style={[styles.opt, { borderColor: on ? c.forest : c.line, backgroundColor: on ? c.sageSoft : c.surface }]}>
                      <Radio checked={on} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontFamily: Fonts.body700, fontSize: 15.2, color: c.ink }}>{L(CONDS[k][0], CONDS[k][1])}</Text>
                        <Text style={{ fontFamily: Fonts.body, fontSize: 13.4, lineHeight: 18, color: c.muted }}>{L(CONDS[k][2], CONDS[k][3])}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {step === 2 && <AiBox />}

        {step === 3 && (
          <View style={{ gap: 4 }}>
            {yn(L('¿Tiene información personal?', 'Does it hold personal information?'), 'data')}
            {yn(L('¿Lo guardas por razones familiares o recuerdos?', 'Keeping it for family or sentimental reasons?'), 'keep')}
            {yn(L('¿Alguien más lo está usando?', 'Is someone else using it?'), 'inUse')}
            {yn(L('¿La batería está hinchada o dañada?', 'Is the battery swollen or damaged?'), 'swollen')}
            <Field label={L('¿Sabes por qué dejó de funcionar?', 'Do you know why it stopped working?')} style={{ marginTop: 12 }}>
              <Input
                value={f.cause}
                onChangeText={(t) => set('cause', t)}
                maxLength={80}
                placeholder={L('Ej.: se cayó, se mojó, la batería dura poco', 'E.g. it fell, got wet, battery drains fast')}
              />
            </Field>
          </View>
        )}

        {step === 4 && (
          <View style={{ gap: 12 }}>
            <Text style={{ fontFamily: Fonts.body600, fontSize: 13.8, color: c.ink }}>Comuna *</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel="Comuna" style={{ gap: 8 }}>
              {COMUNAS.map((x) => {
                const on = f.comuna === x;
                return (
                  <Pressable
                    key={x}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    onPress={() => {
                      set('comuna', x);
                      setErr('');
                    }}
                    style={[styles.opt, { borderColor: on ? c.forest : c.line, backgroundColor: on ? c.sageSoft : c.surface }]}>
                    <Radio checked={on} />
                    <Text style={{ fontFamily: Fonts.body600, fontSize: 15.2, color: c.ink }}>{x}</Text>
                  </Pressable>
                );
              })}
            </View>
            <T v="small" muted style={{ fontSize: 12.8, lineHeight: 19 }}>
              {L(
                'Solo pedimos la comuna. Nunca tu dirección, nombre ni teléfono. Las fotos o videos solo se usan para la revisión con Revo IA y no se guardan.',
                'We only ask for your comuna. Never your address, name or phone number. Photos or videos are only used for the Revo AI check and are not saved.',
              )}
            </T>
            {!!err && (
              <Text accessibilityRole="alert" style={{ fontFamily: Fonts.body600, fontSize: 13.4, color: c.danger }}>
                {err}
              </Text>
            )}
          </View>
        )}
      </ScrollView>

      <View style={[styles.bar, { borderTopColor: c.line, backgroundColor: c.surface, paddingBottom: insets.bottom + 10 }]}>
        {step > 1 ? (
          <Btn kind="ghost" style={styles.barBtn} onPress={() => setStep(step - 1)}>
            {L('Atrás', 'Back')}
          </Btn>
        ) : (
          <View style={styles.barBtn} />
        )}
        {step < 4 ? (
          <Btn style={styles.barBtn} onPress={() => setStep(step + 1)}>
            {L('Siguiente', 'Next')}
          </Btn>
        ) : (
          <Btn style={styles.barBtn} onPress={submit}>
            {d ? L('Guardar cambios', 'Save changes') : L('Agregar al cajón', 'Add to drawer')}
          </Btn>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: Gutter, paddingVertical: 12, borderBottomWidth: 1 },
  body: { padding: Gutter, paddingBottom: 32, width: '100%', maxWidth: MaxWidth, alignSelf: 'center' },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: Radius.sm, paddingVertical: 12, paddingHorizontal: 14, minHeight: 52 },
  yn: { gap: 8, paddingVertical: 12, borderBottomWidth: 1 },
  bar: { flexDirection: 'row', gap: 10, paddingHorizontal: Gutter, paddingTop: 10, borderTopWidth: 1 },
  barBtn: { flex: 1, alignSelf: 'stretch', paddingVertical: 13 },
});
