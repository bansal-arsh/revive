import { Info } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { usingMock } from '@/lib/api';

// Shown while EXPO_PUBLIC_API_URL is unset, so nobody mistakes demo replies for real ones.
// A quiet system note, kept apart from the yellow tip that gives advice.
export function DemoNotice() {
  const theme = useTheme();
  if (!usingMock) return null;
  return (
    <View style={[styles.box, { backgroundColor: theme.backgroundElement }]}>
      <Info size={IconSize} strokeWidth={IconStroke} color={theme.textSecondary} />
      <ThemedText type="small" themeColor="textSecondary" style={styles.text}>
        Demo mode: replies are simulated and photos are not looked at.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.control,
  },
  text: { flex: 1 },
});
