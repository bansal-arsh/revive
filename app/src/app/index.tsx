import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { DemoNotice } from '@/components/demo-notice';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { DEVICES } from '@/constants/devices';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { DeviceType } from '@/lib/types';

export default function StartScreen() {
  const theme = useTheme();
  const [device, setDevice] = useState<DeviceType | null>(null);

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.inner}>
          <ThemedText type="subtitle">What needs fixing?</ThemedText>
          <ThemedText themeColor="textSecondary">
            Describe the problem or show it with a photo or video. Revive asks a few questions and
            suggests possible causes, each with a safe check you can try.
          </ThemedText>

          <DemoNotice />

          <ThemedText type="smallBold" style={styles.label}>
            Device type
          </ThemedText>
          <View style={styles.grid} accessibilityRole="radiogroup">
            {DEVICES.map((d) => {
              const selected = d.type === device;
              return (
                <Pressable
                  key={d.type}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setDevice(d.type)}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      borderColor: selected ? theme.tint : theme.border,
                      backgroundColor: selected ? theme.backgroundSelected : theme.surface,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText type={selected ? 'smallBold' : 'small'}>{d.label}</ThemedText>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={!device}
            onPress={() => device && router.push({ pathname: '/chat', params: { device } })}
            style={({ pressed }) => [
              styles.start,
              { backgroundColor: theme.tint, opacity: device ? 1 : 0.4 },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold" style={{ color: theme.onTint }}>
              Start
            </ThemedText>
          </Pressable>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.four, alignItems: 'center' },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.three },
  label: { marginTop: Spacing.two },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    height: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.control,
    borderWidth: 1,
    justifyContent: 'center',
  },
  start: {
    marginTop: Spacing.three,
    height: 48,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
});
