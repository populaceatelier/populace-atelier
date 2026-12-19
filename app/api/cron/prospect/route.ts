import { NextResponse } from "next/server";
import { runProspecting } from "@/lib/prospect";
import { adminAlert } from "@/lib/alerts";

export const maxDuration = 60;
// Daily prospecting run (Vercel Cron, see vercel.json). Does nothing while switched off in Admin → Prospects.
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const r = await runProspecting();
  if (r.found) await adminAlert("prospects", `Prospecting found ${r.found} new businesses: ${r.built} got designs, ${r.emails} emails found, ${r.drafts} drafts ready to review.`).catch(() => {});
  return NextResponse.json(r);
}
