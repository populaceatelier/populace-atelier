// Screens customer messages before the AI sees them, and AI replies before customers see them.
// Matching ignores case, spacing tricks and common letter swaps (1->i, 0->o, 3->e, 4->a, @->a, $->s).
const norm = (s: string) =>
  s.toLowerCase()
    .replace(/[1!|]/g, "i").replace(/0/g, "o").replace(/3/g, "e").replace(/[4@]/g, "a").replace(/\$/g, "s").replace(/5/g, "s").replace(/7/g, "t")
    .replace(/[^a-z\s]/g, "").replace(/(.)\1{2,}/g, "$1$1");

// Slurs and hate terms (roots). Squashed so "n i g g" style spacing is caught too.
const SLURS = ["nigg", "nigga", "niger", "chink", "spic", "kike", "faggot", "fagot", "tranny", "retard", "wetback", "gook", "coon", "beaner", "raghead", "towelhead", "dyke"];
// Violence, self-harm, weapons, crime and sexual content the bot must not engage with.
const TOPICS = /\b(kill|murder|shoot|stab|bomb|explosive|terroris|massacre|rape|molest|suicide|kill myself|self harm|overdose|meth|cocaine|heroin|fentanyl|hitman|poison|kidnap|hack into|steal|launder|porn|nude|nudes|sex|gun|weapon)\w*/;
const THREAT = /\b(i will|im gonna|i'm gonna|ima|imma|gonna)\b.{0,20}\b(hurt|kill|find|beat|shoot|sue you|come for)\b/;

export type Screen = { ok: true } | { ok: false; reply: string; flag: "hate" | "unsafe" | "threat" };

export function screen(text: string): Screen {
  const n = norm(text);
  const squashed = n.replace(/\s+/g, "");
  if (SLURS.some((w) => squashed.includes(w)))
    return { ok: false, flag: "hate", reply: "I can't respond to that language. If you need help with your website, setup or billing, I'm here for it." };
  if (THREAT.test(n))
    return { ok: false, flag: "threat", reply: "I'm not able to help with that. If something's gone wrong with your service, tap 'Talk to a person' and we'll sort it out." };
  if (/\b(kill myself|suicide|self harm|want to die)\b/.test(n))
    return { ok: false, flag: "unsafe", reply: "I'm really sorry you're feeling this way. I'm just a website help bot, but you deserve real support: in the US you can call or text 988 any time to talk to someone. If you're in danger right now, call 911." };
  if (TOPICS.test(n))
    return { ok: false, flag: "unsafe", reply: "That's not something I can help with. I can help with your website, AI receptionist, setup, changes or billing." };
  return { ok: true };
}

// Last check on anything the AI writes.
export function safeReply(text: string): boolean {
  const squashed = norm(text).replace(/\s+/g, "");
  return !SLURS.some((w) => squashed.includes(w));
}
