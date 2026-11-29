// Shared pieces of the Community screens: the post card in the feed, the author line,
// the like button and the photo carousel. Example posts (lib/community.ts EXAMPLES)
// use the same card with a drawing instead of photos and an "Example" tag.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DeviceIcon, Icon, ProjectArt } from '@/components/art';
import { ago } from '@/components/market';
import { toast } from '@/components/sheet';
import { Card, Pill, T } from '@/components/ui';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { exampleText, postPhotoUrl, setLiked, type Example, type Post } from '@/lib/community';
import { TYPES } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { personName } from '@/lib/market';
import { useStore } from '@/lib/store';

// "Ana · 3 h ago", or "Revive · Example" on example posts.
export function Author({ post, example }: { post?: Post; example?: boolean }) {
  const c = useTheme();
  const { L } = useLang();
  const name = example ? 'Revive' : personName(post?.author, L('Usuario de Revive', 'Revive user'));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={[styles.avatar, { backgroundColor: example ? c.lime : c.forest }]}>
        <Text style={{ fontFamily: Fonts.display800, fontSize: 15, color: example ? c.limeInk : c.forestInk }}>{name.replace('@', '').slice(0, 1).toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <T bold style={{ fontSize: 14.4 }}>{name}</T>
        {!example && post && <T v="small" muted style={{ fontSize: 12.6 }}>{ago(post.created_at, L)}</T>}
      </View>
      {example && <Pill kind="grey">{L('Ejemplo', 'Example')}</Pill>}
    </View>
  );
}

// Swipe through a post's photos.
export function Photos({ paths, width }: { paths: string[]; width: number }) {
  const c = useTheme();
  const [page, setPage] = useState(0);
  const h = Math.round((width * 3) / 4);
  return (
    <View>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {paths.map((p) => (
          <Image key={p} source={{ uri: postPhotoUrl(p) }} style={{ width, height: h, backgroundColor: c.sageSoft }} contentFit="cover" transition={150} />
        ))}
      </ScrollView>
      {paths.length > 1 && (
        <View style={styles.dots}>
          {paths.map((p, i) => (
            <View key={p} style={[styles.dot, { backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.5)' }]} />
          ))}
        </View>
      )}
    </View>
  );
}

// The cover: first photo, an example's drawing, or the device icon.
function Cover({ post, example, width }: { post?: Post; example?: Example; width: number }) {
  const c = useTheme();
  const h = Math.round((width * 3) / 4);
  if (example) return <ProjectArt name={example.art} width={width} height={h} />;
  if (post?.photos[0]) return <Image source={{ uri: postPhotoUrl(post.photos[0]) }} style={{ width, height: h }} contentFit="cover" transition={150} />;
  return (
    <View style={{ width, height: h, backgroundColor: c.sageSoft, alignItems: 'center', justifyContent: 'center' }}>
      <DeviceIcon type={post?.device_type || 'other'} />
    </View>
  );
}

// Heart and count. Signed-out people are sent to sign in; the change shows at once
// and is undone if it fails to save.
export function LikeButton({ post, onChange }: { post: Post; onChange: (p: Post) => void }) {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const toggle = async () => {
    if (!S.user) {
      toast(L('Inicia sesión para dar me gusta', 'Sign in to like posts'));
      router.push('/settings' as never);
      return;
    }
    const like = !post.liked;
    onChange({ ...post, liked: like, likes: post.likes + (like ? 1 : -1) });
    try {
      await setLiked(post.id, S.user.uid, like);
    } catch {
      onChange(post);
      toast(L('No se pudo guardar. Intenta de nuevo.', "Couldn't save. Try again."));
    }
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={post.liked ? L('Quitar me gusta', 'Unlike') : L('Me gusta', 'Like')}
      accessibilityState={{ selected: post.liked }}
      hitSlop={8}
      onPress={toggle}
      style={({ pressed }) => [styles.stat, pressed && { opacity: 0.6 }]}>
      <Icon name="heart" color={post.liked ? c.danger : c.muted} fill={post.liked ? c.danger : undefined} size={20} />
      <Text style={[styles.count, { color: c.muted }]}>{post.likes}</Text>
    </Pressable>
  );
}

// One post in the feed. Tapping opens it with its comments.
export function PostCard({ post, example, width, onChange }: { post?: Post; example?: Example; width: number; onChange?: (p: Post) => void }) {
  const c = useTheme();
  const { L } = useLang();
  const text = example ? exampleText(example, L) : { title: post!.title, body: post!.body };
  const type = example ? example.device_type : post!.device_type;
  const open = () => router.push(('/community/' + (example ? example.id : post!.id)) as never);
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={text.title} onPress={open} style={({ pressed }) => pressed && { opacity: 0.9 }}>
        <View style={{ padding: 14 }}>
          <Author post={post} example={!!example} />
        </View>
        <Cover post={post} example={example} width={width} />
        <View style={{ padding: 14, paddingBottom: 8, gap: 6 }}>
          <T v="h4" style={{ fontSize: 16.8, lineHeight: 22 }}>{text.title}</T>
          {!!text.body && (
            <T v="small" muted numberOfLines={3} style={{ fontSize: 14.1, lineHeight: 20 }}>
              {text.body}
            </T>
          )}
        </View>
      </Pressable>
      <View style={styles.footer}>
        <Pill kind="grey">{L('Antes: ', 'Was: ') + L(TYPES[type][0], TYPES[type][1]).toLowerCase()}</Pill>
        <View style={{ flex: 1 }} />
        {post && onChange && <LikeButton post={post} onChange={onChange} />}
        {post && (
          <Pressable accessibilityRole="button" accessibilityLabel={L('Comentarios', 'Comments')} hitSlop={8} onPress={open} style={styles.stat}>
            <Icon name="chat" color={c.muted} size={20} />
            <Text style={[styles.count, { color: c.muted }]}>{post.comments}</Text>
          </Pressable>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 32 },
  count: { fontFamily: Fonts.body600, fontSize: 13.4, fontVariant: ['tabular-nums'] },
});

