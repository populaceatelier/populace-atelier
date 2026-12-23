import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";
import { deleteAgent, deleteLlm, deleteNumber, setNumberAgent } from "@/lib/retell";
import { pauseToShop, removePauseAgent } from "@/lib/provision";
import { notifyOwner } from "@/lib/alerts";
import { ADDONS, isAddon } from "@/lib/addons";

// How to turn call forwarding off, by phone company (same codes as setup step 7).
const OFF: Record<string, string> = { verizon: "*73", att: "##21#", tmobile: "##21#", landline: "*73" };

// Admin only: pause, resume, remove from Retell, or delete a setup. Destructive actions need "DELETE" typed.
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const f = await req.formData();
  const session = String(f.get("session") || ""), action = String(f.get("action") || ""), confirm = String(f.get("confirm") || "");
  const db = supabase();
  const go0 = (msg: string) => NextResponse.redirect(new URL("/admin?msg=" + encodeURIComponent(msg), req.url), 303);
  if (db && action === "resolve") {
    const id = Number(f.get("alert")); if (id) await db.from("alerts").update({ resolved_at: new Date().toISOString() }).eq("id", id);
    return go0("Alert cleared.");
  }
  if (db && (action === "addon-on" || action === "addon-off")) {
    const addon = String(f.get("addon") || ""); if (!session || !isAddon(addon)) return go0("Error: add-on not found.");
    const { error } = await db.from("addons").update({ status: action === "addon-on" ? "active" : "requested" }).eq("session_id", session).eq("addon", addon);
    return go0(error ? "Error: couldn't update that add-on." : `${ADDONS[addon].name} is ${action === "addon-on" ? "on" : "off"} for that shop.`);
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
      // Callers are passed straight to the shop instead of hearing nothing, and the owner is told how to undo forwarding.
      const target = r.phone_number ? await pauseToShop(session) : "";
      if (!r.phone_number) await db.from("receptionists").update({ status: "paused" }).eq("session_id", session);
      const alertId = Number(f.get("alert")); if (alertId) await db.from("alerts").update({ resolved_at: new Date().toISOString() }).eq("id", alertId);
      const c = (r.config || {}) as { carrier?: string; shopName?: string };
      const off = OFF[c.carrier || ""];
      const pretty = (n: string) => n.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
      const emailed = r.phone_number ? await notifyOwner(session, "Your AI receptionist is paused: please turn off call forwarding", [
        `Your AI receptionist for ${c.shopName || "your shop"} is paused, so it's no longer answering or booking.`,
        target ? `So you don't miss anyone, calls are being passed to ${pretty(target)} for now.` : "Calls forwarded to it can't reach you right now, so please do the step below today.",
        off ? `To get calls ringing on your shop phone again, dial ${off} from your shop phone and wait for the tone. That's it.`
            : "To get calls ringing on your shop phone again, turn off call forwarding on your main number (in your phone system's settings, or ask your phone company to \"turn off call forwarding\").",
        "Want it back on? Just reply to this email.",
      ]) : false;
      return go(`Paused.${target ? ` Calls now go straight to ${pretty(target)}.` : r.phone_number ? " No shop number on file, so callers hear a short 'try again later' message: call the owner." : ""}${emailed ? " Owner emailed how to turn off forwarding." : r.phone_number ? " (Couldn't email the owner: tell them to turn off call forwarding.)" : ""}`);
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
      await removePauseAgent(r);
      if (action === "delete") {
        const { error } = await db.from("receptionists").delete().eq("session_id", session);
        if (error) return go("Error: couldn't delete (" + error.message + ")");
        await db.from("bookings").delete().eq("session_id", session);
        await db.from("time_off").delete().eq("session_id", session);
        return go(`Deleted ${r.config?.shopName || "the setup"}.`);
      }
      const { error } = await db.from("receptionists").update({ retell_agent_id: null, retell_llm_id: null, pause_agent_id: null, pause_llm_id: null, phone_number: null, status: "submitted" }).eq("session_id", session);
      if (error) return go("Error: " + error.message);
      return go("Removed from Retell (agent and number). Their answers are kept, so you can Create in Retell again.");
    }
    return go("Error: unknown action");
  } catch (e) { return go("Error: " + (e instanceof Error ? e.message : String(e))); }
}
