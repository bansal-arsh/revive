// Community: people share what they made from old tech, with photos, likes and
// comments. Supabase tables from supabase/migrations/20261129050000_community.sql.
// The feed also shows a few example posts written by the Revive team (EXAMPLES
// below), drawn instead of photographed and always tagged "Example".
import type { ProjectArtName } from '@/components/art';
import type { DeviceType } from '@/lib/data';
import type { Translate } from '@/lib/i18n';
import type { Profile } from '@/lib/market';
import { supabase } from '@/lib/supabase';

export const BUCKET = 'post-photos';
export const MAX_POST_PHOTOS = 4;

type Person = Pick<Profile, 'id' | 'username' | 'display_name' | 'comuna'>;
export type Post = {
  id: string;
  author_id: string;
  title: string;
  device_type: DeviceType;
  body: string;
  photos: string[];
  created_at: string;
  author: Person | null;
  likes: number;
  comments: number;
  liked: boolean;
};
export type Comment = { id: number; post_id: string; author_id: string; body: string; created_at: string; author: Person | null };

const AUTHOR = 'author:profiles!posts_author_id_fkey(id, username, display_name, comuna)';
const COMMENT_AUTHOR = 'author:profiles!post_comments_author_id_fkey(id, username, display_name, comuna)';

const db = () => {
  if (!supabase) throw Object.assign(new Error('not_configured'), { code: 'not_configured' });
  return supabase;
};
const check = <T,>({ data, error }: { data: T; error: { message: string } | null }) => {
  if (error) throw Object.assign(new Error(error.message), { code: 'server' });
  return data;
};

export const postPhotoUrl = (path: string) => db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

type Row = Omit<Post, 'likes' | 'comments' | 'liked'> & { post_likes: { count: number }[]; post_comments: { count: number }[] };

// Adds the counts, and whether you liked each post.
async function withLikes(rows: Row[], uid: string | undefined): Promise<Post[]> {
  let mine = new Set<string>();
  if (uid && rows.length) {
    const liked = check(
      await db()
        .from('post_likes')
        .select('post_id')
        .eq('user_id', uid)
        .in(
          'post_id',
          rows.map((r) => r.id),
        ),
    ) as { post_id: string }[];
    mine = new Set(liked.map((l) => l.post_id));
  }
  return rows.map(({ post_likes, post_comments, ...r }) => ({
    ...r,
    likes: post_likes?.[0]?.count ?? 0,
    comments: post_comments?.[0]?.count ?? 0,
    liked: mine.has(r.id),
  }));
}

const SELECT = `*, ${AUTHOR}, post_likes(count), post_comments(count)`;

export async function feed(uid: string | undefined) {
  const rows = check(await db().from('posts').select(SELECT).order('created_at', { ascending: false }).limit(50)) as unknown as Row[];
  return withLikes(rows, uid);
}

export async function getPost(id: string, uid: string | undefined) {
  const row = check(await db().from('posts').select(SELECT).eq('id', id).maybeSingle()) as unknown as Row | null;
  return row ? (await withLikes([row], uid))[0] : null;
}

export type NewPost = Pick<Post, 'title' | 'device_type' | 'body'>;

// Photos are JPEG base64 from lib/image.ts; each goes to "<uid>/<random>.jpg".
export async function createPost(uid: string, fields: NewPost, photos: { base64: string }[]) {
  const bucket = db().storage.from(BUCKET);
  const paths: string[] = [];
  try {
    for (const p of photos.slice(0, MAX_POST_PHOTOS)) {
      const path = uid + '/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
      check(await bucket.upload(path, toBytes(p.base64), { contentType: 'image/jpeg' }));
      paths.push(path);
    }
    const row = check(await db().from('posts').insert({ ...fields, photos: paths }).select('id').single()) as { id: string };
    return row.id;
  } catch (e) {
    if (paths.length) await bucket.remove(paths); // don't leave photos without a post
    throw e;
  }
}

export async function deletePost(p: Pick<Post, 'id' | 'photos'>) {
  check(await db().from('posts').delete().eq('id', p.id));
  if (p.photos.length) await db().storage.from(BUCKET).remove(p.photos);
}

export async function setLiked(postId: string, uid: string, like: boolean) {
  if (like) check(await db().from('post_likes').insert({ post_id: postId, user_id: uid }));
  else check(await db().from('post_likes').delete().eq('post_id', postId).eq('user_id', uid));
}

export async function comments(postId: string) {
  return check(
    await db().from('post_comments').select(`*, ${COMMENT_AUTHOR}`).eq('post_id', postId).order('created_at').limit(200),
  ) as unknown as Comment[];
}

export async function addComment(postId: string, body: string) {
  return check(
    await db().from('post_comments').insert({ post_id: postId, body: body.trim() }).select(`*, ${COMMENT_AUTHOR}`).single(),
  ) as unknown as Comment;
}

export async function deleteComment(id: number) {
  check(await db().from('post_comments').delete().eq('id', id));
}

