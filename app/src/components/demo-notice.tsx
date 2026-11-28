import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { usingMock } from '@/lib/api';

// Shown while EXPO_PUBLIC_API_URL is unset, so nobody mistakes demo replies for real ones.
export function DemoNotice() {
  const theme = useTheme();
  if (!usingMock) return null;
  return (
    <View style={[styles.box, { backgroundColor: theme.noticeBackground }]}>
      <ThemedText type="small">
        Demo mode: replies are simulated and photos are not looked at.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: Spacing.three, borderRadius: Spacing.three },
});
