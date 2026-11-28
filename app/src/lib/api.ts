import { mockChat, mockObserve } from './mock-api';
import type { ChatRequest, ChatResponse, ObserveRequest } from './types';

// Set EXPO_PUBLIC_API_URL (for example in app/.env) to use the real API.
// Without it the app uses the built-in mock so the screens can be tried.
// Only the base URL goes here. AI keys stay in the API, never in the app.
const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

export const usingMock = !API_URL;

export async function observe(req: ObserveRequest): Promise<string[]> {
  if (!API_URL) return (await mockObserve(req)).observations;

  // The file upload method is still undecided (see "Not decided yet" in
  // CLAUDE.md). Once the team picks one, send req.media to
  // `${API_URL}/api/observe` here and return the observations.
  throw new Error('Photo and video upload is not connected to the API yet.');
}

export async function chat(req: ChatRequest): Promise<ChatResponse> {
  if (!API_URL) return mockChat(req);

  const res = await fetch(`${API_URL}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  if (!res.ok) throw new Error(`The server answered ${res.status}.`);
  return (await res.json()) as ChatResponse;
}
