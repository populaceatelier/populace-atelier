import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";
import { getSettings, saveSettings, runProspecting, draftFor, rewriteDrafts, withDemoPage } from "@/lib/prospect";
import { placesReady } from "@/lib/places";
import { managerCheck } from "@/lib/manager";
import { adminAlert } from "@/lib/alerts";
import { checkDraft } from "@/lib/qa";
import { cleanEmail, deliver, draftHash, inboxes, outreachStatus, runOutreach, unsubscribe, MAX_PER_INBOX } from "@/lib/outreach";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = supabase();
  const settings = await getSettings();
  const [{ data: prospects, error }, { data: drafts }] = db ? await Promise.all([
    db.from("prospects").select("*").order("created_at", { ascending: false }).limit(300),
    db.from("email_drafts").select("*").order("created_at", { ascending: false }).limit(300),
  ]) : [{ data: [], error: null }, { data: [] }];
  const manager = await managerCheck().catch(() => []);
  const outreach = await outreachStatus();
  const list = (drafts || []).map(({ approved_hash, ...d }) => ({ ...d, approved: !!approved_hash && approved_hash === draftHash(d as Parameters<typeof draftHash>[0]) }));
  return NextResponse.json({ manager, settings, outreach, prospects: prospects || [], drafts: list, ready: { places: placesReady(), ai: !!process.env.ANTHROPIC_API_KEY, address: !!process.env.BUSINESS_ADDRESS, tables: !error } });
}

