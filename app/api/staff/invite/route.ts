import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { supabase } from "@/lib/data";
import { makeStaffToken } from "@/lib/staffInvite";
import { siteUrl } from "@/lib/email";

// Owner asks for a staff member's private "set your hours" link (valid 30 days).
export async function GET(req: Request) {
  const u = new URL(req.url); const session = u.searchParams.get("session") || "", name = (u.searchParams.get("name") || "").slice(0, 60);
  if (!(await getOrder(session))) return NextResponse.json({ error: "Not found" }, { status: 403 });
  const db = supabase(); if (!db) return NextResponse.json({ error: "Not available" }, { status: 503 });
  const { data } = await db.from("receptionists").select("config").eq("session_id", session).maybeSingle();
  const staff = (data?.config?.staff || []) as { name: string }[];
  if (!staff.some((s) => s.name === name)) return NextResponse.json({ error: "Save first, then send the invite." }, { status: 400 });
  return NextResponse.json({ url: `${siteUrl()}/staff?t=${encodeURIComponent(makeStaffToken(session, name))}` });
}
