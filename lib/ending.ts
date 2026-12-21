import { supabase } from "@/lib/data";
import { billOnCancel } from "@/lib/overage";
import { pauseToShop } from "@/lib/provision";
import { notifyOwner } from "@/lib/alerts";

// A receptionist plan has fully ended (no paid days left): charge any extra minutes this month,
// then stop the AI. Calls pass straight to the shop, so nothing more lands on the Retell bill.
// Returns a short note for the admin alert.
export async function endReceptionist(sessionId: string) {
  const db = supabase(); if (!db) return " Database unavailable: pause it on /admin.";
  let note = "";
  const bill = await billOnCancel(sessionId).catch(() => ({ charged: false, cents: 0 }));
  if (bill.cents) note += bill.charged ? ` Charged their final extra minutes ($${(bill.cents / 100).toFixed(2)}).` : ` Couldn't charge their final extra minutes ($${(bill.cents / 100).toFixed(2)}): check alerts.`;
  const { data: rr } = await db.from("receptionists").select("phone_number,status").eq("session_id", sessionId).maybeSingle();
  await db.from("receptionists").update({ end_at: null }).eq("session_id", sessionId);
  if (!rr?.phone_number || rr.status === "paused") return note;
  const target = await pauseToShop(sessionId).then((t) => t || "").catch(() => null);
  if (target === null) return note + " Couldn't pause their receptionist automatically: PAUSE IT on /admin.";
  await notifyOwner(sessionId, "Your AI receptionist has been turned off", [
    "Your plan has ended, so your AI receptionist is no longer answering or booking.",
    target ? "So you don't miss anyone, calls to it are being passed to your shop line for now." : "Calls forwarded to it can't reach you right now.",
    "Please turn off call forwarding on your main number today (in your phone's settings, or ask your phone company to \"turn off call forwarding\").",
    "Want it back? Just reply to this email.",
  ]).catch(() => {});
  return note + ` Receptionist paused automatically${target ? "; calls now go straight to their shop line" : ""}. Once they've turned off call forwarding, remove it from Retell on /admin to stop the number fee.`;
}

// Plans that were cancelled early but had paid days left: end them once those days run out (daily check).
export async function endDuePlans() {
  const db = supabase(); if (!db) return 0;
  const { data } = await db.from("receptionists").select("session_id").not("end_at", "is", null).lte("end_at", new Date().toISOString()).limit(200);
  for (const r of data || []) await endReceptionist(r.session_id).catch((e) => console.error("end plan", r.session_id, e));
  return (data || []).length;
}
