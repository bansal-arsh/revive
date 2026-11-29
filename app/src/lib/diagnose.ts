// "Diagnose with AI" on My Drawer (components/diagnose-chat.tsx): talk through what is wrong with a device, with photos or a
// short video, like the app's first chat screen. Same API calls as the device
// form's AI check (lib/ai.ts): each photo goes to /api/observe, then the
// conversation runs on /api/chat.
//
// `turns` is what the screen shows. `history` is what the API keeps; its first
// message carries the device type and the diagnosis rules (CLAUDE.md) on top of
// what the person typed, so the screen shows their words, not the rules.
import { aiErr, mergeObs, obsText } from '@/lib/ai';
import { chat, observe, type Observation } from '@/lib/api';
import { TYPES, type DeviceType } from '@/lib/data';
import type { Translate } from '@/lib/i18n';
import { prepareImage, videoFrames } from '@/lib/image';
import { blankDiag, commit, MAX_PENDING, S, type Turn } from '@/lib/store';

const D = () => S.diag;

// The diagnosis rules from CLAUDE.md, sent once at the start of the conversation.
function rules(type: DeviceType, L: Translate) {
  const name = L(TYPES[type][0], TYPES[type][1]).toLowerCase();
  return L(
    'Estoy tratando de entender qué le pasa a mi ' + name + '. Reglas para tus respuestas: ' +
      '1) En cada respuesta revisa primero la seguridad. Si algo indica que el aparato está hinchado, muy caliente, echando humo, quemado o mojado, empieza la respuesta con "ALTO:" y dime que deje de usarlo y cargarlo, que lo desenchufe si es seguro y que no lo abra. ' +
      '2) Haz como máximo 3 preguntas de seguimiento en total, una a la vez, antes de dar las causas. ' +
      '3) Luego da hasta 4 causas probables, cada una con por qué lo crees y una revisión segura que pueda hacer sin abrir el aparato. ' +
      '4) Sin porcentajes ni precios inventados. ' +
      '5) Antes de sugerir un reinicio de fábrica o borrar datos, avisa que se pueden perder los datos. ' +
      '6) Al final di si conviene repararlo, regalarlo o reciclarlo. Responde en español, en pocas frases.',
    "I'm trying to work out what is wrong with my " + name + '. Rules for your replies: ' +
      '1) On every reply, check safety first. If anything suggests the device is swollen, very hot, smoking, burnt or wet, start the reply with "STOP:" and tell me to stop using and charging it, unplug it if that is safe, and not open it. ' +
      '2) Ask at most 3 follow-up questions in total, one at a time, before giving causes. ' +
      '3) Then give up to 4 likely causes, each with why you think so and one safe check I can do without opening the device. ' +
      '4) No percentages or invented prices. ' +
      '5) Before suggesting a factory reset or data wipe, warn that data could be lost. ' +
      '6) At the end, say whether it is better to repair it, give it away or recycle it. Answer in English, in a few sentences.',
  );
}

function question(text: string, obs: Observation | null, first: boolean, L: Translate) {
  const d = D();
  return [
    first ? rules(d.type || 'other', L) : '',
    text ? (first ? L('Lo que pasa: ', 'What is happening: ') : '') + text : L('(Mandé fotos sin mensaje.)', '(I sent photos without a message.)'),
    obs ? L('Lo que se ve en las fotos: ', 'What the photos show: ') + obsText(obs, L) : '',
  ]
    .filter(Boolean)
    .join('\n');
}

// The model is told to start with "ALTO:" / "STOP:". The person's own words also count,
// so the warning shows even before the model answers.
const HAZARD = /hinchad|inflad|humo|quemad|se calienta|muy caliente|mojad|agua|líquido|swell|swollen|bulg|smok|burn|overheat|very hot|wet|water|liquid|spill/i;
const flagged = (reply: string) => /^\s*(alto|stop)\s*:/i.test(reply);
export const stripFlag = (reply: string) => reply.replace(/^\s*(alto|stop)\s*:\s*/i, '');

