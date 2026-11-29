// The AI photo / video check in the device form. Port of the website's
// "AI photo / video check" section: each photo goes to /api/observe, then the
// conversation runs on /api/chat. history[0] is always the hidden opening
// question built from the form and the photos.
import { ApiError, chat, observe, type Observation } from '@/lib/api';
import { CONDS, TYPES } from '@/lib/data';
import type { Translate } from '@/lib/i18n';
import { prepareImage, videoFrames } from '@/lib/image';
import { commit, S } from '@/lib/store';

// The opening question for /api/chat: what the owner typed in the form plus what /api/observe saw.
export function aiSeedQuestion(L: Translate) {
  const f = S.form;
  const type = TYPES[f.type] ? f.type : 'other';
  const unk = L('no se sabe', 'unknown');
  const o = S.ai.obs!;
  return [
    L('Aparato: ', 'Device: ') + L(TYPES[type][0], TYPES[type][1]) + '. ' +
      L('Marca: ', 'Brand: ') + (f.brand.trim() || unk) + '. ' +
      L('Modelo: ', 'Model: ') + (f.model.trim() || unk) + '. ' +
      L('Edad: ', 'Age: ') + (f.age.trim() ? f.age.trim() + L(' años', ' years') : unk) + '. ' +
      L('Estado según el dueño: ', 'Condition reported by the owner: ') + L(CONDS[f.condition][0], CONDS[f.condition][1]) + '.',
    f.cause.trim() ? L('Notas del dueño: ', 'Owner notes: ') + f.cause.trim() : '',
    L('Lo que se ve en las fotos: ', 'What the photos show: ') + obsText(o, L),
    L(
      '¿Qué es lo más probable que tenga? ¿Conviene repararlo, regalarlo o reciclarlo? Avisa si hay algún riesgo de seguridad, como una batería hinchada. No des instrucciones para abrir baterías ni aparatos conectados a la corriente. Responde en español, en pocas frases.',
      'What is most likely wrong with it? Is it better to repair, give it away or recycle it? Warn about any safety risk, such as a swollen battery. Do not give instructions for opening batteries or mains-powered devices. Answer in English, in a few sentences.',
    ),
  ]
    .filter(Boolean)
    .join('\n');
}

// /api/observe takes one image per call; combine the answers for all photos.
// Also used by the drawer's AI chat (lib/diagnose.ts).
export function mergeObs(list: Observation[]): Observation {
  // Each list drops repeats, ignoring case.
  const unique = (items: string[], max: number) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const s of items) {
      const t = String(s || '').trim();
      if (t && !seen.has(t.toLowerCase())) {
        seen.add(t.toLowerCase());
        out.push(t);
      }
    }
    return out.slice(0, max);
  };
  return {
    summary: unique(list.map((r) => r.summary), 99).join(' '),
    observations: unique(list.flatMap((r) => r.observations), 12),
    unclear: unique(list.flatMap((r) => r.unclear), 6),
    device_guess: list.find((r) => r.device_guess)?.device_guess || null,
  };
}

// The photo descriptions as plain text for /api/chat, including what the model couldn't see,
// so the chat model doesn't assume it. Also used by the drawer's AI chat.
export function obsText(o: Observation, L: Translate) {
  return (
    [o.summary].concat(o.observations).filter(Boolean).join('; ') +
    (o.device_guess ? ' (' + L('parece ser ', 'looks like ') + o.device_guess + ')' : '') +
    (o.unclear.length ? '. ' + L('No se distingue bien en las fotos: ', 'Not clear from the photos: ') + o.unclear.join('; ') : '')
  );
}

export function lastReply() {
  for (let i = S.ai.history.length - 1; i >= 0; i--) if (S.ai.history[i].role === 'assistant') return S.ai.history[i].content;
  return '';
}

// Errors from lib/api.ts: {code, status, message}. `message` is the API's own (English) error text.
export function aiErr(e: unknown, imageStep: boolean, L: Translate) {
  const err = e instanceof ApiError ? e : null;
  const c = err?.code;
  const s = err?.status;
  if (c === 'cancelled') return '';
  if (c === 'not_configured') return L('La revisión con Revo IA todavía no está conectada a un servidor.', "The Revo AI check isn't connected to a server yet.");
  if (c === 'offline') return L('No pudimos conectar con el servidor de Revive. Revisa tu conexión e intenta de nuevo.', "We couldn't reach the Revive server. Check your connection and try again.");
  if (s === 400 && imageStep)
    return L('Una de las imágenes no se pudo usar (' + err!.message + '). Quítala o prueba con otra foto.', "One of the images couldn't be used (" + err!.message + '). Remove it or try another photo.');
  if (s === 400) return L('El servidor no aceptó el mensaje (' + err!.message + '). Escríbelo solo con texto.', "The server didn't accept the message (" + err!.message + '). Use plain text only.');
  if (s === 413) return L('Las imágenes pesan demasiado. Prueba con menos fotos.', 'The images are too large. Try fewer photos.');
  if (s === 429) return L('Demasiadas consultas por ahora. Intenta de nuevo en unos minutos.', 'Too many requests right now. Try again in a few minutes.');
  if (s === 503) return L('El servidor de Revive funciona, pero todavía no tiene Revo IA configurada.', "The Revive server is up, but Revo AI isn't set up on it yet.");
  if (s === 502) return L('Revo IA no pudo responder. Intenta de nuevo.', "Revo AI couldn't answer. Try again.");
  if (c === 'invalid_json') return L('La respuesta llegó incompleta. Intenta de nuevo.', 'The answer came back incomplete. Try again.');
  return L('Algo falló al consultar a Revo IA. Intenta de nuevo.', 'Something went wrong asking Revo AI. Try again.') + (s ? ' (HTTP ' + s + ')' : '');
}

