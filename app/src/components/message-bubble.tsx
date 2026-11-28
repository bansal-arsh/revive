import { StyleSheet, View } from 'react-native';

import { MediaThumb } from '@/components/media-thumb';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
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
            mine
              ? { backgroundColor: theme.backgroundSelected }
              : { backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1 },
          ]}>
          <ThemedText>{message.text}</ThemedText>
        </View>
      )}

      {!!message.observations?.length && (
        <View style={styles.observations}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            Seen in your photo or video
          </ThemedText>
          {message.observations.map((o, i) => (
            <View key={i} style={styles.observation}>
              <View style={[styles.bullet, { backgroundColor: theme.textMuted }]} />
              <ThemedText type="small" themeColor="textSecondary" style={styles.observationText}>
                {o}
              </ThemedText>
            </View>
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

// Each cause reads like a repair tag: number, cause and reason, then the safe
// check marked with the tag's punched hole. The hole appears nowhere else.
function CauseCard({ cause, index }: { cause: Cause; index: number }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { borderColor: theme.border, backgroundColor: theme.surface }]}>
      <View style={styles.cardBody}>
        <View style={styles.titleRow}>
          <ThemedText type="small" themeColor="textMuted" style={styles.number}>
            {index}
          </ThemedText>
          <ThemedText type="smallBold" style={styles.title}>
            {cause.title}
          </ThemedText>
        </View>
        <ThemedText type="small" themeColor="textSecondary" style={styles.indented}>
          {cause.reason}
        </ThemedText>
      </View>

      <View style={[styles.check, { borderTopColor: theme.border }]}>
        <View style={[styles.hole, { borderColor: theme.tint }]} />
        <View style={styles.checkText}>
          <ThemedText type="smallBold" style={{ color: theme.tint }}>
            Safe check
          </ThemedText>
          <ThemedText type="small">{cause.safeCheck}</ThemedText>
        </View>
      </View>
    </View>
  );
}

const NUMBER_WIDTH = 16;

const styles = StyleSheet.create({
  row: { gap: Spacing.two, maxWidth: '85%' },
  left: { alignSelf: 'flex-start' },
  right: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  media: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one },
  bubble: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.card,
  },
  observations: { gap: Spacing.one },
  observation: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  bullet: { width: 4, height: 4, borderRadius: 2, marginTop: 8 },
  observationText: { flex: 1 },
  causes: { gap: Spacing.two, alignSelf: 'stretch' },
  card: { borderWidth: 1, borderRadius: Radius.card, overflow: 'hidden' },
  cardBody: { padding: Spacing.three, gap: Spacing.one },
  titleRow: { flexDirection: 'row', gap: Spacing.two },
  number: { width: NUMBER_WIDTH, fontFamily: Fonts?.mono, fontVariant: ['tabular-nums'] },
  title: { flex: 1 },
  indented: { marginLeft: NUMBER_WIDTH + Spacing.two },
  check: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderTopWidth: 1,
  },
  // The punched hole of a repair tag, centered on the first line of text.
  hole: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, marginTop: 4, marginHorizontal: 2 },
  checkText: { flex: 1, gap: Spacing.half },
});
