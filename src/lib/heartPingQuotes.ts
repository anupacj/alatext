/**
 * 100 warm, sweet variations for persistent in-chat heart ping messages.
 * Chosen once at send time so both sender and receiver always see the exact same phrase.
 */
export const HEART_PING_PHRASES: readonly string[] = [
  "was thinking of you",
  "is thinking about you",
  "is reminiscing about you",
  "sent a little thought your way",
  "paused for a moment to think of you",
  "is missing you a little extra",
  "sent a quiet heartbeat",
  "had you on their mind",
  "is daydreaming about you",
  "sent a warm thought",
  "wished you were right here",
  "is smiling thinking of you",
  "sent a soft little ping",
  "just wanted you to know you're on their mind",
  "is thinking of your smile",
  "sent a gentle reminder of love",
  "was just picturing you",
  "is feeling close to you right now",
  "sent a pocketful of warmth",
  "is missing your voice",
  "had a sweet thought about you",
  "is thinking of your laugh",
  "sent a little spark your way",
  "is holding you in their thoughts",
  "just thought of you out of nowhere",
  "is missing your company",
  "sent a quiet little hug",
  "is wishing they could see you right now",
  "had you cross their mind",
  "is thinking of your eyes",
  "sent a warm little heartbeat",
  "is feeling grateful for you",
  "just wanted to check in on your heart",
  "is missing your warmth",
  "sent a soft thought across the screen",
  "was just remembering a moment with you",
  "is thinking about how lucky they are",
  "sent a tiny piece of their day to you",
  "is missing your hands in theirs",
  "had a random wave of missing you",
  "is thinking about your next hug",
  "sent a quiet \"i'm here\" to your heart",
  "is smiling at the thought of you",
  "was just wishing you a soft moment",
  "is thinking of you between everything else",
  "sent a warm pulse your way",
  "is missing you more than usual",
  "had you lingering in their thoughts",
  "is thinking of how sweet you are",
  "sent a little glow to your screen",
  "was just thinking about your voice",
  "is keeping you close in mind",
  "sent a gentle heartbeat",
  "is missing the sound of your laugh",
  "just thought \"i miss them\"",
  "is thinking about the next time you meet",
  "sent a soft wave of affection",
  "was daydreaming about being with you",
  "is thinking of you right this second",
  "sent a quiet little \"hey\" to your heart",
  "is missing your presence",
  "had a soft memory of you pop up",
  "is thinking of how much you mean to them",
  "sent a warm little tap on your heart",
  "is wishing they were next to you",
  "was just thinking of your cute habits",
  "is missing you quietly",
  "sent a little piece of comfort your way",
  "is thinking about your last conversation",
  "had you as their favorite thought today",
  "is missing your smile right now",
  "sent a tiny heart across the miles",
  "is thinking of how good it feels with you",
  "was just picturing your face",
  "is sending you calm, warm energy",
  "is missing your little jokes",
  "sent a soft reminder that you're loved",
  "is thinking of you in the middle of the day",
  "had a sudden urge to ping your heart",
  "is missing your head on their shoulder",
  "sent a quiet spark of love",
  "is thinking of you and hoping you're okay",
  "was just thinking how nice you are to miss",
  "is keeping a spot for you in their thoughts",
  "sent a gentle, warm feeling your way",
  "is missing your late-night talks",
  "just wanted to say hi to your heart",
  "is thinking of every little thing about you",
  "sent a soft, rosy heartbeat",
  "is missing you right now",
  "had your name running through their mind",
  "is thinking about how safe you feel",
  "sent a sweet little thought",
  "is wishing you a gentle moment",
  "was just thinking \"wish you were here\"",
  "is missing your silly side",
  "sent a warm little glow",
  "is thinking of you with a soft smile",
  "had their heart wander straight to you",
  "is thinking of you, always",
];

export const HEART_PING_PREFIX = "💗 ";

export function pickHeartPingPhrase(): string {
  const idx = Math.floor(Math.random() * HEART_PING_PHRASES.length);
  return HEART_PING_PHRASES[idx] || HEART_PING_PHRASES[0];
}

export function isHeartPingSystemContent(text?: string | null): boolean {
  if (!text) return false;
  return text.startsWith(HEART_PING_PREFIX) || text.toLowerCase().includes("sent a heart ping");
}

export function stripHeartPingPrefix(text: string): string {
  if (text.startsWith(HEART_PING_PREFIX)) {
    return text.slice(HEART_PING_PREFIX.length);
  }
  return text;
}

/**
 * Formats a timestamp as `h.mm` (e.g. `6.30`, `11.05`) for heart ping pills.
 */
export function formatHeartPingTime(ts: number): string {
  const d = new Date(ts || Date.now());
  const hours12 = d.getHours() % 12 || 12;
  const mins = String(d.getMinutes()).padStart(2, "0");
  return `${hours12}.${mins}`;
}
