import { supabase, getBusiness } from "@/lib/data";
import { placeDetails, findPlace, hoursText, type Place } from "@/lib/places";
import { pricesFromSite } from "@/lib/servicePrices";
import { brandFromSite } from "@/lib/brand";
import { starterServices, fixStarter } from "@/lib/starters";
import { category } from "@/lib/blueprints";
import { draftFor } from "@/lib/prospect";
import { withDefaults, type RecConfig } from "@/lib/receptionist";
import type { Service } from "@/lib/types";
import { isSample } from "@/lib/samples";

// Quality checks, done by two "agents" in a row:
//  1) the Researcher looks the business up again (Google + its own website) and writes a fact sheet,
//  2) the Checker compares what we built (site, email, receptionist) with that fact sheet,
//     fixes what it safely can, and flags the rest for you.
// The AI reviewer (Claude Haiku) only ever flags problems; every automatic fix comes from real data
// (Google, the business's own website, or our standard lists), never from AI guesses.

export type Issue = { level: "fixed" | "warn" | "error"; what: string };
export type QAResult = { kind: "site" | "email" | "receptionist"; ref: string; label: string; ok: boolean; issues: Issue[] };
type Facts = { status: string; name: string; phone: string; address: string; hours: string; trade: string; photos: number; photoRefs: string[]; reviews: number; website: string | null; siteServices: Service[]; found: boolean };

const MODEL = () => process.env.QA_MODEL || process.env.HELP_MODEL || "claude-haiku-5-5";
const norm = (s: string) => (s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
const digits = (s: string) => (s || "").replace(/\D/g, "").slice(-10);

// Asks Claude for a JSON verdict. Returns null if there's no API key or the answer can't be read.
async function ask<T>(prompt: string): Promise<T | null> {
  const key = process.env.ANTHROPIC_API_KEY; if (!key) return null;
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL(), max_tokens: 600, messages: [{ role: "user", content: prompt }] }),
  }).catch(() => null);
  const j = r?.ok ? await r.json().catch(() => null) : null;
  const t: string = j?.content?.[0]?.text || "";
  try { return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)) as T; } catch { return null; }
}

async function save(r: QAResult, extra: Record<string, unknown> = {}) {
  const db = supabase(); if (!db) return;
  await db.from("qa_checks").upsert({ kind: r.kind, ref: r.ref, label: r.label.slice(0, 160), ok: r.ok, issues: r.issues, checked_at: new Date().toISOString(), ...extra }, { onConflict: "kind,ref" });
}

// ---------- 1) Researcher ----------
export async function research(slug: string): Promise<Facts | null> {
  const db = supabase(); if (!db) return null;
  const { data: b } = await db.from("businesses").select("name,city,trade").eq("slug", slug).maybeSingle();
  if (!b) return null;
  const { data: pr } = await db.from("prospects").select("place_id,website").eq("slug", slug).maybeSingle();
  const place: Place | null = pr?.place_id ? await placeDetails(pr.place_id) : await findPlace(b.name, b.city || "");
  const website = place?.websiteUri || pr?.website || null;
  const siteServices = website && !/(facebook|instagram|tiktok|yelp|google)\./i.test(website) ? await pricesFromSite(website).catch(() => []) : [];
  return {
    found: !!place, status: place?.businessStatus || "", name: place?.displayName?.text || b.name, phone: place?.nationalPhoneNumber || "", address: place?.formattedAddress || "",
    hours: hoursText(place?.regularOpeningHours?.weekdayDescriptions), trade: place?.primaryTypeDisplayName?.text || b.trade || "",
    photos: place?.photos?.length || 0, photoRefs: (place?.photos || []).slice(0, 8).map((ph) => `/api/photo?n=${encodeURIComponent(ph.name)}`),
    reviews: place?.reviews?.length || 0, website, siteServices,
  };
}

