// Community: what people made from old tech. Newest posts first, then the example
// posts (always shown, tagged "Example"), so the feed is never empty.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, useWindowDimensions, View } from 'react-native';

import { PostCard } from '@/components/community';
import { Alert, AlertText, Btn, T } from '@/components/ui';
import { Gutter, MaxWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { EXAMPLES, feed, type Example, type Post } from '@/lib/community';
import { useLang } from '@/lib/i18n';
import { useStore } from '@/lib/store';
import { configured } from '@/lib/supabase';

type Item = { kind: 'post'; post: Post } | { kind: 'examples-title' } | { kind: 'example'; example: Example };

export default function Community() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const { width } = useWindowDimensions();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [err, setErr] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const uid = S.user?.uid;

  const load = useCallback(async () => {
    if (!configured) return;
    try {
      setPosts(await feed(uid));
      setErr(false);
    } catch {
      setErr(true);
    }
  }, [uid]);

  // Back from posting or from a post (likes, comments): show the latest.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const cardWidth = Math.min(width, MaxWidth) - Gutter * 2;
  const replace = (p: Post) => setPosts((xs) => (xs ? xs.map((x) => (x.id === p.id ? p : x)) : xs));

  const items: Item[] = [
    ...(posts || []).map((post) => ({ kind: 'post' as const, post })),
    { kind: 'examples-title' },
    ...EXAMPLES.map((example) => ({ kind: 'example' as const, example })),
  ];

  const header = (
    <View style={{ gap: 12, paddingTop: 16 }}>
      <T v="lead" style={{ fontSize: 16, lineHeight: 24 }}>
        {L(
          'Lo que la gente hizo con tecnología vieja: servidores caseros, cámaras, pantallas nuevas. Comparte el tuyo.',
          'What people made from old tech: home servers, cameras, new screens. Share yours.',
        )}
      </T>
      <Btn onPress={() => router.push((S.user ? '/community/new' : '/settings') as never)} style={{ alignSelf: 'stretch', paddingVertical: 13 }}>
        {S.user ? L('Compartir un proyecto', 'Share a project') : L('Inicia sesión para compartir', 'Sign in to share')}
      </Btn>
      {!configured && (
        <Alert kind="warn">
          <AlertText kind="warn">
            {L('La comunidad aún no está conectada a Supabase; por ahora solo se ven los ejemplos.', "The community isn't connected to Supabase yet; only the examples show for now.")}
          </AlertText>
        </Alert>
      )}
      {err && (
        <Alert kind="danger">
          <AlertText kind="danger">{L('No pudimos cargar las publicaciones. Desliza hacia abajo para reintentar.', "We couldn't load the posts. Pull down to retry.")}</AlertText>
        </Alert>
      )}
      {configured && posts && !posts.length && !err && (
        <T muted>{L('Aún no hay publicaciones. ¡Sé el primero!', 'No posts yet. Be the first!')}</T>
      )}
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: c.screen }}
      contentContainerStyle={{ paddingHorizontal: Gutter, paddingBottom: 40, gap: 16, width: '100%', maxWidth: MaxWidth, alignSelf: 'center' }}
      data={items}
      keyExtractor={(x) => (x.kind === 'post' ? x.post.id : x.kind === 'example' ? x.example.id : x.kind)}
      ListHeaderComponent={header}
      renderItem={({ item }) =>
        item.kind === 'post' ? (
          <PostCard post={item.post} width={cardWidth} onChange={replace} />
        ) : item.kind === 'example' ? (
          <PostCard example={item.example} width={cardWidth} />
        ) : (
          <View style={{ marginTop: 8, gap: 4 }}>
            <T v="h3">{L('Ideas para empezar', 'Ideas to get started')}</T>
            <T v="small" muted>{L('Ejemplos escritos por el equipo de Revive.', 'Examples written by the Revive team.')}</T>
          </View>
        )
      }
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={c.muted}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    />
  );
}
