import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Media } from '@/lib/types';

type Props = { media: Media; size?: number; onRemove?: () => void };

export function MediaThumb({ media, size = 72, onRemove }: Props) {
  const theme = useTheme();
  const seconds = media.durationMs ? Math.round(media.durationMs / 1000) : null;

  return (
    <View style={[styles.box, { width: size, height: size, backgroundColor: theme.backgroundSelected }]}>
      {media.kind === 'image' ? (
        <Image source={{ uri: media.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <View style={styles.video}>
          <ThemedText type="smallBold">Video</ThemedText>
          {seconds !== null && <ThemedText type="small">{seconds}s</ThemedText>}
        </View>
      )}
      {onRemove && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${media.kind === 'image' ? 'photo' : 'video'}`}
          onPress={onRemove}
          hitSlop={8}
          style={[styles.remove, { backgroundColor: theme.text }]}>
          <ThemedText type="smallBold" style={{ color: theme.background, lineHeight: 16 }}>
            ×
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: Spacing.two, overflow: 'hidden' },
  video: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  remove: {
    position: 'absolute',
    top: Spacing.one,
    right: Spacing.one,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