// ---------- 2) Website checker ----------
export async function checkSite(slug: string, given?: Facts | null): Promise<QAResult> {
  const db = supabase()!;
  const { data: b } = await db.from("businesses").select("*").eq("slug", slug).maybeSingle();
  const res: QAResult = { kind: "site", ref: slug, label: b?.name || slug, ok: false, issues: [] };
  if (!b) { res.issues.push({ level: "error", what: "Business page not found." }); await save(res); return res; }
  const f = given === undefined ? await research(slug) : given;
  const fix: Record<string, unknown> = {};
  const services: Service[] = Array.isArray(b.services) ? b.services : [];
  if (!f?.found) res.issues.push({ level: "warn", what: "Couldn't find this business on Google to double-check it (Google search may be off or at its daily limit)." });
  if (f?.status && f.status !== "OPERATIONAL") {
    // Closed: never pitch it. Its prospect and unsent drafts are skipped.
    const { data: pr } = await db.from("prospects").select("id").eq("slug", slug);
    const why = f.status === "CLOSED_PERMANENTLY" ? "Closed (Google says permanently)" : "Closed (Google says temporarily)";
    for (const x of pr || []) { const { error } = await db.from("prospects").update({ status: "set_aside", set_aside_reason: why }).eq("id", x.id); if (error) await db.from("prospects").update({ status: "set_aside" }).eq("id", x.id); await db.from("email_drafts").update({ status: "skipped", qa: "fail", qa_note: "Google says this business is closed." }).eq("prospect_id", x.id).eq("status", "draft"); }
    res.issues.push({ level: "error", what: `Google says this business is ${f.status === "CLOSED_PERMANENTLY" ? "permanently closed" : "temporarily closed"}. Moved to Set aside.` });
    res.ok = false; await save(res, { facts: { ...f, photoRefs: undefined } }); return res;
  }
  // Read their own colors and logo once (for the "made for you" designs). Needs the brand column.
  if (f?.website && !("brand" in b && b.brand) && "brand" in b) {
    const brand = await brandFromSite(f.website).catch(() => null);
    if (brand) { const { error } = await db.from("businesses").update({ brand }).eq("slug", slug); if (!error) res.issues.push({ level: "fixed", what: `Read their brand colors${brand.logo ? " and logo" : ""} from ${brand.from} for the made-for-you designs.` }); }
  }
  if (f?.found) {
    if (norm(f.name) && norm(f.name) !== norm(b.name) && !norm(f.name).includes(norm(b.name)) && !norm(b.name).includes(norm(f.name)))
      res.issues.push({ level: "warn", what: `Name on Google is "${f.name}", the site says "${b.name}".` });
    if (f.phone && digits(f.phone) !== digits(b.phone || "")) { fix.phone = f.phone; res.issues.push({ level: "fixed", what: `Phone updated to ${f.phone} (from Google).` }); }
    if (f.address && norm(f.address) !== norm(b.address || "")) { fix.address = f.address; res.issues.push({ level: "fixed", what: "Address updated to match Google." }); }
    if (f.hours && f.hours !== (b.hours || "")) { fix.hours = f.hours; res.issues.push({ level: "fixed", what: "Hours updated to match Google." }); }
    if (!f.hours && !b.hours) res.issues.push({ level: "warn", what: "No opening hours on Google or the site." });
    const have = Array.isArray(b.photos) ? b.photos.length : 0;
    if (have < 3 && f.photoRefs.length > have) { fix.photos = f.photoRefs; res.issues.push({ level: "fixed", what: `Photos refreshed from Google (${f.photoRefs.length}).` }); }
  }
  const photos = (fix.photos as string[] | undefined)?.length ?? (Array.isArray(b.photos) ? b.photos.length : 0);
  if (photos < 3) res.issues.push({ level: "error", what: `Only ${photos} photo${photos === 1 ? "" : "s"}: the designs will look empty. Consider skipping this business.` });
  if (!(Array.isArray(b.reviews) && b.reviews.length)) res.issues.push({ level: "warn", what: "No Google reviews to show." });

  // Services: real ones from their website beat our standard list; a list from the wrong trade gets corrected.
  const trade = f?.trade || b.trade || "";
  let next = services;
  const starterish = services.every((s) => !s.price && !s.desc);
  if (f?.siteServices && f.siteServices.length >= 3 && starterish) { next = f.siteServices; res.issues.push({ level: "fixed", what: `Services replaced with ${f.siteServices.length} real ones and prices from their website.` }); }
  else {
    const fixed = fixStarter(services, trade, b.name);
    if (fixed !== services) { next = fixed; res.issues.push({ level: "fixed", what: `Services were for the wrong kind of business; now: ${fixed.map((s) => s.name).join(", ")}.` }); }
    if (!services.length) { next = starterServices(`${trade} ${b.name}`); res.issues.push({ level: "fixed", what: "No services listed; added the standard ones for this trade." }); }
  }
  // AI reviewer: do these services fit this business? (flags only)
  const verdict = await ask<{ ok: boolean; wrong?: string[]; note?: string }>(`You check websites built for local businesses. Business: "${b.name}". Google type: "${trade}". City: ${b.city}.
Services shown on its website draft: ${JSON.stringify(next.map((s) => s.name))}.
Do any of these services clearly NOT belong to this kind of business (for example car repair at a dog groomer)? Be strict only about obvious mismatches.
Reply ONLY as JSON: {"ok": true or false, "wrong": ["service names that don't fit"], "note": "one short sentence"}`);
  if (verdict && verdict.ok === false && verdict.wrong?.length) {
    const right = starterServices(`${trade} ${b.name}`);
    if (next.every((s) => !s.price && !s.desc) && right.map((s) => s.name).join() !== next.map((s) => s.name).join()) { next = right; res.issues.push({ level: "fixed", what: `Reviewer flagged ${verdict.wrong.join(", ")}; switched to the standard list for this trade.` }); }
    else res.issues.push({ level: "warn", what: `Reviewer: ${verdict.note || `these may not fit: ${verdict.wrong.join(", ")}`}` });
  }
  if (next !== services) fix.services = next;

  // Online booking: needs at least one service (appointments) and hours to offer times.
  const cat = category(trade, b.name);
  if (cat !== "food" && !next.length) res.issues.push({ level: "error", what: "Online booking has no services to pick." });
  if (!(fix.hours || b.hours)) res.issues.push({ level: "warn", what: "Online booking will use standard hours (9 to 6) because no hours are known." });

  if (Object.keys(fix).length) await db.from("businesses").update(fix).eq("slug", slug);
  res.ok = !res.issues.some((i) => i.level === "error");
  await save(res, { facts: f ? { ...f, photoRefs: undefined } : null });
  return res;
}

