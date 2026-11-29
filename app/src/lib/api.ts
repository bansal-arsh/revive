// Revive <-> Revive API (the FastAPI server in api/). Port of the website's
// public/revive-api.js, with the same calls and error codes:
//   observe(image)           -> POST /api/observe, one photo per call
//   chat(history, question)  -> POST /api/chat, returns the updated history

// Where the API runs, e.g. "https://revive-api.onrender.com". Set EXPO_PUBLIC_API_URL
// (for example in app/.env). Without it the AI check says it isn't connected, like the website.
export const API_BASE = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');

export type ApiErrorCode = 'not_configured' | 'cancelled' | 'offline' | 'http' | 'invalid_json';
export class ApiError extends Error {
  code: ApiErrorCode;
  status: number;
  constructor(code: ApiErrorCode, status = 0, message?: string) {
    super(message || code);
    this.code = code;
    this.status = status;
  }
}

export type ChatMessage = { role: 'user' | 'assistant'; content: string };
// `unclear`: what the model couldn't make out in the photo (too blurry, out of frame...).
export type Observation = { summary: string; observations: string[]; unclear: string[]; device_guess: string | null };

async function post(path: string, data: unknown, signal?: AbortSignal) {
  if (!API_BASE) throw new ApiError('not_configured');
  let res: Response;
  try {
    res = await fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal,
    });
  } catch (e) {
    throw new ApiError(e instanceof Error && e.name === 'AbortError' ? 'cancelled' : 'offline');
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // not JSON
  }
  if (!res.ok) {
    // The API always answers errors as {"error": "..."}.
    const err = body && typeof (body as { error?: unknown }).error === 'string' ? (body as { error: string }).error : res.statusText;
    throw new ApiError('http', res.status, err);
  }
  if (!body || typeof body !== 'object') throw new ApiError('invalid_json', res.status);
  return body as Record<string, unknown>;
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// The API wants plain base64, without the "data:...;base64," prefix.
export async function observe(image: { base64: string; mimeType: string }, signal?: AbortSignal): Promise<Observation> {
  const mime = IMAGE_TYPES.includes(image.mimeType) ? image.mimeType : 'image/jpeg';
  const b = await post('/api/observe', { image: image.base64, mime_type: mime }, signal);
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((o): o is string => typeof o === 'string') : []);
  return {
    summary: typeof b.summary === 'string' ? b.summary : '',
    observations: strings(b.observations),
    unclear: strings(b.unclear),
    device_guess: typeof b.device_guess === 'string' && b.device_guess ? b.device_guess : null,
  };
}

export async function chat(history: ChatMessage[], question: string, signal?: AbortSignal): Promise<ChatMessage[]> {
  const b = await post('/api/chat', { history, question }, signal);
  if (!Array.isArray(b.history)) throw new ApiError('invalid_json');
  return b.history.filter(
    (m): m is ChatMessage =>
      !!m && (m.role === 'user' || m.role === 'assistant') && typeof (m as ChatMessage).content === 'string',
  );
}

// A hosted server may be asleep; this ping starts waking it before the first photo is sent.
if (API_BASE) fetch(API_BASE + '/health').catch(() => {});
