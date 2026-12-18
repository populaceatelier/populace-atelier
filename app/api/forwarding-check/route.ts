import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { supabase } from "@/lib/data";

// Setup step 7: did a call reach the receptionist since the owner pressed "Check it for me"?
export async function GET(req: Request) {
  const u = new URL(req.url); const session = u.searchParams.get("session") || ""; const since = Number(u.searchParams.get("since")) || 0;
  if (!(await getOrder(session))) return NextResponse.json({ error: "Not found" }, { status: 403 });
  const db = supabase(); if (!db) return NextResponse.json({ heard: false });
  const from = new Date(Math.max(since - 15_000, Date.now() - 15 * 60_000)).toISOString();
  const { data } = await db.from("calls").select("call_id,started_at").eq("session_id", session).gte("started_at", from).limit(1);
  return NextResponse.json({ heard: !!data?.length });
}