// ---------- 3) Email checker ----------
const PERSONAL = () => Array.from(new Set(["Ethan", "Hamilton", ...(process.env.OUTREACH_PERSON || "").split(/\s+/), ...(process.env.QA_PRIVATE_WORDS || "").split(",")].map((w) => w.trim()).filter((w) => w.length > 2)));
export async function checkDraft(id: string, retry = true): Promise<QAResult> {
  const db = supabase()!;
  const { data: d } = await db.from("email_drafts").select("*").eq("id", id).maybeSingle();
  const res: QAResult = { kind: "email", ref: id, label: d?.subject || "Draft", ok: false, issues: [] };
  if (!d) { res.issues.push({ level: "error", what: "Draft not found." }); return res; }
  const { data: p } = await db.from("prospects").select("*").eq("id", d.prospect_id).maybeSingle(); // "*" works before and after the alt_emails update
  if (!p) { res.issues.push({ level: "error", what: "Its business was deleted." }); await save(res); return res; }
  res.label = `${p.name}: ${d.channel === "call" ? "call script" : "email"}`;
  const text = `${d.subject}\n${d.body}`;
  const bad: string[] = [];
  // No personal name anywhere (unless it's part of the business's own name).
  for (const w of PERSONAL()) if (new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text) && !new RegExp(`\\b${w}\\b`, "i").test(p.name)) bad.push(`Mentions a personal name ("${w}").`);
  if (p.slug && !d.body.includes(`/p/${p.slug}`)) bad.push("Link to their designs is missing or points to the wrong page.");
  if (/\/start\?plan=receptionist/.test(d.body)) bad.push("Promises a demo but links to the sign-up form.");
  if (/no setup fee/i.test(d.body)) bad.push("Says there's no setup fee, but the receptionist is $599 once.");
  if (p.slug) { const { data: biz } = await db.from("businesses").select("slug").eq("slug", p.slug).maybeSingle(); if (!biz) bad.push("The link goes to a page that doesn't exist."); }
  // Named if the full name, or its first two words as written ("As the", "Woof Gang"), appear anywhere.
  const words = p.name.trim().split(/\s+/);
  if (![p.name, words.slice(0, 2).join(" "), words.filter((w: string) => !/^(the|a|an)$/i.test(w)).slice(0, 2).join(" ")].some((n) => norm(n).length >= 4 && norm(text).includes(norm(n)))) bad.push("Doesn't mention the business by name.");
  if (d.channel !== "call") {
    if (!/populaceatelier\.com/i.test(d.body)) bad.push("Footer is missing the website.");
    if (!/no thanks/i.test(d.body)) bad.push("Missing the opt-out line.");
    if (/\[add your mailing address/i.test(d.body) || !process.env.BUSINESS_ADDRESS) res.issues.push({ level: "warn", what: "Mailing address isn't set (BUSINESS_ADDRESS in Vercel). It's required by law; a P.O. box works." });
    if (/\$\s?\d/.test(d.body)) bad.push("Quotes a price (emails shouldn't).");
    if (!d.to_email) res.issues.push({ level: "warn", what: "No email address to send to." });
    if (p.alt_emails) res.issues.push({ level: "warn", what: `They have more than one email (${[d.to_email, p.alt_emails].filter(Boolean).join(", ")}), often one per location. Pick the one for this location.` });
  }
  if (p.kind === "receptionist" && /six (website )?designs|six designs/i.test(text)) bad.push("Pitches website designs to a business that already has a website.");
  if (p.kind === "website" && !/design|website/i.test(text)) bad.push("Doesn't mention the website designs.");
  // AI reviewer: anything untrue, pushy or confusing? (flags only)
  const v = await ask<{ ok: boolean; problems?: string[] }>(`You review cold outreach before it's sent. Facts: business "${p.name}" (${p.trade}, ${p.city}); ${p.kind === "website" ? "it has no real website, and we built it six free website designs" : "it already has a website; " + (p.slug ? "we built a demo AI receptionist for it" : "we have not built it a demo yet, only a general demo phone line")}; sender is the studio "Populace Atelier" (no personal names allowed).
Message:\n"""\n${d.subject}\n\n${d.body}\n"""
List only real problems: claims beyond the facts, made-up details, wrong business details, a personal name, pushy or misleading wording, or anything confusing. If it's fine, say ok.
Reply ONLY as JSON: {"ok": true or false, "problems": ["short sentence each"]}`);
  if (v && v.ok === false) for (const x of (v.problems || []).slice(0, 3)) res.issues.push({ level: "warn", what: `Reviewer: ${x}` });

  if (bad.length && retry) { // rewrite it with the current wording, then check once more
    const n = await draftFor({ ...(p as Parameters<typeof draftFor>[0]), email: d.to_email || p.email });
    await db.from("email_drafts").update({ channel: n.channel, subject: n.subject, body: n.body }).eq("id", id);
    const again = await checkDraft(id, false);
    if (again.ok) { again.issues.unshift({ level: "fixed", what: `Rewritten: ${bad.join(" ")}` }); await save(again); await db.from("email_drafts").update({ qa: "ok", qa_note: again.issues.map((i) => i.what).join(" · ").slice(0, 600) }).eq("id", id); }
    return again;
  }
  for (const b of bad) res.issues.push({ level: "error", what: b });
  res.ok = !bad.length;
  await save(res);
  await db.from("email_drafts").update({ qa: res.ok ? (res.issues.length ? "warn" : "ok") : "fail", qa_note: res.issues.map((i) => i.what).join(" · ").slice(0, 600) }).eq("id", id);
  return res;
}

