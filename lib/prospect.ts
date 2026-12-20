import { supabase } from "./data";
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
export const realWebsite = (u?: string) => { if (!u) return false; try { return !NOT_A_SITE.test(new URL(u).hostname); } catch { return false; } };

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
async function search(query: string, pages = RULES.pages): Promise<Hit[]> {
  const key = process.env.GOOGLE_PLACES_API_KEY; if (!key) return [];
  const out: Hit[] = []; let token = "";
  for (let p = 0; p < pages; p++) {
    const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST", headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": SEARCH_FIELDS + ",nextPageToken" },
      body: JSON.stringify({ textQuery: query, pageSize: 20, languageCode: "en", ...(token ? { pageToken: token } : {}) }), cache: "no-store",
    }).catch(() => null);
    if (!r?.ok) { console.error("prospect search failed", r?.status, await r?.text().catch(() => "")); break; }
    const j = await r.json().catch(() => ({}));
    out.push(...(j.places || []).filter((x: Hit) => x.businessStatus !== "CLOSED_PERMANENTLY" && x.displayName?.text));
    token = j.nextPageToken || ""; if (!token) break;
  }
  return out;
}

// Looks for a contact email on the business's own website (home page, then /contact).
const BAD = /\.(png|jpe?g|gif|webp|svg)$|example\.|sentry|wixpress|godaddy|domain\.com|yourdomain|email\.com$|@2x/i;
export async function findEmail(site: string): Promise<string | null> {
  let base: URL; try { base = new URL(site); } catch { return null; }
  if (!/^https?:$/.test(base.protocol) || /^(localhost|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(base.hostname) || !base.hostname.includes(".") || /\.(local|internal)$/i.test(base.hostname)) return null; // public websites only
  const host = base.hostname.replace(/^www\./, "");
  for (const path of ["", "/contact", "/contact-us"]) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(new URL(path || "/", base).toString(), { signal: ctl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; PopulaceAtelierBot/1.0; +https://populaceatelier.com)" } }).catch(() => null);
    clearTimeout(t);
    if (!r?.ok || !(r.headers.get("content-type") || "").includes("text/html")) continue;
    const html = (await r.text().catch(() => "")).slice(0, 400_000);
    const found = Array.from(new Set((html.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).map((e) => e.toLowerCase()))).filter((e) => !BAD.test(e));
    if (found.length) return found.find((e) => e.endsWith("@" + host)) || found.find((e) => /^(info|contact|hello|book|appointments|office)@/.test(e)) || found[0];
  }
  return null;
}

type Prospect = { id: string; name: string; trade: string; city: string; phone: string; website: string | null; rating: number | null; review_count: number | null; kind: string; slug: string | null; email: string | null };

// Writes the first-touch email (or call script). AI if ANTHROPIC_API_KEY is set, a solid template otherwise.
export async function draftFor(p: Prospect): Promise<{ channel: string; subject: string; body: string }> {
  const from = process.env.OUTREACH_NAME || "Populace Atelier"; // who the email is from (company name by default)
  const team = from === "Populace Atelier" ? "The Populace Atelier team" : from;
  const address = process.env.BUSINESS_ADDRESS || "[add your mailing address: set BUSINESS_ADDRESS in Vercel]";
  const link = p.slug ? `${siteUrl()}/p/${p.slug}` : `${siteUrl()}/start?plan=receptionist`;
  const demo = process.env.NEXT_PUBLIC_DEMO_NUMBER || "(252) 516-6095";
  const footer = `\n\n${team}\nPopulace Atelier · populaceatelier.com · ${address}\nNot interested? Just reply "no thanks" and we won't email again.`;
  const facts = p.kind === "website"
    ? `They have NO real website${p.website ? ` (only ${p.website})` : ""}. We already built them six free website designs from their Google photos and reviews, with online booking built in. Their private link: ${link}. Websites start at $49/mo; they only pay if they like one. Also mention, briefly, the add-on: an AI receptionist that answers every call 24/7 and books into their calendar (demo line ${demo}); website + receptionist together starting from $128/mo.`
    : `They already have a website (${p.website}). We're offering an AI receptionist that answers every call 24/7, books into their calendar, and texts them after each call. Demo number to call: ${demo}. Starts at $79/mo, no setup fee. Link: ${link}.`;
  if (!p.email) {
    return { channel: "call", subject: `Call script: ${p.name}`, body: p.kind === "website"
      ? `Hi, is this the owner of ${p.name}? I'm calling from Populace Atelier, a local web design studio. I noticed you don't have a website${p.website ? " (just your social page)" : ""}, so I went ahead and built you six free designs from your Google photos and reviews, with online booking built in. Can I text or email you the link? No cost to look.\n\nIf they're interested, also mention: we can add an AI receptionist that answers every call 24/7 and books into their calendar. They can hear it at ${demo}. Website + receptionist together starting from $128/mo.\n\n(Their designs: ${link})`
      : `Hi, is this the owner of ${p.name}? I'm calling from Populace Atelier. Quick question: what happens when someone calls while you're busy or closed? We set up an AI receptionist that answers every call and books straight into your calendar. You can hear it yourself at ${demo}. Can I send you the details?` };
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (key) {
    const prompt = `Write a short cold email (under 110 words) from Populace Atelier, a local web design studio (write as "we", from the company, not a named person), to the owner of "${p.name}", a ${p.trade || "local business"} in ${p.city}${p.rating ? ` rated ${p.rating} on Google from ${p.review_count} reviews` : ""}.
Facts: ${facts}
Rules: friendly, plain, specific to them, no hype, no fake urgency, no false claims, don't pretend to know them, one clear call to action, include the link exactly once. Don't add a signature or unsubscribe line (added separately).
Reply ONLY as JSON: {"subject": "...", "body": "..."}`;
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.OUTREACH_MODEL || process.env.HELP_MODEL || "claude-haiku-5-5", max_tokens: 600, messages: [{ role: "user", content: prompt }] }),
    }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    const text: string = j?.content?.[0]?.text || "";
    try { const o = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)); if (o.subject && o.body) return { channel: "email", subject: String(o.subject).slice(0, 140), body: String(o.body) + footer }; } catch { /* fall back */ }
  }
  return p.kind === "website"
    ? { channel: "email", subject: `I built ${p.name} a website (free to look)`, body: `Hi,\n\nI noticed ${p.name} doesn't have a website yet, so we built you six free designs using your Google photos and reviews${p.rating ? ` (that ${p.rating}★ rating deserves to be seen)` : ""}. Each one has online booking built in.\n\nHere they are: ${link}\n\nWant every call answered too? We can add an AI receptionist that picks up 24/7 and books into your calendar. Hear it at ${demo}.\n\nNo cost to look. If you like one, it can be live today.${footer}` }
    : { channel: "email", subject: `Calls to ${p.name} after hours`, body: `Hi,\n\nWhen ${p.name} is busy or closed, what happens to the calls? We set up an AI receptionist that answers every call 24/7, books straight into your calendar and texts you after each one.\n\nYou can hear it yourself: call ${demo}. Details: ${link}\n\nIt starts at $79/mo with no setup fee.${footer}` };
}