export const limitMsg = (L: Translate) =>
  L(
    'Llegaste al máximo de ' + S.ai.maxCount + ' imágenes. Quita alguna para agregar otra.',
    'You reached the limit of ' + S.ai.maxCount + ' images. Remove one to add another.',
  );

// Photos and videos picked from the phone. A video becomes a few still frames.
export async function addMedia(
  assets: { uri: string; type?: string | null; duration?: number | null; fileName?: string | null }[],
  L: Translate,
) {
  if (!assets.length) return;
  const ai = S.ai;
  ai.err = '';
  for (const file of assets) {
    const room = ai.maxCount - ai.media.length;
    if (room <= 0) {
      ai.err = limitMsg(L);
      break;
    }
    try {
      if (file.type === 'video') {
        ai.status = L('Sacando imágenes del video…', 'Taking still frames from the video…');
        commit();
        const frames = await videoFrames(file.uri, file.duration, Math.min(4, room));
        frames.forEach((f) => ai.media.push({ uri: f.uri, base64: f.base64, mimeType: f.mimeType, kind: 'frame' }));
        if (!frames.length) throw new Error('frames');
      } else {
        const p = await prepareImage(file.uri);
        ai.media.push({ uri: p.uri, base64: p.base64, mimeType: p.mimeType, kind: 'photo' });
      }
    } catch {
      const name = file.fileName || (file.type === 'video' ? L('el video', 'the video') : L('la foto', 'the photo'));
      ai.err = L(
        'No pudimos leer "' + name + '". Prueba con una foto JPG o PNG, o un video MP4 corto.',
        'We couldn\'t read "' + name + '". Try a JPG or PNG photo, or a short MP4 video.',
      );
    }
  }
  ai.status = '';
  ai.obs = null;
  ai.history = [];
  ai.applied = null;
  commit();
}

// A photo taken in the in-app camera ('frame' when it comes from "Record video").
export async function addCameraShot(uri: string, kind: 'photo' | 'frame') {
  const ai = S.ai;
  if (ai.media.length >= ai.maxCount) return false;
  try {
    const p = await prepareImage(uri);
    ai.media.push({ uri: p.uri, base64: p.base64, mimeType: p.mimeType, kind });
  } catch {
    return false;
  }
  ai.obs = null;
  ai.history = [];
  ai.applied = null;
  ai.err = '';
  commit();
  return true;
}

// Step 1: one /api/observe call per image, then the opening question on /api/chat.
export async function aiAnalyze(L: Translate) {
  const ai = S.ai;
  if (ai.busy || !ai.media.length) return;
  ai.busy = true;
  ai.err = '';
  ai.ctl = new AbortController();
  commit();
  const sig = ai.ctl.signal;
  const n = ai.media.length;
  try {
    const results: Observation[] = [];
    for (let i = 0; i < n; i++) {
      ai.status = n > 1 ? L('Mirando la imagen ' + (i + 1) + ' de ' + n, 'Looking at image ' + (i + 1) + ' of ' + n) : L('Mirando la imagen', 'Looking at the image');
      commit();
      results.push(await observe(ai.media[i], sig));
    }
    ai.obs = mergeObs(results);
    ai.history = [];
    ai.applied = null;
    ai.status = L('Pensando qué podría tener', 'Working out what might be wrong');
    commit();
    ai.history = await chat([], aiSeedQuestion(L), sig);
  } catch (e) {
    ai.err = aiErr(e, !ai.obs, L);
  }
  ai.busy = false;
  ai.status = '';
  commit();
}

// Any later question, including retrying the opening one if it failed.
export async function aiAsk(q: string, L: Translate) {
  const ai = S.ai;
  q = String(q || '').trim();
  if (!q || ai.busy) return;
  ai.busy = true;
  ai.err = '';
  ai.ctl = new AbortController();
  commit();
  try {
    ai.history = await chat(ai.history, q, ai.ctl.signal);
    ai.draft = '';
    ai.applied = null;
  } catch (e) {
    ai.err = aiErr(e, false, L);
  }
  ai.busy = false;
  commit();
}

export function aiApply() {
  const reply = lastReply();
  if (!reply) return;
  S.ai.applied = { summary: reply.slice(0, 600) };
  commit();
}

export function aiRemove(i: number) {
  S.ai.media.splice(i, 1);
  S.ai.obs = null;
  S.ai.history = [];
  S.ai.applied = null;
  commit();
}

export function aiStop() {
  S.ai.ctl?.abort();
}

export function aiReset() {
  S.ai.ctl?.abort();
  Object.assign(S.ai, { obs: null, history: [], draft: '', applied: null, busy: false, status: '', err: '' });
  commit();
}