export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const db = supabase(); if (!db) return NextResponse.json({ error: "Database not connected" }, { status: 500 });
  if (b.action === "save") return NextResponse.json(await saveSettings(b.settings || {}));
  if (b.action === "run") return NextResponse.json(await runProspecting(true));
  if (b.action === "draft-status" && typeof b.id === "string" && ["sent", "skipped", "draft"].includes(b.status)) {
    await db.from("email_drafts").update({ status: b.status, sent_at: b.status === "sent" ? new Date().toISOString() : null }).eq("id", b.id);
    const { data: d } = await db.from("email_drafts").select("prospect_id").eq("id", b.id).maybeSingle();
    if (d) await db.from("prospects").update({ status: b.status === "draft" ? "drafted" : b.status }).eq("id", d.prospect_id);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "edit-draft" && typeof b.id === "string") {
    const next = { subject: String(b.subject || "").slice(0, 200), body: String(b.body || "").slice(0, 5000), to_email: b.to ? String(b.to).slice(0, 200) : null };
    const { data: was } = await db.from("email_drafts").select("subject,body,to_email").eq("id", b.id).maybeSingle();
    await db.from("email_drafts").update(next).eq("id", b.id);
    if (was && (was.subject !== next.subject || was.body !== next.body || (was.to_email || null) !== next.to_email)) await db.from("email_drafts").update({ qa: null, qa_note: null }).eq("id", b.id); // changed: needs a fresh check
    return NextResponse.json({ ok: true });
  }
  // ---- Email agent ----
  if (b.action === "outreach-save") {
    const st = await outreachStatus();
    if (b.on && !st.ready) return NextResponse.json({ error: st.missing[0] });
    const patch: Record<string, unknown> = {};
    if (typeof b.on === "boolean") patch.auto_send = b.on;
    if (typeof b.perInbox === "number") patch.send_per_inbox = Math.max(1, Math.min(MAX_PER_INBOX, Math.round(b.perInbox) || 20));
    const { error } = await db.from("prospect_settings").upsert({ id: 1, ...patch });
    return NextResponse.json(error ? { error: "Run the database update first (migration-2026-12-23.sql)." } : { ok: true });
  }
  if (b.action === "approve" && typeof b.id === "string") {
    const { data: d } = await db.from("email_drafts").select("to_email,subject,body").eq("id", b.id).maybeSingle();
    if (!d) return NextResponse.json({ error: "Draft not found." }, { status: 404 });
    if (b.on !== false && !cleanEmail(d.to_email)) return NextResponse.json({ error: "Add an email address first." });
    const { error } = await db.from("email_drafts").update({ approved_hash: b.on === false ? null : draftHash(d), send_error: null }).eq("id", b.id);
    if (error) return NextResponse.json({ error: "Run the database update first (migration-2026-12-23.sql)." });
    // Check it now if it hasn't been checked since the last change. "false" = report problems, don't rewrite what you approved.
    if (b.on !== false) {
      const { data: q } = await db.from("email_drafts").select("qa").eq("id", b.id).maybeSingle();
      const res = q?.qa === "ok" || q?.qa === "warn" ? null : await checkDraft(b.id, false);
      if (res && !res.ok) return NextResponse.json({ error: `This won't send yet: ${res.issues.filter((i) => i.level === "error").map((i) => i.what).join(" ")}` });
    }
    return NextResponse.json({ ok: true });
  }
  if (b.action === "never-email") {
    const e = cleanEmail(b.email); if (!e) return NextResponse.json({ error: "That doesn't look like an email address." });
    return NextResponse.json((await unsubscribe(e)) ? { ok: true } : { error: "Couldn't save that. Try again." });
  }
  // Sends one sample to you (ADMIN_EMAIL) from each inbox, so you can see it lands and isn't in spam.
  if (b.action === "outreach-test") {
    const to = cleanEmail(process.env.ADMIN_EMAIL), boxes = inboxes();
    if (!to) return NextResponse.json({ error: "Add ADMIN_EMAIL in Vercel first." });
    if (!boxes.length) return NextResponse.json({ error: "Add OUTREACH_INBOXES in Vercel first." });
    const res = await Promise.all(boxes.map((x) => deliver(x, to, "Test from your email agent", `This is a test from ${x.user}. If you can read it in your inbox (not spam), it works.\n`).then(() => "", (e) => `${x.user}: ${e instanceof Error ? e.message : "failed"}`)));
    const bad = res.filter(Boolean);
    return NextResponse.json(bad.length ? { error: bad.join(" · ").slice(0, 400) } : { ok: true, to });
  }
  if (b.action === "outreach-run") {
    const r = await runOutreach(40_000);
    if (r.note?.startsWith("Three")) await adminAlert("outreach", r.note).catch(() => {});
    return NextResponse.json(r);
  }
  if (b.action === "rewrite-all") return NextResponse.json(await rewriteDrafts());
  if (b.action === "redraft" && typeof b.prospectId === "string") {
    const { data: p } = await db.from("prospects").select("id,place_id,name,trade,city,phone,website,rating,review_count,kind,slug,email").eq("id", b.prospectId).maybeSingle();
    if (!p) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const d = await draftFor(await withDemoPage(p));
    await db.from("email_drafts").insert({ prospect_id: p.id, channel: d.channel, to_email: p.email, subject: d.subject, body: d.body });
    return NextResponse.json({ ok: true });
  }
  // Set aside: off the send list (its unsent drafts too), with a reason. Restore puts it back.
  if (b.action === "set-aside" && typeof b.prospectId === "string") {
    const reason = String(b.reason || "Won't work").slice(0, 120);
    const { error } = await db.from("prospects").update({ status: "set_aside", set_aside_reason: reason }).eq("id", b.prospectId);
    if (error) await db.from("prospects").update({ status: "set_aside" }).eq("id", b.prospectId); // database update not run yet
    await db.from("email_drafts").update({ status: "skipped" }).eq("prospect_id", b.prospectId).eq("status", "draft");
    return NextResponse.json({ ok: true });
  }
  if (b.action === "restore" && typeof b.prospectId === "string") {
    const { data: ds } = await db.from("email_drafts").select("id").eq("prospect_id", b.prospectId).eq("status", "skipped");
    await db.from("email_drafts").update({ status: "draft" }).eq("prospect_id", b.prospectId).eq("status", "skipped");
    const { error } = await db.from("prospects").update({ status: ds?.length ? "drafted" : "new", set_aside_reason: null }).eq("id", b.prospectId);
    if (error) await db.from("prospects").update({ status: ds?.length ? "drafted" : "new" }).eq("id", b.prospectId);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "skip-prospect" && typeof b.prospectId === "string") {
    await db.from("prospects").update({ status: "skipped" }).eq("id", b.prospectId);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
