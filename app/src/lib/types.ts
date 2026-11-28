// Shapes shared by the screens and the API client.
// They follow the /api/observe and /api/chat contract in CLAUDE.md. The JSON
// field names are our proposal until the API is built.

export type DeviceType =
  | 'phone'
  | 'laptop'
  | 'tablet'
  | 'desktop'
  | 'headphones'
  | 'console'
  | 'other';

export type Status = 'asking' | 'done' | 'not_enough_info' | 'unsafe';

export type Role = 'user' | 'assistant';

export type Media = {
  uri: string;
  kind: 'image' | 'video';
  mimeType?: string;
  durationMs?: number | null;
  // Pixel size. For photos, both are multiples of 28 (see lib/image.ts).
  width?: number;
  height?: number;
};

export type Cause = {
  title: string;
  reason: string;
  safeCheck: string;
};

// What the screen keeps for each bubble.
export type Message = {
  id: string;
  role: Role;
  text: string;
  media?: Media[];
  status?: Status;
  causes?: Cause[];
  observations?: string[];
};

// What is sent to the API: text only, media is turned into observations first.
export type HistoryItem = { role: Role; text: string };

export type ObserveRequest = { deviceType: DeviceType; media: Media[] };
export type ObserveResponse = { observations: string[] };

export type ChatRequest = {
  deviceType: DeviceType;
  messages: HistoryItem[];
  observations: string[];
};

export type ChatResponse = {
  reply: string;
  causes: Cause[];
  status: Status;
};