export function setType(t: DeviceType) {
  D().type = t;
  commit();
}

export async function addPicked(
  assets: { uri: string; type?: string | null; duration?: number | null; fileName?: string | null }[],
  L: Translate,
) {
  const d = D();
  d.err = '';
  for (const file of assets) {
    const room = MAX_PENDING - d.pending.length;
    if (room <= 0) break;
    try {
      if (file.type === 'video') {
        d.status = L('Sacando imágenes del video…', 'Taking still frames from the video…');
        commit();
        const frames = await videoFrames(file.uri, file.duration, room);
        if (!frames.length) throw new Error('frames');
        frames.forEach((f) => d.pending.push({ uri: f.uri, base64: f.base64, mimeType: f.mimeType, kind: 'frame' }));
      } else {
        const p = await prepareImage(file.uri);
        d.pending.push({ uri: p.uri, base64: p.base64, mimeType: p.mimeType, kind: 'photo' });
      }
    } catch {
      const name = file.fileName || (file.type === 'video' ? L('el video', 'the video') : L('la foto', 'the photo'));
      d.err = L(
        'No pudimos leer "' + name + '". Prueba con una foto JPG o PNG, o un video MP4 corto.',
        'We couldn\'t read "' + name + '". Try a JPG or PNG photo, or a short MP4 video.',
      );
    }
  }
  d.status = '';
  commit();
}

export async function addShot(uri: string, kind: 'photo' | 'frame') {
  const d = D();
  if (d.pending.length >= MAX_PENDING) return false;
  try {
    const p = await prepareImage(uri);
    d.pending.push({ uri: p.uri, base64: p.base64, mimeType: p.mimeType, kind });
  } catch {
    return false;
  }
  d.err = '';
  commit();
  return true;
}

export function removePending(i: number) {
  D().pending.splice(i, 1);
  commit();
}

// One message: describe any photos, then ask /api/chat. If it fails, the message goes
// back in the box with its photos, so sending again retries it.
export async function send(L: Translate) {
  const d = D();
  const text = d.draft.trim();
  const media = d.pending;
  if (d.busy || !d.type || (!text && !media.length) || (media.length && !d.consent)) return;

  const turn: Turn = { role: 'user', text, images: media.map((m) => m.uri), obs: null };
  const turnsBefore = d.turns;
  d.turns = [...d.turns, turn];
  d.draft = '';
  d.pending = [];
  d.busy = true;
  d.err = '';
  d.ctl = new AbortController();
  if (HAZARD.test(text)) d.unsafe = true;
  commit();

  const sig = d.ctl.signal;
  let imageStep = media.length > 0;
  try {
    if (media.length) {
      const results: Observation[] = [];
      for (let i = 0; i < media.length; i++) {
        d.status =
          media.length > 1
            ? L('Mirando la imagen ' + (i + 1) + ' de ' + media.length, 'Looking at image ' + (i + 1) + ' of ' + media.length)
            : L('Mirando la imagen', 'Looking at the image');
        commit();
        results.push(await observe(media[i], sig));
      }
      turn.obs = mergeObs(results);
    }
    imageStep = false;
    d.status = L('Pensando', 'Thinking');
    commit();
    d.history = await chat(d.history, question(text, turn.obs, d.history.length === 0, L), sig);
    const reply = d.history[d.history.length - 1];
    if (reply?.role === 'assistant') {
      if (flagged(reply.content)) d.unsafe = true;
      d.turns = [...d.turns, { role: 'assistant', text: reply.content }];
    }
  } catch (e) {
    d.err = aiErr(e, imageStep, L);
    d.turns = turnsBefore;
    d.draft = text;
    d.pending = media;
  }
  d.busy = false;
  d.status = '';
  d.ctl = null;
  commit();
}

export function stop() {
  D().ctl?.abort();
}

export function startOver() {
  const d = D();
  d.ctl?.abort();
  // Keep the device type and the photo consent; clear the conversation.
  S.diag = { ...blankDiag(), type: d.type, consent: d.consent };
  commit();
}
