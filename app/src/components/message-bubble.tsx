import { StyleSheet, View } from 'react-native';

import { MediaThumb } from '@/components/media-thumb';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Cause, Message } from '@/lib/types';

export function MessageBubble({ message }: { message: Message }) {
  const theme = useTheme();
  const mine = message.role === 'user';

  return (
    <View style={[styles.row, mine ? styles.right : styles.left]}>
      {!!message.media?.length && (
        <View style={styles.media}>
          {message.media.map((m) => (
            <MediaThumb key={m.uri} media={m} />
          ))}
        </View>
      )}

      {!!message.text && (
        <View
          style={[
            styles.bubble,
            { backgroundColor: mine ? theme.tint : theme.backgroundElement },
          ]}>
          <ThemedText style={{ color: mine ? theme.onTint : theme.text }}>{message.text}</ThemedText>
        </View>
      )}

      {!!message.observations?.length && (
        <View style={styles.observations}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            Seen in your photo or video
          </ThemedText>
          {message.observations.map((o, i) => (
            <ThemedText key={i} type="small" themeColor="textSecondary">
              • {o}
            </ThemedText>
          ))}
        </View>
      )}

      {!!message.causes?.length && (
        <View style={styles.causes}>
          {message.causes.map((c, i) => (
            <CauseCard key={i} cause={c} index={i + 1} />
          ))}
        </View>
      )}
    </View>
  );
}

function CauseCard({ cause, index }: { cause: Cause; index: number }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { borderColor: theme.border, backgroundColor: theme.background }]}>
      <ThemedText type="smallBold">
        {index}. {cause.title}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {cause.reason}
      </ThemedText>
      <View style={[styles.check, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold" style={{ color: theme.tint }}>
          Safe check
        </ThemedText>
        <ThemedText type="small">{cause.safeCheck}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.two, maxWidth: '85%' },
  left: { alignSelf: 'flex-start' },
  right: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  media: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
  bubble: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
  },
  observations: { gap: Spacing.half },
  causes: { gap: Spacing.two, alignSelf: 'stretch' },
  card: { borderWidth: 1, borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.one },
  check: { borderRadius: Spacing.two, padding: Spacing.two, marginTop: Spacing.one },
});
