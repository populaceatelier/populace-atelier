import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";
import { deleteAgent, deleteLlm, deleteNumber, setNumberAgent } from "@/lib/retell";

// Admin only: pause, resume, remove from Retell, or delete a setup. Destructive actions need "DELETE" typed.
export async function POST(req: Request) {
  if (!isAdmin()) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const f = await req.formData();
  const session = String(f.get("session") || ""), action = String(f.get("action") || ""), confirm = String(f.get("confirm") || "");
  const db = supabase();
  const go0 = (msg: string) => NextResponse.redirect(new URL("/admin?msg=" + encodeURIComponent(msg), req.url), 303);
  if (db && action === "resolve") {
    const id = Number(f.get("alert")); if (id) await db.from("alerts").update({ resolved_at: new Date().toISOString() }).eq("id", id);
    return go0("Alert cleared.");
  }
  if (db && action === "bulk-delete") {
    const ids = f.getAll("sessions").map(String).filter(Boolean).slice(0, 100);
    if (confirm !== "DELETE") return go0("Error: type DELETE to confirm. Nothing was changed.");
    if (!ids.length) return go0("Error: tick at least one setup first.");
    const { data: rows } = await db.from("receptionists").select("session_id,retell_agent_id,phone_number").in("session_id", ids);
    const safe = (rows || []).filter((x) => !x.retell_agent_id && !x.phone_number).map((x) => x.session_id);
    const skipped = ids.length - safe.length;
    if (safe.length) {
      const { error } = await db.from("receptionists").delete().in("session_id", safe);
      if (error) return go0("Error: couldn't delete (" + error.message + ")");
      await db.from("bookings").delete().in("session_id", safe);
      await db.from("time_off").delete().in("session_id", safe);
    }
    return go0(`Deleted ${safe.length} setup${safe.length === 1 ? "" : "s"}.` + (skipped ? ` Skipped ${skipped} that are live in Retell (remove those one at a time).` : ""));
  }
  if (!db || !session) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { data: r } = await db.from("receptionists").select("*").eq("session_id", session).maybeSingle();
  const go = (msg: string) => NextResponse.redirect(new URL("/admin?msg=" + encodeURIComponent(msg), req.url), 303);
  if (!r) return go("Error: setup not found");
  try {
    if (action === "pause") {
      if (r.phone_number) await setNumberAgent(r.phone_number, null);
      await db.from("receptionists").update({ status: "paused" }).eq("session_id", session);
      const alertId = Number(f.get("alert")); if (alertId) await db.from("alerts").update({ resolved_at: new Date().toISOString() }).eq("id", alertId);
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
      if (action === "delete") {
        const { error } = await db.from("receptionists").delete().eq("session_id", session);
        if (error) return go("Error: couldn't delete (" + error.message + ")");
        await db.from("bookings").delete().eq("session_id", session);
        await db.from("time_off").delete().eq("session_id", session);
        return go(`Deleted ${r.config?.shopName || "the setup"}.`);
      }
      const { error } = await db.from("receptionists").update({ retell_agent_id: null, retell_llm_id: null, phone_number: null, status: "submitted" }).eq("session_id", session);
      if (error) return go("Error: " + error.message);
      return go("Removed from Retell (agent and number). Their answers are kept, so you can Create in Retell again.");
    }
    return go("Error: unknown action");
  } catch (e) { return go("Error: " + (e instanceof Error ? e.message : String(e))); }
}
