// One Community post: photos, the story, likes and comments. Example posts open
// here too, with their drawing and no likes or comments.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert as Dialog, KeyboardAvoidingView, Platform, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { ProjectArt } from '@/components/art';
import { Author, LikeButton, Photos } from '@/components/community';
import { ago, SignInPrompt } from '@/components/market';
import { toast } from '@/components/sheet';
import { Alert, AlertText, Btn, Input, Link, Pill, T } from '@/components/ui';
import { Fonts, Gutter, MaxWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addComment, comments as loadComments, deleteComment, deletePost, exampleText, findExample, getPost, type Comment, type Post } from '@/lib/community';
import { TYPES } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import { personName } from '@/lib/market';
import { useStore } from '@/lib/store';

export default function PostScreen() {
  const c = useTheme();
  const { L } = useLang();
  const S = useStore();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const w = Math.min(width, MaxWidth);
  const example = findExample(id);
  const uid = S.user?.uid;

  const [post, setPost] = useState<Post | null | undefined>(example ? null : undefined);
  const [list, setList] = useState<Comment[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    if (example) return;
    getPost(id, uid)
      .then(setPost)
      .catch(() => setPost(null));
    loadComments(id)
      .then(setList)
      .catch(() => setErr(L('No pudimos cargar los comentarios.', "We couldn't load the comments.")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, uid, example]);
  useEffect(load, [load]);

  const send = async () => {
    const body = draft.trim();
    if (!body || busy || !post) return;
    setBusy(true);
    setErr('');
    try {
      const cm = await addComment(post.id, body);
      setList((xs) => xs.concat(cm));
      setPost({ ...post, comments: post.comments + 1 });
      setDraft('');
    } catch {
      setErr(L('No se pudo comentar. Intenta de nuevo.', "Couldn't post the comment. Try again."));
    }
    setBusy(false);
  };

  const removeComment = (cm: Comment) =>
    Dialog.alert(L('¿Borrar tu comentario?', 'Delete your comment?'), undefined, [
      { text: L('Cancelar', 'Cancel'), style: 'cancel' },
      {
        text: L('Borrar', 'Delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteComment(cm.id);
            setList((xs) => xs.filter((x) => x.id !== cm.id));
            if (post) setPost({ ...post, comments: Math.max(0, post.comments - 1) });
          } catch {
            toast(L('No se pudo borrar.', "Couldn't delete it."));
          }
        },
      },
    ]);

  const removePost = () =>
    post &&
    Dialog.alert(L('¿Borrar tu publicación?', 'Delete your post?'), L('Se borran también sus fotos, me gusta y comentarios.', 'Its photos, likes and comments are deleted too.'), [
      { text: L('Cancelar', 'Cancel'), style: 'cancel' },
      {
        text: L('Borrar', 'Delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePost(post);
            toast(L('Publicación borrada', 'Post deleted'));
            router.back();
          } catch {
            toast(L('No se pudo borrar.', "Couldn't delete it."));
          }
        },
      },
    ]);

  // ---- example post ----
  if (example) {
    const t = exampleText(example, L);
    return (
      <ScrollView style={{ flex: 1, backgroundColor: c.screen }} contentContainerStyle={{ paddingBottom: 40, maxWidth: MaxWidth, width: '100%', alignSelf: 'center' }}>
        <Stack.Screen options={{ title: L('Ejemplo', 'Example') }} />
        <ProjectArt name={example.art} width={w} />
        <View style={{ padding: Gutter, gap: 14 }}>
          <Author example />
          <T v="h2" style={{ fontSize: 22, lineHeight: 27 }}>{t.title}</T>
          <Pill kind="grey">{L('Antes: ', 'Was: ') + L(TYPES[example.device_type][0], TYPES[example.device_type][1]).toLowerCase()}</Pill>
          <T style={{ fontSize: 15.2, lineHeight: 23 }}>{t.body}</T>
          <T v="small" muted>
            {L(
              'Esta es una publicación de ejemplo del equipo de Revive, para mostrar qué se puede compartir. No se puede comentar.',
              "This is an example post from the Revive team, to show what you can share. It can't be commented on.",
            )}
          </T>
        </View>
      </ScrollView>
    );
  }

  if (post === undefined)
    return (
      <View style={{ flex: 1, backgroundColor: c.screen, alignItems: 'center', justifyContent: 'center' }}>
        <Stack.Screen options={{ title: '' }} />
        <ActivityIndicator color={c.muted} />
      </View>
    );
  if (!post)
    return (
      <View style={{ flex: 1, backgroundColor: c.screen, padding: Gutter }}>
        <Stack.Screen options={{ title: L('Publicación', 'Post') }} />
        <T muted>{L('Esta publicación ya no existe.', 'This post no longer exists.')}</T>
      </View>
    );

  const mine = uid === post.author_id;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.screen }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: L('Proyecto', 'Project') }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40, maxWidth: MaxWidth, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {post.photos.length > 0 && <Photos paths={post.photos} width={w} />}
        <View style={{ padding: Gutter, gap: 14 }}>
          <Author post={post} />
          <T v="h2" style={{ fontSize: 22, lineHeight: 27 }}>{post.title}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Pill kind="grey">{L('Antes: ', 'Was: ') + L(TYPES[post.device_type][0], TYPES[post.device_type][1]).toLowerCase()}</Pill>
            <View style={{ flex: 1 }} />
            <LikeButton post={post} onChange={setPost} />
          </View>
          {!!post.body && <T style={{ fontSize: 15.2, lineHeight: 23 }}>{post.body}</T>}
          {mine && (
            <Btn sm kind="ghost" onPress={removePost}>
              {L('Borrar mi publicación', 'Delete my post')}
            </Btn>
          )}

          <View style={{ gap: 12, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 16 }}>
            <T v="h4">{L('Comentarios', 'Comments') + (post.comments ? ' · ' + post.comments : '')}</T>
            {!list.length && <T v="small" muted>{L('Nadie ha comentado todavía.', 'No comments yet.')}</T>}
            {list.map((cm) => (
              <View key={cm.id} style={{ gap: 2 }}>
                <Text style={{ fontFamily: Fonts.body, fontSize: 14.4, lineHeight: 21, color: c.ink }}>
                  <Text style={{ fontFamily: Fonts.body700 }}>{personName(cm.author, L('Usuario de Revive', 'Revive user')) + '  '}</Text>
                  {cm.body}
                </Text>
                <T v="small" muted style={{ fontSize: 12 }}>
                  {ago(cm.created_at, L)}
                  {cm.author_id === uid ? '  ·  ' : ''}
                  {cm.author_id === uid && <Link onPress={() => removeComment(cm)}>{L('Borrar', 'Delete')}</Link>}
                </T>
              </View>
            ))}
            {!!err && (
              <Alert kind="danger">
                <AlertText kind="danger">{err}</AlertText>
              </Alert>
            )}
            {S.user ? (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Input
                  value={draft}
                  onChangeText={setDraft}
                  maxLength={1000}
                  multiline
                  placeholder={L('Escribe un comentario…', 'Write a comment…')}
                  style={{ flex: 1, minHeight: 44, maxHeight: 120 }}
                />
                <Btn sm disabled={!draft.trim() || busy} onPress={send} style={{ alignSelf: 'center' }}>
                  {L('Enviar', 'Send')}
                </Btn>
              </View>
            ) : (
              <SignInPrompt why={L('Inicia sesión para comentar.', 'Sign in to comment.')} />
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
