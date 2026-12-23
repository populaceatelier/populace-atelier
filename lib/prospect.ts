import { supabase } from "./data";
import { category } from "./blueprints";
import { buildFromPlace, placeDetails, placesReady } from "./places";
import { siteUrl } from "./email";

// The prospecting engine behind Admin → Prospects. Three jobs, each with its own switch:
//  1) Website finder: businesses with NO website → builds their six designs automatically.
//  2) Receptionist finder: appointment businesses that HAVE a website → finds a contact email on their site.
//  3) Email drafter: writes a short, honest first email (or a call script when there's no email) for you to review and send.
// Runs once a day by itself (Vercel Cron) when switched on, and any time you press "Run now".

export type Settings = {
  enabled: boolean; find_websites: boolean; find_receptionist: boolean; draft_emails: boolean;
  city: string; nearby: string[]; trades: string[]; per_run: number; per_day: number; cursor: number;
  last_run: string | null; last_report: Report | null;
};
export type Report = { searched: string[]; found: number; built: number; emails: number; drafts: number; skipped: number; note?: string };

// Quality rules: only businesses worth pitching. Real photos and real reviews make the six designs look great.
export const RULES = { minPhotos: 3, minReviews: 8, minReviewsNoSite: 5, minRating: 3.8, receptionistShare: 0.3, pages: 3 };
// Website leads come first. Receptionist-only leads (they already have a real website) fill at most ~30% of a run.
// A "website" that's really just a social or booking page counts as NO website: they need a real one.
const NOT_A_SITE = /(^|\.)(facebook|fb|instagram|linktr|linktree|tiktok|twitter|x|yelp|booksy|vagaro|styleseat|schedulicity|fresha|glossgenius|square|squareup|setmore|acuityscheduling|mindbodyonline|nextdoor|google|business\.site|g\.page|toasttab|doordash|ubereats|grubhub|order\.online)\.|business\.site|g\.page|square\.site/i;
// Free website-builder addresses (no domain of their own) count as "no real website" too: they're website leads.
const FREE_SITE = /\.(wixsite\.com|godaddysites\.com|square\.site|weebly\.com|carrd\.co|mystrikingly\.com|strikingly\.com|webflow\.io|jimdosite\.com|jimdofree\.com|yolasite\.com|site123\.me|ueniweb\.com|wordpress\.com|blogspot\.com|business\.site|myshopify\.com|simplesite\.com|webnode\.page|wix\.com)$|^sites\.google\.com$/i;
export const realWebsite = (u?: string) => { if (!u) return false; try { const h = new URL(u).hostname; return !NOT_A_SITE.test(h) && !FREE_SITE.test(h); } catch { return false; } };

export const DEFAULT_TRADES = ["barbershop", "hair salon", "nail salon", "auto repair shop", "pet grooming", "massage spa", "tattoo shop", "dentist", "restaurant"];
const APPOINTMENT = /barber|salon|nail|spa|massage|groom|tattoo|dent|auto|mechanic|tire|detail|clinic|chiro|physio|lash|brow|wax|fitness|yoga|pilates|vet|restaurant/i;
const SEARCH_FIELDS = ["places.id", "places.displayName", "places.formattedAddress", "places.nationalPhoneNumber", "places.websiteUri", "places.rating",
  "places.userRatingCount", "places.primaryTypeDisplayName", "places.businessStatus", "places.googleMapsUri", "places.photos"].join(",");

export async function getSettings(): Promise<Settings> {
  const db = supabase();
  const base: Settings = { enabled: false, find_websites: true, find_receptionist: true, draft_emails: true, city: "", nearby: [], trades: DEFAULT_TRADES, per_run: 15, per_day: 60, cursor: 0, last_run: null, last_report: null };
  if (!db) return base;
  const { data } = await db.from("prospect_settings").select("*").eq("id", 1).maybeSingle();
  return data ? { ...base, ...data, nearby: data.nearby || [], trades: data.trades?.length ? data.trades : DEFAULT_TRADES } : base;
}

