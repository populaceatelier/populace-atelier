import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";
import { deleteAgent, deleteLlm, deleteNumber, setNumberAgent } from "@/lib/retell";

// Admin only: pause, resume, remove from Retell, or delete a setup. Destructive actions need "DELETE" typed.
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const f = await req.formData();
  const session = String(f.get("session") || ""), action = String(f.get("action") || ""), confirm = String(f.get("confirm") || "");
  const db = supabase(); if (!db || !session) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { data: r } = await db.from("receptionists").select("*").eq("session_id", session).maybeSingle();
  const go = (msg: string) => NextResponse.redirect(new URL("/admin?msg=" + encodeURIComponent(msg), req.url), 303);
  if (!r) return go("Error: setup not found");
  try {
    if (action === "pause") {
      if (r.phone_number) await setNumberAgent(r.phone_number, null);
      await db.from("receptionists").update({ status: "paused" }).eq("session_id", session);
      return go("Paused. Calls to their AI number won't be answered until you resume.");
    }
    if (action === "resume") {
      if (r.phone_number && r.retell_agent_id) await setNumberAgent(r.phone_number, r.retell_agent_id);
      await db.from("receptionists").update({ status: r.phone_number ? "live" : "submitted" }).eq("session_id", session);
      return go("Resumed.");
    }
    if (confirm !== "DELETE") return go("Error: type DELETE to confirm. Nothing was changed.");
    if (action === "remove" || action === "delete") {
      if (r.phone_number) await deleteNumber(r.phone_number).catch(() => {});
      if (r.retell_agent_id) await deleteAgent(r.retell_agent_id).catch(() => {});
      if (r.retell_llm_id) await deleteLlm(r.retell_llm_id).catch(() => {});
      await db.from("receptionists").update({ retell_agent_id: null, retell_llm_id: null, phone_number: null, status: "submitted" }).eq("session_id", session);
      if (action === "delete") { await db.from("receptionists").delete().eq("session_id", session); return go("Setup deleted, and removed from Retell."); }
      return go("Removed from Retell (agent and number). Their answers are kept, so you can Create in Retell again.");
    }
    return go("Error: unknown action");
  } catch (e) { return go("Error: " + (e instanceof Error ? e.message : String(e))); }
}