// One run: searches the next few "trade in city" combos, saves new businesses, builds designs, finds emails, drafts.
export async function runProspecting(force = false): Promise<Report> {
  const report: Report = { searched: [], found: 0, built: 0, emails: 0, drafts: 0, skipped: 0 };
  const db = supabase(); if (!db) return { ...report, note: "Database not connected." };
  if (!placesReady()) return { ...report, note: "Add GOOGLE_PLACES_API_KEY in Vercel first." };
  const s = await getSettings();
  if (!s.enabled && !force) return { ...report, note: "Prospecting is switched off." };
  if (!s.city) return { ...report, note: "Set a city first." };
  const cities = [s.city, ...s.nearby];
  const combos = cities.flatMap((c) => s.trades.map((t) => `${t} in ${c}`));
  // Daily limit keeps Google costs predictable even when the manager runs every 15 minutes.
  const dayStart = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" })); dayStart.setHours(0, 0, 0, 0);
  const offset = Date.now() - Date.parse(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
  const { count: today } = await db.from("prospects").select("id", { count: "exact", head: true }).gte("created_at", new Date(dayStart.getTime() + offset).toISOString());
  const left = s.per_day - (today || 0);
  if (left <= 0) return { ...report, note: `Daily limit reached (${s.per_day} new businesses today). Resumes tomorrow.` };
  let cursor = s.cursor % combos.length, budget = Math.min(s.per_run, left);
  // Website leads first; receptionist-only leads fill at most ~30% of the run.
  let recLeft = Math.max(1, Math.round(budget * RULES.receptionistShare));
  const start = Date.now();

  for (let i = 0; i < combos.length && budget > 0 && Date.now() - start < 40_000; i++) {
    const q = combos[cursor]; cursor = (cursor + 1) % combos.length; report.searched.push(q);
    const hits = await search(q);
    const ids = hits.map((h) => h.id);
    const { data: seen } = ids.length ? await db.from("prospects").select("place_id").in("place_id", ids) : { data: [] };
    const known = new Set((seen || []).map((x) => x.place_id));
    for (const h of hits) {
      if (budget <= 0 || Date.now() - start > 45_000) break;
      if (known.has(h.id)) continue;
      // Rule: needs photos and Google reviews (skip thin listings).
      const hasSite = realWebsite(h.websiteUri);
      if ((h.photos?.length || 0) < RULES.minPhotos || (h.userRatingCount || 0) < (hasSite ? RULES.minReviews : RULES.minReviewsNoSite) || (h.rating || 0) < RULES.minRating) { report.skipped++; continue; }
      const kind = !hasSite ? "website" : APPOINTMENT.test(`${h.primaryTypeDisplayName?.text || ""} ${q}`) ? "receptionist" : "";
      if (!kind || (kind === "website" && !s.find_websites) || (kind === "receptionist" && !s.find_receptionist)) { report.skipped++; continue; }
      if (kind === "receptionist" && recLeft <= 0) { report.skipped++; continue; }
      const cityPart = (h.formattedAddress || "").split(",").slice(-3, -1).join(",").trim() || q.split(" in ").pop() || "";
      const row: Record<string, unknown> = { place_id: h.id, name: h.displayName!.text, trade: h.primaryTypeDisplayName?.text || q.split(" in ")[0], city: cityPart,
        address: h.formattedAddress || "", phone: h.nationalPhoneNumber || "", website: h.websiteUri || null, rating: h.rating ?? null, review_count: h.userRatingCount ?? null,
        maps_url: h.googleMapsUri || "", kind, status: "new" };
      let email: string | null = null;
      if (kind === "receptionist") {
        // Receptionist leads need an email (they're the secondary pitch).
        email = await findEmail(h.websiteUri!).catch(() => null);
        if (!email) { report.skipped++; continue; }
        recLeft--;
      }
      budget--; report.found++;
      if (kind === "website") {
        const full = await placeDetails(h.id);
        const built = full ? await buildFromPlace(full, cityPart, "") : null;
        if (built) { row.slug = built.slug; report.built++; }
      } else if (email) { row.email = email; report.emails++; }
      const { data: saved, error } = await db.from("prospects").insert(row).select("id,name,trade,city,phone,website,rating,review_count,kind,slug,email").maybeSingle();
      if (error || !saved) { console.error("prospect insert", error); continue; }
      if (s.draft_emails && (kind === "receptionist" || saved.slug)) {
        const d = await draftFor(saved as Prospect);
        await db.from("email_drafts").insert({ prospect_id: saved.id, channel: d.channel, to_email: saved.email, subject: d.subject, body: d.body });
        await db.from("prospects").update({ status: "drafted" }).eq("id", saved.id);
        report.drafts++;
      }
    }
  }
  await db.from("prospect_settings").upsert({ id: 1, cursor, last_run: new Date().toISOString(), last_report: report });
  return report;
}
