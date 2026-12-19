import { NextResponse } from "next/server";
import { runProspecting } from "@/lib/prospect";
import { adminAlert } from "@/lib/alerts";
import { beat, managerCheck } from "@/lib/manager";

export const maxDuration = 60;
// Daily prospecting run (Vercel Cron, see vercel.json). Does nothing while switched off in Admin → Prospects.
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const r = await runProspecting();
  await beat("prospect", !r.note || r.note.includes("switched off"), r.note || `${r.found} found`);
  // The manager reviews everything and emails you if anything needs attention.
  const checks = await managerCheck();
  const issues = checks.filter((c) => c.level !== "ok");
  if (issues.length) await adminAlert("manager", "Manager report: " + issues.map((c) => `${c.level === "bad" ? "❗" : "⚠️"} ${c.name}: ${c.detail}`).join(" · ")).catch(() => {});
  if (r.found) await adminAlert("prospects", `Prospecting found ${r.found} new businesses: ${r.built} got designs, ${r.emails} emails found, ${r.drafts} drafts ready to review.`).catch(() => {});
  return NextResponse.json(r);
}
