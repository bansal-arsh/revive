// A stand-in for the real API so the app can be tried before the API exists.
// It follows the proposed diagnosis rules in CLAUDE.md with simple keyword
// matching. It does not look at photos or videos.

import type {
  Cause,
  ChatRequest,
  ChatResponse,
  ObserveRequest,
  ObserveResponse,
} from './types';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Swollen, hot, smoking or wet means stop.
const UNSAFE =
  /\b(swell|swelled|swollen|swelling|bulg\w*|puff\w*|hot|overheat\w*|burn\w*|smok\w*|spark\w*|fire|melt\w*|wet|water|liquid|spill\w*|soaked)\b/i;

const QUESTIONS = [
  'When did this start, and did anything happen just before (a drop, an update, a new charger)?',
  'Does it happen all the time, or only sometimes? For example only while charging, or only in one app.',
  'Does the device turn on and respond at all? Any lights, sounds or vibration?',
];

const MAX_QUESTIONS = QUESTIONS.length; // at most 3 follow-up questions

type Rule = { match: RegExp; cause: Cause; reset?: boolean };

const RULES: Rule[] = [
  {
    match: /\b(charg\w*|battery|dies|drain\w*|percent|%)\b/i,
    cause: {
      title: 'Charging cable, adapter or port',
      reason: 'Charging trouble is most often the cable, the adapter or lint in the port.',
      safeCheck:
        'Try a different cable and adapter you trust. Shine a light into the port and look for lint.',
    },
  },
  {
    match: /\b(battery|dies|drain\w*|shut\w*|turns? off|old)\b/i,
    cause: {
      title: 'Worn battery',
      reason: 'Older batteries hold less charge and can shut the device off under load.',
      safeCheck: 'Look for a battery health page in the settings and note what it says.',
    },
  },
  {
    match: /\b(screen|display|black|flicker\w*|lines?|touch|dim)\b/i,
    cause: {
      title: 'Display or display settings',
      reason: 'A dark or flickering screen can come from brightness settings or the display itself.',
      safeCheck:
        'Raise the brightness and connect an external screen if the device supports one to see if the picture appears there.',
    },
  },
  {
    match: /\b(slow|lag\w*|freez\w*|crash\w*|stuck|hang\w*)\b/i,
    reset: true,
    cause: {
      title: 'Full storage or a misbehaving app',
      reason: 'Very little free space or one faulty app often makes everything slow or freeze.',
      safeCheck:
        'Check free storage in the settings and restart the device. A factory reset is a last resort.',
    },
  },
  {
    match: /\b(sound|audio|speaker|mic\w*|quiet|crackl\w*)\b/i,
    cause: {
      title: 'Audio output setting or blocked speaker',
      reason: 'Sound often goes to a paired Bluetooth device, or the speaker grille is blocked.',
      safeCheck: 'Turn Bluetooth off, test with headphones, and gently clean the grille with a dry soft brush.',
    },
  },
  {
    match: /\b(wifi|wi-fi|internet|bluetooth|connect\w*|signal)\b/i,
    cause: {
      title: 'Network settings',
      reason: 'Saved network settings can go stale after updates or router changes.',
      safeCheck: 'Forget the network and join it again, and test another network if you can.',
    },
  },
  {
    match: /\b(won'?t turn on|not turn on|dead|no power|nothing)\b/i,
    cause: {
      title: 'No power reaching the device',
      reason: 'A fully drained battery or a faulty charger can look like a dead device.',
      safeCheck: 'Charge it for 30 minutes with a known good charger, then hold the power button for 15 seconds.',
    },
  },
];

const FALLBACK: Cause = {
  title: 'Software glitch',
  reason: 'Many problems clear up after a restart or a pending system update.',
  safeCheck: 'Restart the device and install any waiting system updates.',
};

// Answers after a hazard was flagged. Never suggests charging, using or opening the device.
function unsafeFollowUp(text: string): string {
  if (/\b(data|photos?|pictures?|files?|backup|back up|contacts|recover\w*)\b/i.test(text)) {
    return (
      "Please don't charge or power it on to get your data off. If your data syncs to a cloud account, " +
      'it may already be saved there, so check from another device. A repair shop can often recover data ' +
      'safely after the hazard is dealt with.'
    );
  }
  if (/\b(throw|trash|garbage|bin|dispos\w*|recycl\w*|get rid)\b/i.test(text)) {
    return (
      "Don't put it in household trash or recycling, since damaged batteries can start fires there. " +
      'Keep it in a cool place on a non-flammable surface and take it to an e-waste or battery drop-off point.'
    );
  }
  if (/\b(fix\w*|repair\w*|replace\w*|shop|cost|worth)\b/i.test(text)) {
    return (
      'A repair shop can usually replace a damaged battery or dry out a wet device. Tell them what happened ' +
      'so they handle it safely, and bring it unplugged.'
    );
  }
  if (/\b(still|again|now|worse|getting)\b/i.test(text)) {
    return (
      'If it is getting hotter, swelling more, or you see smoke, move away from it and call your local ' +
      'emergency number. Do not try to cool it with water.'
    );
  }
  return (
    'Keep it unplugged, switched off and away from anything flammable until a repair shop has looked at it. ' +
    'What else would you like to know?'
  );
}

export async function mockObserve({ deviceType, media }: ObserveRequest): Promise<ObserveResponse> {
  await wait(700);
  const photos = media.filter((m) => m.kind === 'image').length;
  const videos = media.length - photos;
  const parts = [
    photos ? `${photos} photo${photos > 1 ? 's' : ''}` : '',
    videos ? `${videos} video${videos > 1 ? 's' : ''}` : '',
  ].filter(Boolean);
  return {
    observations: [
      `Demo: received ${parts.join(' and ')} of a ${deviceType}. The demo does not look at the content.`,
    ],
  };
}

export async function mockChat({ messages, observations }: ChatRequest): Promise<ChatResponse> {
  await wait(900);

  const userText = messages
    .filter((m) => m.role === 'user')
    .map((m) => m.text)
    .join(' ');

  // Safety check on every turn.
  const users = messages.filter((m) => m.role === 'user');
  const latest = users[users.length - 1]?.text ?? '';
  const flaggedBefore = users.slice(0, -1).some((m) => UNSAFE.test(m.text));

  // Already flagged: keep the chat open and answer follow-up questions safely.
  if (flaggedBefore) {
    return { status: 'unsafe', causes: [], reply: unsafeFollowUp(latest) };
  }

  if (UNSAFE.test(userText)) {
    return {
      status: 'unsafe',
      causes: [],
      reply:
        'Please stop using the device. Unplug it if you can do so safely and keep it away from anything flammable. ' +
        'A swollen, hot, smoking or wet device can be dangerous. Do not charge it or open it. Take it to a repair shop.',
    };
  }

  const asked = messages.filter((m) => m.role === 'assistant').length;
  const alreadyDone = asked > MAX_QUESTIONS;

  if (alreadyDone) {
    return {
      status: 'done',
      causes: [],
      reply:
        'Thanks. If the checks above did not help, a repair shop can test the parts directly. Is there anything else you noticed?',
    };
  }

  if (asked < MAX_QUESTIONS) {
    return { status: 'asking', causes: [], reply: QUESTIONS[asked] };
  }

  // Questions used up: give causes or say we cannot narrow it down.
  const hits = RULES.filter((r) => r.match.test(userText));
  if (hits.length === 0 && userText.trim().length < 40 && observations.length === 0) {
    return {
      status: 'not_enough_info',
      causes: [],
      reply:
        "I can't narrow it down from what we have. A photo or a short video of the problem would help, or describe exactly what you see.",
    };
  }

  const causes = (hits.length ? hits : [{ match: /./, cause: FALLBACK }])
    .slice(0, 4)
    .map((r) => r.cause);
  const mentionsReset = hits.slice(0, 4).some((r) => r.reset);

  return {
    status: 'done',
    causes,
    reply:
      'Here are the most likely causes, each with a safe check you can do without opening the device.' +
      (mentionsReset ? ' Back up your data before any reset, since a reset erases everything on the device.' : ''),
  };
}
