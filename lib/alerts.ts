import { supabase } from "@/lib/data";
import { sendEmail, siteUrl } from "@/lib/email";
import { getOrder } from "@/lib/orders";

// Something you need to act on: saved on /admin and emailed to ADMIN_EMAIL.
export async function adminAlert(kind: string, message: string, sessionId?: string | null) {
  const db = supabase();
  if (db) {
    // Don't repeat the same open alert.
    const { data: dup } = await db.from("alerts").select("id").eq("kind", kind).eq("message", message).is("resolved_at", null).limit(1);
    if (dup?.length) return;
    await db.from("alerts").insert({ kind, message: message.slice(0, 1000), session_id: sessionId || null });
  }
  if (process.env.ADMIN_EMAIL) await sendEmail(process.env.ADMIN_EMAIL, `[Populace] ${kind.replace(/_/g, " ")}`, [message, { link: siteUrl() + "/admin", label: "Open admin" }]);
}

// Just an email to you, no action needed (new sales).
export async function adminNote(subject: string, lines: string[]) {
  if (process.env.ADMIN_EMAIL) await sendEmail(process.env.ADMIN_EMAIL, `[Populace] ${subject}`, [...lines, { link: siteUrl() + "/admin", label: "Open admin" }]);
}

// Emails the shop owner: their alert email if they gave one, else the email on their order.
export async function notifyOwner(sessionId: string, subject: string, lines: (string | { link: string; label: string })[]) {
  const db = supabase(); if (!db) return false;
  const [{ data: rec }, { data: ord }] = await Promise.all([
    db.from("receptionists").select("config").eq("session_id", sessionId).maybeSingle(),
    db.from("orders").select("email").eq("session_id", sessionId).maybeSingle(),
  ]);
  const c = (rec?.config || {}) as { alertContact?: string };
  const to = c.alertContact && c.alertContact.includes("@") ? c.alertContact : ord?.email || (await getOrder(sessionId))?.email || "";
  return to ? sendEmail(to, subject, lines) : false;
}