export async function saveSettings(s: Partial<Settings>) {
  const db = supabase(); if (!db) return { error: "Database not connected" };
  const clean: Record<string, unknown> = { id: 1, updated_at: new Date().toISOString() };
  for (const k of ["enabled", "find_websites", "find_receptionist", "draft_emails"] as const) if (typeof s[k] === "boolean") clean[k] = s[k];
  if (typeof s.city === "string") clean.city = s.city.trim().slice(0, 80);
  if (Array.isArray(s.nearby)) clean.nearby = s.nearby.map((x) => String(x).trim().slice(0, 80)).filter(Boolean).slice(0, 15);
  if (Array.isArray(s.trades)) clean.trades = s.trades.map((x) => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, 20);
  if (typeof s.per_run === "number") clean.per_run = Math.max(1, Math.min(40, Math.round(s.per_run)));
  if (typeof s.per_day === "number") clean.per_day = Math.max(1, Math.min(500, Math.round(s.per_day)));
  const { error } = await db.from("prospect_settings").upsert(clean);
  return error ? { error: error.message } : { ok: true };
}

type Hit = { photos?: unknown[]; id: string; displayName?: { text: string }; formattedAddress?: string; nationalPhoneNumber?: string; websiteUri?: string; rating?: number; userRatingCount?: number; primaryTypeDisplayName?: { text: string }; businessStatus?: string; googleMapsUri?: string };

// Up to 3 pages (60 businesses) per search: smaller shops without websites are usually further down the list.
let capHit = false;
type Rect = { low: { latitude: number; longitude: number }; high: { latitude: number; longitude: number } };
// Google search requests allowed per day (each page of 20 = 1). ~160/day stays inside Google's free monthly amount.
const SEARCH_CAP = () => Math.max(20, parseInt(process.env.PROSPECT_SEARCH_CAP || "160", 10) || 160);
async function useSearch(): Promise<boolean> {
  const db = supabase(); if (!db) return true;
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }); const job = `places_searches:${day}`;
  const { data } = await db.from("job_runs").select("detail").eq("job", job).maybeSingle();
  const n = parseInt(data?.detail || "0", 10) || 0;
  if (n >= SEARCH_CAP()) return false;
  await db.from("job_runs").upsert({ job, ran_at: new Date().toISOString(), ok: true, detail: String(n + 1) });
  return true;
}
async function search(query: string, pages = RULES.pages, rect?: Rect): Promise<Hit[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY; if (!key) return [];
  const out: Hit[] = []; let token = "";
  for (let p = 0; p < pages; p++) {
    if (!(await useSearch())) { capHit = true; break; }
    const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST", headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": SEARCH_FIELDS + ",nextPageToken" },
      body: JSON.stringify({ textQuery: query, pageSize: 20, languageCode: "en", ...(rect ? { locationRestriction: { rectangle: rect } } : {}), ...(token ? { pageToken: token } : {}) }), cache: "no-store",
    }).catch(() => null);
    if (!r?.ok) { console.error("prospect search failed", r?.status, await r?.text().catch(() => "")); break; }
    const j = await r.json().catch(() => ({}));
    out.push(...(j.places || []).filter((x: Hit) => x.businessStatus !== "CLOSED_PERMANENTLY" && x.displayName?.text));
    token = j.nextPageToken || ""; if (!token) break;
  }
  return out;
}

// Splits a city into a 3x3 grid so each search reaches different (often smaller) shops, not the same top 60.
// The city's outline is looked up once and saved.
const GRID = 3;
async function cityTiles(city: string): Promise<Rect[]> {
  const db = supabase(); const job = `tiles:${city.toLowerCase().slice(0, 80)}`;
  const { data } = db ? await db.from("job_runs").select("detail").eq("job", job).maybeSingle() : { data: null };
  let vp: Rect | null = null;
  try { vp = data?.detail ? JSON.parse(data.detail) : null; } catch { vp = null; }
  if (!vp) {
    const key = process.env.GOOGLE_PLACES_API_KEY; if (!key) return [];
    const r = await fetch("https://places.googleapis.com/v1/places:searchText", { method: "POST", headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.viewport" }, body: JSON.stringify({ textQuery: city, pageSize: 1 }), cache: "no-store" }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    vp = j?.places?.[0]?.viewport || null;
    if (!vp) return [];
    await db?.from("job_runs").upsert({ job, ran_at: new Date().toISOString(), ok: true, detail: JSON.stringify(vp) });
  }
  const out: Rect[] = [];
  const dLat = (vp.high.latitude - vp.low.latitude) / GRID, dLng = (vp.high.longitude - vp.low.longitude) / GRID;
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) out.push({ low: { latitude: vp.low.latitude + y * dLat, longitude: vp.low.longitude + x * dLng }, high: { latitude: vp.low.latitude + (y + 1) * dLat, longitude: vp.low.longitude + (x + 1) * dLng } });
  return out;
}

// Does their website actually load? A dead site means they need a website (a website lead).
async function siteLoads(site: string): Promise<boolean> {
  try {
    const u = new URL(site); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".")) return false;
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000); // slow sites count as down: a run only has ~60 s
    const r = await fetch(u.toString(), { signal: ctl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; PopulaceAtelierBot/1.0; +https://populaceatelier.com)" } }).catch(() => null);
    clearTimeout(t);
    return !!r && r.status < 500 && r.status !== 404 && r.status !== 410;
  } catch { return false; }
}

