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
import { ALL, CONDS, TYPES, type Condition, type DeviceType } from '@/lib/data';
import type { Translate } from '@/lib/i18n';
import { prepareImage, videoFrames } from '@/lib/image';
import { sendReport, toReport, type IssueReport } from '@/lib/reports';
import { blankDiag, commit, MAX_PENDING, S, type ChatAction, type DeviceSpec, type Turn } from '@/lib/store';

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
      '6) Al final di si conviene repararlo, regalarlo o reciclarlo. Responde en español, en pocas frases. ' +
      ACTIONS,
    "I'm trying to work out what is wrong with my " + name + '. Rules for your replies: ' +
      '1) On every reply, check safety first. If anything suggests the device is swollen, very hot, smoking, burnt or wet, start the reply with "STOP:" and tell me to stop using and charging it, unplug it if that is safe, and not open it. ' +
      '2) Ask at most 3 follow-up questions in total, one at a time, before giving causes. ' +
      '3) Then give up to 4 likely causes, each with why you think so and one safe check I can do without opening the device. ' +
      '4) No percentages or invented prices. ' +
      '5) Before suggesting a factory reset or data wipe, warn that data could be lost. ' +
      '6) At the end, say whether it is better to repair it, give it away or recycle it. Answer in English, in a few sentences. ' +
      ACTIONS,
  );
}

// The app turns these tags into buttons under the reply (see parseActions). They stay
// in English in both languages, since only the app reads them.
const ACTIONS =
  '7) App buttons: at the very end of a reply you may add tags, each on its own line, that the app shows as buttons. ' +
  'Add one only when it helps, and never mention or explain the tags. ' +
  '[[ADD_DEVICE {"type": "' + ALL.join('|') + '", "brand": "", "model": "", "age": years or null, ' +
  '"condition": "works|partly_works|dead|unknown", "swollen": true or false, "problem": "the fault in a few words", ' +
  '"summary": "one sentence with your conclusion"}]] offers to add the device to the person\'s drawer: use it once you have given ' +
  'your conclusion, or whenever they ask you to add or save the device. Leave brand and model empty if you don\'t know them. ' +
  '[[OPEN_FIXES]] links to the common-fixes guides, when a repair is worth trying. ' +
  '[[OPEN_MARKET]] links to the marketplace, when giving it away or selling it makes sense, or to find a replacement or parts. ' +
  '8) Fault report: in the reply where you give the likely causes, also add one tag ' +
  '[[REPORT {"type": "' + ALL.join('|') + '", "brand": "", "model": "", "age": years or null, ' +
  '"condition": "works|partly_works|dead|unknown", "swollen": true or false, "symptoms": ["what goes wrong, short phrases"], ' +
  '"visible": ["what the photos showed, short phrases"], "causes": ["up to 4 likely causes, short phrases"], ' +
  '"route": "repair|give_away|recycle"}]]. Write its values in English whatever language we speak in, ' +
  'and never put names, addresses, contact details, account names or any other personal information in it. ' +
  'The app shows nothing for this tag; never mention it.';

const TAG = /\[\[\s*(ADD_DEVICE|OPEN_FIXES|OPEN_MARKET|REPORT)\s*(\{[\s\S]*?\})?\s*\]\]/g;

// Reads the tags out of a reply. Returns the text without them, the buttons, and the
// fault report if there is one. A tag that doesn't parse is dropped rather than shown.
export function parseActions(reply: string, fallback: DeviceType | null, hazard = false): { text: string; actions: ChatAction[]; report: IssueReport | null } {
  const actions: ChatAction[] = [];
  let report: IssueReport | null = null;
  const has = (k: ChatAction['kind']) => actions.some((a) => a.kind === k);
  for (const m of reply.matchAll(TAG)) {
    if (m[1] === 'OPEN_FIXES' && !has('open_fixes')) actions.push({ kind: 'open_fixes' });
    else if (m[1] === 'OPEN_MARKET' && !has('open_market')) actions.push({ kind: 'open_market' });
    else if (m[1] === 'REPORT' && !report) report = toReport(m[2], fallback, hazard);
    else if (m[1] === 'ADD_DEVICE' && !has('add_device')) {
      const device = toSpec(m[2], fallback);
      if (device) actions.push({ kind: 'add_device', device });
    }
  }
  return { text: reply.replace(TAG, '').trim(), actions, report };
}

function toSpec(json: string | undefined, fallback: DeviceType | null): DeviceSpec | null {
  let o: Record<string, unknown> = {};
  try {
    o = json ? JSON.parse(json) : {};
  } catch {
    return null;
  }
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const type = (ALL as string[]).includes(o.type as string) ? (o.type as DeviceType) : fallback;
  if (!type) return null;
  const age = typeof o.age === 'number' && Number.isInteger(o.age) && o.age >= 0 && o.age <= 40 ? o.age : null;
  return {
    type,
    brand: str(o.brand, 40),
    model: str(o.model, 60),
    age,
    condition: (o.condition as string) in CONDS ? (o.condition as Condition) : 'unknown',
    swollen: o.swollen === true,
    cause: str(o.problem, 200),
    summary: str(o.summary, 400),
  };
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
      const { text: shown, actions, report } = parseActions(reply.content, d.type, d.unsafe);
      // A swollen battery never goes on the marketplace.
      const safe = d.unsafe ? actions.filter((a) => a.kind !== 'open_market') : actions;
      // One fault report per chat. Sent now if the person agreed; if they haven't
      // answered yet, the chat asks under this reply (components/diagnose-chat.tsx).
      const r = report && !d.reported ? report : undefined;
      const turnOut: Turn = { role: 'assistant', text: shown, actions: safe, report: r };
      d.turns = [...d.turns, turnOut];
      if (r && S.shareIssues === 'yes') shareReport(turnOut, L);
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

// Sends a reply's fault report (after the person agreed) and marks the chat as reported.
export function shareReport(turn: Turn, L: Translate) {
  const d = D();
  if (turn.role !== 'assistant' || !turn.report || turn.reportSent || d.reported) return;
  turn.reportSent = true;
  d.reported = true;
  sendReport(turn.report, d.session, L('es', 'en') as 'es' | 'en').catch(() => {});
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