// ---------- 4) Receptionist checker ----------
export async function checkReceptionist(session: string): Promise<QAResult> {
  const db = supabase()!;
  const { data: r } = await db.from("receptionists").select("*").eq("session_id", session).maybeSingle();
  const res: QAResult = { kind: "receptionist", ref: session, label: "Receptionist", ok: false, issues: [] };
  if (!r) { res.issues.push({ level: "error", what: "Not set up yet." }); await save(res); return res; }
  const c = withDefaults((r.config || {}) as RecConfig);
  res.label = `${c.shopName || r.slug}: receptionist`;
  const biz = r.slug ? await getBusiness(r.slug) : null;
  const fixes: Partial<RecConfig> = {};
  if (biz && norm(biz.name) !== norm(c.shopName)) res.issues.push({ level: "warn", what: `Says "${c.shopName}" but the business is "${biz.name}".` });
  if (!c.shopName) res.issues.push({ level: "error", what: "No business name: callers wouldn't hear who they reached." });
  if (!c.openDays?.length) res.issues.push({ level: "error", what: "No open days set." });
  if (c.openTime && c.closeTime && c.openTime >= c.closeTime) res.issues.push({ level: "error", what: `Opens ${c.openTime} but closes ${c.closeTime}.` });
  if (!c.services.filter((s) => s.name).length && c.bookingType !== "questions") res.issues.push({ level: "error", what: "No services: it can't book or quote anything." });
  if (c.services.some((s) => (s as Service).est)) { fixes.services = c.services.map((s) => ((s as Service).est ? { ...s, price: "", est: undefined } : s)) as RecConfig["services"]; res.issues.push({ level: "fixed", what: "Removed estimated prices so it never quotes a guess to a caller." }); }
  const mode = c.transferMode || "desk";
  if (mode === "desk" && digits(c.deskLine).length !== 10 && digits(c.ownerCell).length !== 10) res.issues.push({ level: "warn", what: "No working transfer number: callers who ask for a person get a message taken instead." });
  if (mode === "owner" && digits(c.ownerCell).length !== 10) res.issues.push({ level: "warn", what: "Transfers go to the owner's cell, but no cell number is set." });
  if (c.alertMethod === "text" ? digits(c.alertContact).length !== 10 : !/@/.test(c.alertContact)) res.issues.push({ level: "warn", what: "Call alerts have nowhere valid to go." });
  if (!c.timezone) res.issues.push({ level: "warn", what: "No time zone: booking times could be off." });
  if (r.status === "live" && !(r.retell_agent_id && r.retell_llm_id && r.phone_number)) res.issues.push({ level: "error", what: "Marked live but it isn't fully connected (agent or number missing)." });
  if (r.status === "live" && (c.bookingType === "appointments" || c.bookingType === "reservations") && !r.google_refresh && c.calendar === "google") res.issues.push({ level: "warn", what: "Google Calendar isn't connected, so it takes booking details instead of booking." });
  if (Object.keys(fixes).length) await db.from("receptionists").update({ config: { ...c, ...fixes } }).eq("session_id", session);
  res.ok = !res.issues.some((i) => i.level === "error");
  await save(res);
  return res;
}