// Looks for a contact email on the business's own website (home page, then /contact).
const BAD = /\.(png|jpe?g|gif|webp|svg)$|example\.|sentry|wixpress|godaddy|domain\.com|yourdomain|email\.com$|@2x/i;
export async function findEmail(site: string): Promise<string | null> { return (await findEmails(site))[0] || null; }
// Every contact email on the business's own site, best first (its own domain, then info@/contact@...).
// Multi-location businesses often have one per location, so all are kept for you to pick.
export async function findEmails(site: string): Promise<string[]> {
  let base: URL; try { base = new URL(site); } catch { return []; }
  if (!/^https?:$/.test(base.protocol) || /^(localhost|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(base.hostname) || !base.hostname.includes(".") || /\.(local|internal)$/i.test(base.hostname)) return []; // public websites only
  const host = base.hostname.replace(/^www\./, "");
  // All pages at once, 4 s each, so one slow site can't eat the run's time.
  const pages = await Promise.all(["", "/contact", "/contact-us", "/about", "/about-us"].map(async (path) => {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
    try {
      const r = await fetch(new URL(path || "/", base).toString(), { signal: ctl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; PopulaceAtelierBot/1.0; +https://populaceatelier.com)" } });
      if (!r.ok || !(r.headers.get("content-type") || "").includes("text/html")) return "";
      return (await r.text()).slice(0, 400_000);
    } catch { return ""; } finally { clearTimeout(t); }
  }));
  const all = Array.from(new Set(pages.flatMap((html) => (html.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).map((e) => e.toLowerCase())))).filter((e) => !BAD.test(e));
  const rank = (e: string) => (e.endsWith("@" + host) ? 0 : 2) + (/^(info|contact|hello|book|appointments|office)@/.test(e) ? 0 : 1);
  return all.sort((a, b) => rank(a) - rank(b)).slice(0, 6);
}

type Prospect = { id: string; name: string; trade: string; city: string; phone: string; website: string | null; rating: number | null; review_count: number | null; kind: string; slug: string | null; email: string | null };

// Writes the first-touch email (or call script). AI if ANTHROPIC_API_KEY is set, a solid template otherwise.
// What their current web presence is, in plain words (for the website pitch).
const SOCIAL = /(facebook|instagram|tiktok|yelp|linktr\.ee|linktree|x\.com|twitter)\./i;
export function siteNote(p: { kind: string; website: string | null }, note = "") {
  if (p.kind !== "website" || !p.website) return "none";
  if (note === "dead") return "dead";
  if (SOCIAL.test(p.website)) return "social";
  if (FREE_SITE.test(p.website)) return "free";
  return note || "dead"; // a website lead with a real-looking address was flagged because it didn't load
}

// First-person outreach (from the owner, not "the team"): one hook, one ask, the link once. Prices only when asked.
export async function draftFor(p: Prospect, note = ""): Promise<{ channel: string; subject: string; body: string }> {
  const address = process.env.BUSINESS_ADDRESS || "[add your mailing address: set BUSINESS_ADDRESS in Vercel]";
  const link = p.slug ? `${siteUrl()}/p/${p.slug}${p.kind === "receptionist" ? "?plan=receptionist" : ""}` : `${siteUrl()}/start?plan=receptionist`;
  const demo = process.env.NEXT_PUBLIC_DEMO_NUMBER || "(252) 516-6095";
  const local = /san antonio/i.test(p.city || "") ? "here in San Antonio" : "based in San Antonio";
  const praise = p.rating && p.review_count && p.rating >= 4.3 && p.review_count >= 20 ? `${p.rating} stars from ${p.review_count.toLocaleString()} reviews` : "";
  const pos = /s$/i.test(p.name.trim()) ? `${p.name.trim()}'` : `${p.name.trim()}'s`; // matches the demo button ("Nails'", "Bar's")
  // A short, natural name for repeat mentions: "Woof Gang Bakery & Grooming Mueller" -> "Woof Gang Bakery".
  const short = (() => { let n = p.name.split(/\s+[-–|]\s+|\s*\(/)[0].trim(); if (n.split(/\s+/).length > 4) { const i = n.search(/\s(&|and|\+)\s/i); if (i > 0) n = n.slice(0, i); } return n.split(/\s+/).slice(0, 5).join(" "); })();
  const shortPos = /s$/i.test(short) ? `${short}'` : `${short}'s`;
  const cat = category(p.trade || "", p.name);
  const t = `${p.trade} ${p.name}`.toLowerCase();
  const busy = cat === "pet" ? "while your team has a pup in the tub" : cat === "barber" ? "while you're mid-cut" : /nail/.test(t) ? "while you're mid-manicure" : cat === "beauty" ? "while you're with a client in the chair" : cat === "auto" ? "while you're under a car" : cat === "food" ? "in the middle of a rush" : cat === "health" ? "while you're with a patient" : cat === "fitness" ? "while you're running a class" : "while you're with a customer";
  const now = siteNote(p, note);
  const where = now === "social" ? "your social page" : now === "free" ? "a basic free page" : now === "dead" ? "a website that isn't loading right now" : "no website at all";
  const gap = now === "social" ? "you don't have a website yet, just your social page" : now === "free" ? "you're on a basic free page instead of a real website" : now === "dead" ? `your listed website${p.website ? ` (${p.website.replace(/^https?:\/\//, "").replace(/\/$/, "")})` : ""} isn't loading right now` : "you don't have a website yet";
  // Signed by the business only (no personal name). The mailing address is required by law (CAN-SPAM); a P.O. box works.
  const footer = `\n\nBest,\nPopulace Atelier\npopulaceatelier.com\n${address}\n\nIf you'd rather not hear from us, just reply "no thanks" and we won't email again.`;

  if (!p.email) {
    return { channel: "call", subject: `Call script: ${p.name}`, body: p.kind === "website"
      ? `Hi, is this the owner of ${p.name}?\n\nHi, I'm calling from Populace Atelier, a small web design studio ${local}. I'll be quick. I came across ${p.name} on Google${praise ? ` (${praise}, which is impressive)` : ""} and noticed ${gap}. So I went ahead and built you six website designs using your own Google photos and reviews, with online booking built in.\n\nCould I text or email you the link? There's no cost to look and no obligation.\n\n[If they're interested]\nWe can also add an AI receptionist that answers every call 24/7, books straight into your calendar and texts you after each call. You can hear it right now at ${demo}, and the voice is fully customizable.\n\n[If they ask about price]\nIt's a simple monthly plan, and you only pay if you love it. I'm happy to walk you through the options.\n\n(Their designs: ${link})`
      : `Hi, is this the owner of ${p.name}?\n\nHi, I'm calling from Populace Atelier. Quick question: when you're with a customer or after you close, what happens to the calls coming in?\n\n[Pause and let them answer.]\n\nThat's exactly why I'm calling. ${p.slug ? `I set up an AI receptionist for ${p.name}. It answers every call 24/7 as ${p.name}, books straight into your calendar and texts you a summary after each call. I already made a demo of yours, so you can talk to it in your browser and hear it answer as your business.\n\nCould I text or email you the link? It takes about 30 seconds.` : `We set up AI receptionists that answer every call 24/7 as your business, book straight into your calendar and text you a summary after each call.\n\nYou can hear one right now by calling our demo line at ${demo}. Could I text or email you the number?`}\n\n[If they ask about price]\nIt's $599 once, which includes your own app and a free website, then plans start at $99 a month. Cancel any time.\n\n${p.slug ? `(Their receptionist demo: ${link})` : `(Demo line: ${demo})`}` };
  }

  // No page of their own yet: never claim a demo is already set up for them, and point to the demo line instead of the sign-up form.
  if (p.kind === "receptionist" && !p.slug) {
    return { channel: "email", subject: `Who answers ${shortPos} phone when you're busy?`, body: `Hi there,\n\nWhen you're with a customer or after you close shop, who answers ${shortPos} phone?\n\nI'm with Populace Atelier, a small studio ${local} that builds AI receptionists for growing local businesses. If you have a minute, please feel free to call our demo receptionist at ${demo} and ask it anything a customer would.\n\nIt answers every call 24/7 as your business, books appointments straight into your calendar, and texts you a summary after each call.\n\nIf you like what you hear, just reply to this email and we'll set one up for ${p.name} to try. The voice is fully customizable.${footer}` };
  }

  const facts = p.kind === "website"
    ? `Their web presence: ${gap}. I already built them six website designs from their own Google photos, reviews and hours, with online booking built in. Private link: ${link}. No cost to look; if they like one, it can be live today. Briefly mention the add-on: an AI receptionist that answers every call 24/7 and books into their calendar; they can hear it by calling ${demo}.`
    : `They already have a website (${p.website}), so ONLY pitch the AI receptionist. It answers every call 24/7 as ${p.name}, books straight into their calendar and texts them a summary after each call. I already set up a demo of THEIR OWN receptionist: at the link they tap the "Talk to ${pos} receptionist now" button and hear it answer as their business, right in the browser (about 30 seconds). Voice is customizable. Link: ${link}.`;
  const key = process.env.ANTHROPIC_API_KEY;
  if (key) {
    const prompt = `Write a short cold email (90 to 130 words) from Populace Atelier, a small web design and AI receptionist studio ${local}, to the owner of "${p.name}", a ${p.trade || "local business"} in ${p.city}${praise ? `, rated ${praise}` : ""}.
Facts: ${facts}
Voice: first person ("I" or "we"), like a small studio writing to a business owner. Professional, warm, confident, plain words. Never include any personal name; the sender is only "Populace Atelier".
Structure: a specific first line that hooks (${p.kind === "website" ? `something true about how they look online: customers find ${where}` : `a question like "When you're with a customer or after you close shop, who answers ${shortPos} phone?"`}), ${p.kind === "website" ? `one line introducing Populace Atelier as a small studio that builds websites for growing local businesses, that people looking them up find ${where}, and "If you have a few minutes, please feel free to look at the six website designs we've already built for ${p.name}."; one paragraph: each uses their own photos, reviews and hours with online booking built in, works on phones and computers, colors can be switched; the link on its own line; "Just tap Choose this one on the design you like, and it can be live this week."; then: It's free to look, and if you go ahead, we can also add an AI receptionist that answers every call 24/7, books appointments into your calendar, and texts your customers a confirmation. Feel free to call this demo at ${demo} to hear one.` : "one line introducing Populace Atelier as a small studio that builds AI receptionists for growing local businesses, then this exact line: If you have a few minutes, please feel free to try the demo AI receptionist we've already set up for [their full business name].; one short paragraph: answers every call 24/7 as their business, books into their calendar, texts them a summary after each call, and every customer who books or orders by phone gets a confirmation text, and if they'd like to pay ahead of time it can include a secure link to pay or keep a card on file; the link on its own line with \"try it in your browser in about 30 seconds\"; then: the voice is fully customizable, and if they go ahead they get their own app for iPhone and Android to see every call and booking."}
Name: use the full name "${p.name}" at most once; after that say "${short}" or "you". Never repeat a long name.
Rules: never say there is no setup fee, never use third person about the reader ("they"), no hype, no fake urgency, no exclamation marks, no em dashes, no prices, no claims beyond the facts, don't pretend we've met. Include the link exactly once. No greeting other than "Hi there," and no signature or unsubscribe line (added separately).
Subject: under 55 characters, specific to them, no clickbait.
Reply ONLY as JSON: {"subject": "...", "body": "..."}`;
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.OUTREACH_MODEL || process.env.HELP_MODEL || "claude-haiku-5-5", max_tokens: 700, messages: [{ role: "user", content: prompt }] }),
    }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    const text: string = j?.content?.[0]?.text || "";
    try { const o = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); if (o.subject && o.body && String(o.body).includes(link)) return { channel: "email", subject: String(o.subject).slice(0, 140), body: String(o.body).trim() + footer }; } catch { /* fall back */ }
  }
  return p.kind === "website"
    ? { channel: "email", subject: `What customers find when they search for ${short}`, body: `Hi there,\n\nWhen someone searches for ${short}, what do they find?\n\nI'm with Populace Atelier, a small studio ${local} that builds websites for growing local businesses. Right now people looking you up find ${where}. If you have a few minutes, please feel free to look at the six website designs we've already built for ${p.name}.\n\nEach one uses your own photos, reviews and hours, and has online booking built in, so customers can pick a service and a time without calling. They work on phones and computers, and you can switch the colors to match your style.\n\nYou can look through all six here:\n${link}\n\nJust tap "Choose this one" on the design you like, and it can be live this week.\n\nIt's free to look, and if you go ahead, we can also add an AI receptionist that answers every call 24/7, books appointments into your calendar, and texts your customers a confirmation. Feel free to call this demo at ${demo} to hear one.${footer}` }
    : { channel: "email", subject: `Who answers ${shortPos} phone when you're busy?`, body: `Hi there,\n\nWhen you're with a customer or after you close shop, who answers ${shortPos} phone?\n\nI'm with Populace Atelier, a small studio ${local} that builds AI receptionists for growing local businesses. If you have a few minutes, please feel free to try the demo AI receptionist we've already set up for ${p.name}.\n\nIt answers every call 24/7 as your business, books appointments straight into your calendar, and texts you a summary after each call. Every customer who books or orders by phone gets a confirmation text. If they'd like to pay ahead of time, it can include a secure link to pay or keep a card on file.\n\nYou can try it in your browser in about 30 seconds:\n${link}\n\nJust tap the "Talk to … receptionist" button and ask it anything a customer would.\n\nThe voice is fully customizable, and if you go ahead, you'll also get your own app for iPhone and Android to see every call and booking.${footer}` };
}

// A receptionist lead without its own page gets one now, so its email links to a demo that really exists.
// Returns the lead unchanged if the page can't be built; draftFor then writes the demo-line version.
export async function withDemoPage<T extends Prospect & { place_id?: string | null }>(p: T): Promise<T> {
  if (p.kind !== "receptionist" || p.slug || !p.place_id) return p;
  try {
    const full = await placeDetails(p.place_id); const built = full ? await buildFromPlace(full, p.city, "") : null;
    if (!built) return p;
    const db = supabase(); if (db) await db.from("prospects").update({ slug: built.slug }).eq("id", p.id);
    return { ...p, slug: built.slug };
  } catch (e) { console.error("demo page", e); return p; }
}

// Rewrites every unsent draft with the current wording (keeps the email address the owner may have edited).
export async function rewriteDrafts(limitMs = 45_000) {
  const db = supabase(); if (!db) return { rewritten: 0, left: 0 };
  const { data: all } = await db.from("email_drafts").select("id,prospect_id,to_email,body").eq("status", "draft").order("created_at", { ascending: false }).limit(400);
  const signupLink = /\/start\?plan=receptionist|no setup fee/i; // old wording: linked to the sign-up form, or said there's no setup fee
  const fresh = (b: string) => !signupLink.test(b) && (/\n\nBest,\nPopulace Atelier\n/.test(b) && /Just tap "Choose this one"|please feel free to try the demo AI receptionist|please feel free to call our demo receptionist/.test(b)) || /^Hi, is this the owner of [^\n]*\n\nHi, I'm calling from Populace Atelier/.test(b); // already in the current wording
  const drafts = (all || []).filter((d) => !fresh(d.body || ""));
  const start = Date.now(); let done = 0;
  for (const d of drafts) {
    if (Date.now() - start > limitMs) break;
    const { data: p } = await db.from("prospects").select("id,place_id,name,trade,city,phone,website,rating,review_count,kind,slug,email").eq("id", d.prospect_id).maybeSingle();
    if (!p) continue;
    const n = await draftFor({ ...(await withDemoPage(p as Prospect & { place_id: string | null })), email: d.to_email || p.email });
    await db.from("email_drafts").update({ channel: n.channel, subject: n.subject, body: n.body }).eq("id", d.id);
    await db.from("email_drafts").update({ qa: null, qa_note: null }).eq("id", d.id); // new text: needs a fresh check
    done++;
  }
  return { rewritten: done, left: Math.max(0, drafts.length - done) };
}

// One run: searches the next few "trade in one part of a city" combos, saves new businesses, builds pages, finds emails, drafts.
export async function runProspecting(force = false): Promise<Report> {
  const report: Report = { searched: [], found: 0, built: 0, emails: 0, drafts: 0, skipped: 0 };
  const db = supabase(); if (!db) return { ...report, note: "Database not connected." };
  if (!placesReady()) return { ...report, note: "Add GOOGLE_PLACES_API_KEY in Vercel first." };
  const s = await getSettings();
  if (!s.enabled && !force) return { ...report, note: "Prospecting is switched off." };
  if (!s.city) return { ...report, note: "Set a city first." };
  const cities = [s.city, ...s.nearby];
  // Each city is searched whole and in 9 parts, for every trade: many more different shops than one search per city.
  type Combo = { label: string; trade: string; city: string; tile: number };
  const combos: Combo[] = [];
  for (const c of cities) for (let tile = -1; tile < GRID * GRID; tile++) for (const t of s.trades) combos.push({ label: tile < 0 ? `${t} in ${c}` : `${t} in ${c} (area ${tile + 1}/9)`, trade: t, city: c, tile });
  const dayStart = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" })); dayStart.setHours(0, 0, 0, 0);
  const offset = Date.now() - Date.parse(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
  const { count: today } = await db.from("prospects").select("id", { count: "exact", head: true }).gte("created_at", new Date(dayStart.getTime() + offset).toISOString());
  const left = s.per_day - (today || 0);
  if (left <= 0) return { ...report, note: `Daily limit reached (${s.per_day} new businesses today). Resumes tomorrow.` };
  let cursor = s.cursor % combos.length, budget = Math.min(s.per_run, left);
  // Website leads first; receptionist-only leads fill at most ~30% of the run.
  let recLeft = Math.max(1, Math.round(budget * RULES.receptionistShare));
  let probes = 6; // website checks per run (up to 4 s each)
  const start = Date.now();
  const tiles = new Map<string, Rect[]>();

  capHit = false;
  for (let i = 0; i < Math.min(combos.length, 8) && budget > 0 && !capHit && Date.now() - start < 30_000; i++) {
    const cb = combos[cursor]; cursor = (cursor + 1) % combos.length; report.searched.push(cb.label);
    let rect: Rect | undefined;
    if (cb.tile >= 0) { if (!tiles.has(cb.city)) tiles.set(cb.city, await cityTiles(cb.city)); rect = tiles.get(cb.city)![cb.tile]; if (!rect) continue; }
    const hits = await search(rect ? cb.trade : cb.label.replace(/ \(area.*\)$/, ""), RULES.pages, rect);
    const ids = hits.map((h) => h.id);
    const { data: seen } = ids.length ? await db.from("prospects").select("place_id").in("place_id", ids) : { data: [] };
    const known = new Set((seen || []).map((x) => x.place_id));
    for (const h of hits) {
      if (budget <= 0 || Date.now() - start > 36_000) break; // leave time to build the last one and save
      if (known.has(h.id)) continue;
      known.add(h.id);
      if (h.businessStatus && h.businessStatus !== "OPERATIONAL") { report.skipped++; continue; } // closed for good, or closed for now
      const listed = realWebsite(h.websiteUri);
      // Rule: needs photos and Google reviews (skip thin listings).
      if ((h.photos?.length || 0) < RULES.minPhotos || (h.userRatingCount || 0) < (listed ? RULES.minReviews : RULES.minReviewsNoSite) || (h.rating || 0) < RULES.minRating) { report.skipped++; continue; }
      const appt = APPOINTMENT.test(`${h.primaryTypeDisplayName?.text || ""} ${cb.trade}`);
      let kind = !listed ? "website" : appt ? "receptionist" : "";
      let note = "";
      // A listed website that doesn't load = they need a website.
      if (listed && probes > 0 && (s.find_websites || (appt && recLeft > 0))) { probes--; if (!(await siteLoads(h.websiteUri!))) { kind = "website"; note = "dead"; } }
      if (!kind || (kind === "website" && !s.find_websites) || (kind === "receptionist" && !s.find_receptionist)) { report.skipped++; continue; }
      if (kind === "receptionist" && recLeft <= 0) { report.skipped++; continue; }
      const cityPart = (h.formattedAddress || "").split(",").slice(-3, -1).join(",").trim() || cb.city;
      const row: Record<string, unknown> = { place_id: h.id, name: h.displayName!.text, trade: h.primaryTypeDisplayName?.text || cb.trade, city: cityPart,
        address: h.formattedAddress || "", phone: h.nationalPhoneNumber || "", website: h.websiteUri || null, rating: h.rating ?? null, review_count: h.userRatingCount ?? null,
        maps_url: h.googleMapsUri || "", kind, status: "new" };
      let email: string | null = null;
      if (kind === "receptionist") {
        // Receptionist leads need an email (they're the secondary pitch). Others found are kept for you to choose from.
        const emails = await findEmails(h.websiteUri!).catch(() => [] as string[]);
        email = emails[0] || null;
        if (emails.length > 1) row.alt_emails = emails.slice(1).join(", ");
        if (!email) { report.skipped++; continue; }
        recLeft--;
      }
      budget--; report.found++;
      // Both kinds get their own page: website leads see six designs, receptionist leads hear their own receptionist.
      const full = await placeDetails(h.id);
      const built = full ? await buildFromPlace(full, cityPart, "") : null;
      if (built) { row.slug = built.slug; report.built++; }
      if (email) { row.email = email; report.emails++; }
      let { data: saved, error } = await db.from("prospects").insert(row).select("id,name,trade,city,phone,website,rating,review_count,kind,slug,email").maybeSingle();
      if (error && "alt_emails" in row && /alt_emails/.test(error.message || "")) { delete row.alt_emails; ({ data: saved, error } = await db.from("prospects").insert(row).select("id,name,trade,city,phone,website,rating,review_count,kind,slug,email").maybeSingle()); } // database update not run yet
      if (error || !saved) { console.error("prospect insert", error); continue; }
      if (s.draft_emails && (kind === "receptionist" || saved.slug)) {
        const d = await draftFor(saved as Prospect, note);
        await db.from("email_drafts").insert({ prospect_id: saved.id, channel: d.channel, to_email: saved.email, subject: d.subject, body: d.body });
        await db.from("prospects").update({ status: "drafted" }).eq("id", saved.id);
        report.drafts++;
      }
    }
    await db.from("prospect_settings").upsert({ id: 1, cursor, last_run: new Date().toISOString(), last_report: report }); // progress so far
  }
  // Older receptionist leads (from before they got their own page): give a few a page and rewrite their unsent draft.
  if (Date.now() - start < 30_000) {
    const { data: old } = await db.from("prospects").select("id,place_id,name,trade,city,phone,website,rating,review_count,kind,slug,email").eq("kind", "receptionist").is("slug", null).eq("status", "drafted").limit(3);
    for (const o of old || []) {
      if (Date.now() - start > 38_000) break;
      const full = await placeDetails(o.place_id); const built = full ? await buildFromPlace(full, o.city, "") : null;
      if (!built) continue;
      await db.from("prospects").update({ slug: built.slug }).eq("id", o.id);
      const d = await draftFor({ ...(o as Prospect), slug: built.slug });
      await db.from("email_drafts").update({ subject: d.subject, body: d.body }).eq("prospect_id", o.id).eq("status", "draft");
      report.built++;
    }
  }
  if (capHit) report.note = `Daily Google search limit reached (${SEARCH_CAP()}). Resumes tomorrow.`;
  await db.from("prospect_settings").upsert({ id: 1, cursor, last_run: new Date().toISOString(), last_report: report });
  return report;
}