function toBytes(b64: string) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ---------------- example posts ----------------
// Written by the Revive team to show what kind of thing to share. They aren't from
// real people, can't be liked or commented on, and are always tagged "Example".
type Pair = [string, string];
export type Example = { id: string; art: ProjectArtName; device_type: DeviceType; title: Pair; body: Pair };

export const EXAMPLES: Example[] = [
  {
    id: 'example-homelab',
    art: 'homelab',
    device_type: 'laptop',
    title: ['Un notebook con la pantalla rota, ahora servidor de la casa', 'Cracked-screen laptop, now our 24/7 home server'],
    body: [
      'Cambiar la pantalla costaba más que el notebook, así que se la saqué: desatornillé las bisagras y desconecté el cable de video antes de tirar. Le instalé Linux y ahora corre todo el día: un servidor de películas para la tele, un bloqueador de anuncios para el wifi y respaldos automáticos de los computadores de la casa. Gasta unos 10 W y la batería sirve de respaldo cuando se corta la luz.\n\nConsejos: déjalo donde le entre aire, y si la batería está hinchada, sácala y recíclala antes de dejarlo enchufado.',
      "A new screen cost more than the laptop was worth, so I took it off: unscrewed the hinges and unplugged the display cable before pulling. I put Linux on it and now it runs all day: a movie server for the TV, an ad blocker for the whole Wi-Fi, and automatic backups of the family computers. It draws about 10 W, and the battery works as a backup when the power cuts out.\n\nTips: keep it somewhere with airflow, and if the battery is swollen, take it out and recycle it before leaving it plugged in.",
    ],
  },
  {
    id: 'example-phonecam',
    art: 'phonecam',
    device_type: 'phone',
    title: ['Mi celular viejo vigila la entrada', 'My old phone now watches the front door'],
    body: [
      'Tenía un Android de 2018 con la batería cansada. Lo restablecí de fábrica, le instalé una app de cámara IP gratuita y lo pegué a la ventana con un soporte de auto. Me avisa cuando detecta movimiento y puedo ver la entrada desde mi celular nuevo.\n\nConsejo: queda enchufado todo el día, así que limita la carga al 80 % si el teléfono lo permite y revisa de vez en cuando que la batería no se hinche.',
      "I had a 2018 Android with a tired battery. I factory-reset it, installed a free IP camera app and stuck it to the window with a car mount. It alerts me when it sees movement, and I can check the front door from my new phone.\n\nTip: it's plugged in all day, so cap charging at 80% if the phone allows it, and check now and then that the battery isn't swelling.",
    ],
  },
  {
    id: 'example-dashboard',
    art: 'dashboard',
    device_type: 'tablet',
    title: ['Tablet olvidada → panel de la cocina', 'Forgotten tablet → kitchen wall dashboard'],
    body: [
      'La tablet ya no daba para juegos, pero para esto sobra. Está colgada en la pared de la cocina con el calendario de la familia, el clima, la lista de compras y las recetas. La pantalla se apaga sola de noche.\n\nLe pasé un cable largo por detrás de un mueble para que se vea ordenado.',
      "The tablet was too slow for games, but it's plenty for this. It hangs on the kitchen wall showing the family calendar, the weather, the shopping list and recipes. The screen turns itself off at night.\n\nI ran a long cable behind a cupboard so it looks tidy.",
    ],
  },
  {
    id: 'example-nas',
    art: 'nas',
    device_type: 'desktop',
    title: ['El PC de la oficina ahora guarda las fotos de la familia', 'Old office PC now keeps the family photos'],
    body: [
      'Un PC de escritorio que nadie usaba, dos discos duros y un sistema gratuito para servidores de archivos. Los celulares de la familia respaldan sus fotos solos cada noche, y si un disco falla, el otro tiene una copia. Ya no pagamos almacenamiento en la nube.',
      "A desktop nobody used, two hard drives and a free file-server system. Everyone's phones back up their photos automatically every night, and if one drive fails the other has a copy. We stopped paying for cloud storage.",
    ],
  },
  {
    id: 'example-monitor',
    art: 'monitor',
    device_type: 'monitor',
    title: ['La pantalla de un notebook muerto, ahora segundo monitor', "A dead laptop's screen, now a portable second monitor"],
    body: [
      'La placa del notebook murió pero la pantalla estaba perfecta. Busqué el número de modelo en la etiqueta de atrás del panel y compré una placa controladora compatible. Le hice un marco de madera con una patita, y ahora la uso como segunda pantalla.\n\nConsejo: la placa tiene que coincidir exactamente con el modelo del panel; revisa bien antes de comprar.',
      "The laptop's motherboard died but the screen was perfect. I looked up the model number on the label behind the panel and bought a matching controller board. I built a wooden frame with a little stand, and now it's my second screen.\n\nTip: the board has to match the panel's exact model number, so double-check before buying.",
    ],
  },
];

export const findExample = (id: string) => EXAMPLES.find((x) => x.id === id) || null;
export const exampleText = (x: Example, L: Translate) => ({ title: L(x.title[0], x.title[1]), body: L(x.body[0], x.body[1]) });
