// Messages: rules shared by the send-message function and the site (founder request, Dec 9, 2026: a premium
// inbox with emoji, reactions, replies, edits). No imports, so the site bundles it as is.

/** Longest message, same as before. */
export const MESSAGE_MAX = 2000;
/** People can fix a message for 15 minutes after sending it (WhatsApp-style). Deleting has no limit. */
export const EDIT_WINDOW_MS = 15 * 60_000;
/** Messages closer together than this, from the same person, sit in one group. */
export const GROUP_GAP_MS = 5 * 60_000;

/** The reactions offered first, under every message. */
export const QUICK_REACTIONS = ['❤️', '👍', '🙏', '😊', '😂', '😮', '😢', '🎉'] as const;

/** The emoji picker: each emoji with the words it is found by. Reactions accept these and nothing else. */
export const EMOJI_GROUPS: { id: string; label: string; emojis: [string, string][] }[] = [
  { id: 'smileys', label: 'Smileys', emojis: [
    ['😀', 'grin happy smile'], ['😃', 'smile happy joy'], ['😄', 'smile laugh happy'], ['😁', 'grin beam'], ['😆', 'laugh squint'],
    ['😅', 'sweat relief laugh'], ['😂', 'laugh tears joy lol'], ['🤣', 'rofl laugh floor'], ['😊', 'blush smile happy'], ['😇', 'angel halo innocent'],
    ['🙂', 'slight smile'], ['😉', 'wink'], ['😌', 'relieved calm'], ['😍', 'love heart eyes'], ['🥰', 'love hearts adore'],
    ['😘', 'kiss love'], ['😋', 'yum tasty'], ['😎', 'cool sunglasses'], ['🤩', 'star struck wow'], ['🥳', 'party celebrate'],
    ['🤗', 'hug hugging'], ['🤔', 'thinking hmm'], ['🤭', 'oops giggle'], ['🫡', 'salute respect'], ['😐', 'neutral'],
    ['😶', 'speechless'], ['🙄', 'eye roll'], ['😏', 'smirk'], ['😮', 'wow surprised open mouth'], ['😯', 'hushed surprised'],
    ['😲', 'astonished shocked'], ['🥺', 'pleading please'], ['😢', 'cry sad tear'], ['😭', 'sob crying'], ['😤', 'determined'],
    ['😩', 'weary tired'], ['😴', 'sleep tired'], ['🤒', 'sick ill thermometer'], ['🤕', 'hurt injured'], ['😷', 'mask sick'],
    ['🥹', 'grateful tears touched'], ['😬', 'grimace awkward'], ['🙃', 'upside down silly'], ['😔', 'pensive sad'], ['😕', 'confused'],
  ] },
  { id: 'people', label: 'Gestures', emojis: [
    ['👍', 'thumbs up yes like ok'], ['👎', 'thumbs down no'], ['👏', 'clap applause bravo'], ['🙌', 'raise hands hooray'], ['🙏', 'pray thanks please grateful'],
    ['🤝', 'handshake deal agree'], ['👋', 'wave hello hi bye'], ['✌️', 'peace victory'], ['🤞', 'fingers crossed luck hope'], ['👌', 'ok perfect'],
    ['💪', 'strong muscle strength'], ['🫂', 'hug people support'], ['🤲', 'palms together giving'], ['☝️', 'point up one'], ['👉', 'point right'],
    ['👀', 'eyes look'], ['👨‍👩‍👧', 'family'], ['👨‍👩‍👧‍👦', 'family kids'], ['👶', 'baby'],
    ['🧒', 'child kid'], ['👵', 'grandma elder'], ['👴', 'grandpa elder'], ['🧑‍⚕️', 'doctor nurse health'], ['🧑‍🍳', 'cook chef'],
  ] },
  { id: 'hearts', label: 'Hearts', emojis: [
    ['❤️', 'heart love red'], ['💚', 'green heart'], ['💙', 'blue heart'], ['💛', 'yellow heart'], ['💜', 'purple heart'],
    ['🤍', 'white heart'], ['🖤', 'black heart'], ['🤎', 'brown heart'], ['💖', 'sparkling heart'], ['💗', 'growing heart'],
    ['💓', 'beating heart'], ['💕', 'two hearts'], ['💞', 'revolving hearts'], ['💝', 'heart gift'], ['❣️', 'heart exclamation'],
    ['💔', 'broken heart sad'], ['❤️‍🩹', 'mending heart healing'], ['💌', 'love letter'], ['💐', 'bouquet flowers'], ['🌹', 'rose flower'],
  ] },
  { id: 'celebrate', label: 'Celebrate', emojis: [
    ['🎉', 'party tada celebrate'], ['🎊', 'confetti celebrate'], ['🥂', 'cheers toast'], ['🎁', 'gift present'], ['🎈', 'balloon party'],
    ['🎂', 'birthday cake'], ['🏆', 'trophy win'], ['🥇', 'gold medal first'], ['⭐', 'star'], ['🌟', 'glowing star'],
    ['✨', 'sparkles new'], ['🔥', 'fire hot lit'], ['💯', 'hundred perfect'], ['🫶', 'heart hands thanks'], ['🎄', 'christmas tree holiday'],
    ['🕎', 'menorah hanukkah'], ['🦃', 'turkey thanksgiving'], ['🎆', 'fireworks'], ['🌈', 'rainbow hope'], ['☀️', 'sun sunny'],
  ] },
  { id: 'food', label: 'Food & home', emojis: [
    ['🍎', 'apple fruit'], ['🍞', 'bread'], ['🥛', 'milk'], ['🥚', 'egg'], ['🧀', 'cheese'],
    ['🍗', 'chicken'], ['🍕', 'pizza'], ['🍲', 'stew soup meal'], ['🥗', 'salad'], ['🍝', 'pasta spaghetti'],
    ['🥕', 'carrot vegetable'], ['🍌', 'banana'], ['🥫', 'canned food'], ['🍼', 'baby bottle formula'], ['☕', 'coffee tea'],
    ['🛒', 'cart groceries shopping'], ['🛍️', 'shopping bags'], ['🏠', 'home house'], ['🛏️', 'bed'], ['🧺', 'laundry basket'],
    ['🧴', 'lotion soap'], ['🧻', 'toilet paper'], ['🧼', 'soap clean'], ['💊', 'medicine pill pharmacy'], ['🩹', 'bandage first aid'],
  ] },
  { id: 'travel', label: 'Travel & things', emojis: [
    ['🚗', 'car'], ['🚌', 'bus'], ['✈️', 'plane flight travel'], ['⛽', 'gas fuel'], ['🚆', 'train'],
    ['🏥', 'hospital'], ['🏫', 'school'], ['⛪', 'church'], ['🕌', 'mosque'], ['🛕', 'temple'],
    ['📚', 'books school'], ['✏️', 'pencil write'], ['📱', 'phone'], ['💻', 'laptop computer'], ['📸', 'camera photo'],
    ['💡', 'idea light bulb'], ['📦', 'package box delivery'], ['📅', 'calendar date'], ['⏰', 'alarm clock time'], ['🔑', 'key'],
  ] },
  { id: 'symbols', label: 'Symbols', emojis: [
    ['✅', 'check done yes'], ['☑️', 'checkbox'], ['✔️', 'check mark'], ['❌', 'cross no'], ['❓', 'question'],
    ['❗', 'exclamation important'], ['⚠️', 'warning'], ['➡️', 'right arrow'], ['⬅️', 'left arrow'], ['🔁', 'repeat again'],
    ['🆕', 'new'], ['🆗', 'ok'], ['💬', 'speech chat message'], ['📍', 'pin location'], ['🕊️', 'dove peace'],
    ['🌱', 'seedling grow'], ['🍀', 'clover luck'], ['🌻', 'sunflower'], ['🌎', 'earth world americas'], ['♻️', 'recycle'],
  ] },
];

const ALL = new Set(EMOJI_GROUPS.flatMap((g) => g.emojis.map(([e]) => e)));
for (const e of QUICK_REACTIONS) ALL.add(e);

/** Whether this is one of the reactions the site offers (the server refuses anything else). */
export function isAllowedReaction(emoji: unknown): emoji is string {
  return typeof emoji === 'string' && ALL.has(emoji);
}

/** Whether a message sent at `createdAt` can still be edited at `now` (milliseconds). */
export function canEditAt(createdAt: string, now: number): boolean {
  const t = Date.parse(createdAt);
  return Number.isFinite(t) && now - t <= EDIT_WINDOW_MS;
}
