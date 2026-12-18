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
  let msg = "Done";
  try { const r = await provision(session, { buyNumber: form.get("buy") === "1" }); msg = `Done. Agent ${r.agentId}${r.phone ? ", number " + r.phone : ""}`; }
  catch (e) { msg = "Error: " + (e instanceof Error ? e.message : String(e)); }
  return NextResponse.redirect(new URL("/admin?msg=" + encodeURIComponent(msg), req.url), 303);
}
