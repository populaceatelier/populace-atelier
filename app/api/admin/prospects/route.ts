import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";
import { getSettings, saveSettings, runProspecting, draftFor, rewriteDrafts, withDemoPage } from "@/lib/prospect";
import { placesReady } from "@/lib/places";
import { managerCheck } from "@/lib/manager";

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
  return NextResponse.json({ manager, settings, prospects: prospects || [], drafts: drafts || [], ready: { places: placesReady(), ai: !!process.env.ANTHROPIC_API_KEY, address: !!process.env.BUSINESS_ADDRESS, tables: !error } });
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
    await db.from("email_drafts").update({ subject: String(b.subject || "").slice(0, 200), body: String(b.body || "").slice(0, 5000), to_email: b.to ? String(b.to).slice(0, 200) : null }).eq("id", b.id);
    return NextResponse.json({ ok: true });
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
