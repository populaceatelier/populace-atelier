import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";
import { runQA, checkSite, checkDraft, checkReceptionist } from "@/lib/qa";

export const maxDuration = 60;
// Admin only. GET: latest check results. POST {action:"run"}: check the next batch. POST {action:"check", kind, ref}: re-check one.
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Admin only" }, { status: 401 });
  const db = supabase(); if (!db) return NextResponse.json({ error: "Database not connected" }, { status: 503 });
  const { data } = await db.from("qa_checks").select("kind,ref,label,ok,issues,checked_at").order("checked_at", { ascending: false }).limit(1500);
  return NextResponse.json({ checks: data || [] });
}
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Admin only" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (b.action === "run") return NextResponse.json(await runQA({ limitMs: 45_000 }));
  if (b.action === "check" && typeof b.ref === "string") {
    const r = b.kind === "site" ? await checkSite(b.ref) : b.kind === "email" ? await checkDraft(b.ref) : await checkReceptionist(b.ref);
    return NextResponse.json(r);
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
