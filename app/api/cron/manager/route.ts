import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { getSettings, runProspecting } from "@/lib/prospect";
import { runQA } from "@/lib/qa";
import { beat, managerCheck } from "@/lib/manager";
import { adminAlert } from "@/lib/alerts";
import { runOutreach } from "@/lib/outreach";

export const maxDuration = 60;
export const dynamic = "force-dynamic";
// The manager, pinged every 15 minutes. It:
//  1) restarts the business finder when it's switched on but behind (or its last run hit an error),
//  2) checks every job and their work, 3) emails you when something needs you (at most every 6 hours).
//  4) sends a few approved outreach emails, only if you switched sending on (rules in lib/outreach.ts).
// Never turns a job on that you switched off.
export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = supabase(); if (!db) return NextResponse.json({ ok: false });
  const s = await getSettings();
  let action = "all good";
  const minsSince = s.last_run ? (Date.now() - Date.parse(s.last_run)) / 60_000 : Infinity;
  const errored = !!s.last_report?.note && !/Daily limit|switched off/.test(s.last_report.note);
  if (s.enabled && s.city && (minsSince >= 14 || errored)) {
    const r = await runProspecting();
    await beat("prospect", !r.note || /Daily limit/.test(r.note), r.note || `${r.found} found`);
    action = r.note ? `finder: ${r.note}` : `ran the finder: ${r.found} new, ${r.drafts} drafts`;
  }
  // Quality checks for anything new (sites, emails, receptionists), with whatever time is left.
  const qa = await runQA({ onlyNew: true, limitMs: action === "all good" ? 25_000 : 8_000 }).catch(() => null);
  if (qa?.done) action += ` · checked ${qa.done}${qa.failed ? ` (${qa.failed} need a look)` : ""}`;
  const mail = await runOutreach(12_000).catch((e) => { console.error("outreach", e); return null; });
  if (mail?.sent) action += ` · sent ${mail.sent} email${mail.sent === 1 ? "" : "s"}`;
  if (mail?.failed) action += ` · ${mail.failed} email${mail.failed === 1 ? "" : "s"} failed`;
  if (mail?.note?.startsWith("Three")) await adminAlert("outreach", mail.note).catch(() => {});
  const checks = await managerCheck();
  const bad = checks.filter((c) => c.level === "bad" && c.name !== "Manager");
  await beat("manager", !bad.length, action);
  if (bad.length) {
    const { data: last } = await db.from("job_runs").select("ran_at").eq("job", "manager_alert").maybeSingle();
    if (!last || Date.now() - Date.parse(last.ran_at) > 6 * 3600_000) {
      await adminAlert("manager", "Manager: needs your attention · " + bad.map((c) => `${c.name}: ${c.detail}`).join(" · ")).catch(() => {});
      await beat("manager_alert", true, "sent");
    }
  }
  return NextResponse.json({ ok: true, action, checks });
}
