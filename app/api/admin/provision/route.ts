import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";
import { provision } from "@/lib/provision";

// Admin only: save calendar details and create or update a shop's receptionist in Retell.
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const form = await req.formData();
  const session = String(form.get("session") || "");
  const db = supabase();
  if (!db || !session) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const calKey = String(form.get("cal_api_key") || "").trim();
  const calId = parseInt(String(form.get("cal_event_type_id") || ""), 10);
  if (calKey || Number.isFinite(calId)) await db.from("receptionists").update({ ...(calKey ? { cal_api_key: calKey } : {}), ...(Number.isFinite(calId) ? { cal_event_type_id: calId } : {}) }).eq("session_id", session);
  let msg = "Done";
  try { const r = await provision(session, { buyNumber: form.get("buy") === "1" }); msg = `Done. Agent ${r.agentId}${r.phone ? ", number " + r.phone : ""}`; }
  catch (e) { msg = "Error: " + (e instanceof Error ? e.message : String(e)); }
  return NextResponse.redirect(new URL("/admin?msg=" + encodeURIComponent(msg), req.url), 303);
}