// ---------- Run over everything (in time-limited batches) ----------
export async function runQA(opts: { onlyNew?: boolean; limitMs?: number } = {}) {
  const db = supabase(); if (!db) return { done: 0, left: 0, failed: 0 };
  const start = Date.now(), limit = opts.limitMs ?? 45_000;
  const { data: seen } = await db.from("qa_checks").select("kind,ref,checked_at");
  const fresh = new Map((seen || []).map((x) => [`${x.kind}:${x.ref}`, Date.parse(x.checked_at)]));
  const since = Date.now() - (opts.onlyNew ? 365 * 864e5 : 6 * 3600e3); // full run: anything not checked in the last 6 hours
  const due = (k: string, ref: string) => (fresh.get(`${k}:${ref}`) || 0) < since;
  const [{ data: sites }, { data: drafts }, { data: recs }] = await Promise.all([
    db.from("businesses").select("slug").order("created_at", { ascending: false }).limit(1000),
    db.from("email_drafts").select("id,qa").eq("status", "draft").order("created_at", { ascending: false }).limit(1000),
    db.from("receptionists").select("session_id,slug").limit(1000),
  ]);
  // Sites first (emails link to them), then emails, then receptionists.
  const queue: [string, string][] = [
    ...(sites || []).filter((x) => due("site", x.slug)).map((x) => ["site", x.slug] as [string, string]),
    ...(drafts || []).filter((x) => !x.qa || due("email", x.id)).map((x) => ["email", x.id] as [string, string]),
    ...(recs || []).filter((x) => !isSample(x.slug || "") && due("receptionist", x.session_id)).map((x) => ["receptionist", x.session_id] as [string, string]), // test setups on the sample shops are skipped
  ];
  let done = 0, failed = 0;
  for (const [k, ref] of queue) {
    if (Date.now() - start > limit) break;
    const r = k === "site" ? await checkSite(ref).catch(() => null) : k === "email" ? await checkDraft(ref).catch(() => null) : await checkReceptionist(ref).catch(() => null);
    done++; if (r && !r.ok) failed++;
  }
  return { done, left: queue.length - done, failed };
}
