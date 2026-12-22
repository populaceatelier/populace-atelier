import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { supabase } from "@/lib/data";
import { provision } from "@/lib/provision";
import { notifyOwner } from "@/lib/alerts";
import { siteUrl } from "@/lib/email";

// Admin only: create or update a shop's receptionist in Retell.
// "Go live" = create it, buy its number, and email the owner the number with the forwarding step.
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const form = await req.formData();
  const session = String(form.get("session") || "");
  const goLive = form.get("golive") === "1";
  const db = supabase();
  if (!db || !session) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  let msg = "Done";
  try {
    const r = await provision(session, { buyNumber: goLive || form.get("buy") === "1" });
    msg = `Done. Agent ${r.agentId}${r.phone ? ", number " + r.phone : ""}`;
    if (goLive && r.phone) {
      const pretty = r.phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
      const sent = await notifyOwner(session, "Your AI receptionist is live", [
        `Your AI receptionist is ready. Its number is ${pretty}.`,
        "Last step (2 minutes): forward your shop's main number to it, so it answers your calls. Your setup page shows the exact code for your phone company and checks it works.",
        { link: `${siteUrl()}/welcome?session_id=${encodeURIComponent(session)}#forwarding`, label: "Finish: turn on call forwarding" },
        "Try it first: call " + pretty + " from your cell.",
      ]);
      msg += sent ? ". Owner emailed their number and forwarding steps." : ". (Couldn't email the owner: email isn't set up or no email on file.)";
    }
  } catch (e) { msg = "Error: " + (e instanceof Error ? e.message : String(e)); }
  return NextResponse.redirect(new URL("/admin?msg=" + encodeURIComponent(msg), req.url), 303);
}
