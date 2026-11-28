import { Image } from 'expo-image';
import { Video, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { IconSize, IconStroke, Spacing } from '@/constants/theme';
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
          <Video size={IconSize} strokeWidth={IconStroke} color={theme.textSecondary} />
          {seconds !== null && (
            <ThemedText type="small" themeColor="textSecondary" style={styles.seconds}>
              {seconds}s
            </ThemedText>
          )}
        </View>
      )}
      {onRemove && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${media.kind === 'image' ? 'photo' : 'video'}`}
          onPress={onRemove}
          hitSlop={8}
          style={[styles.remove, { backgroundColor: theme.text }]}>
          <X size={12} strokeWidth={2} color={theme.background} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: Spacing.two, overflow: 'hidden' },
  video: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.one },
  seconds: { fontVariant: ['tabular-nums'] },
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
