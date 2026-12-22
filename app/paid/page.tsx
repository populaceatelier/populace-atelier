import { confirmPayLink } from "@/lib/pay";
import { supabase } from "@/lib/data";
import { notifyOwner } from "@/lib/alerts";
import { sendText } from "@/lib/sms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Payment", robots: { index: false } };

// Where a caller lands after the secure text link. Confirms with Stripe, then tells the shop.
export default async function Paid(props: { searchParams: Promise<{ l?: string; cs?: string }> }) {
  const searchParams = await props.searchParams;
  const r = await confirmPayLink(searchParams.l || "", searchParams.cs || "").catch(() => null);
  if (r?.fresh) {
    const { data: rec } = (await supabase()?.from("receptionists").select("config").eq("session_id", r.sessionId).maybeSingle()) || { data: null };
    const c = (rec?.config || {}) as { alertMethod?: string; alertContact?: string };
    const what = r.purpose === "card_on_file" ? `${r.name} saved a card on file` : `${r.name} paid $${((r.amount || 0) / 100).toFixed(2)} (${r.purpose.replace("_", " ")})`;
    const d = (c.alertContact || "").replace(/\D/g, "");
    if (!(c.alertMethod === "text" && d.length >= 10 && (await sendText(d, `Payment received: ${what}. See it in your Stripe dashboard.`))))
      await notifyOwner(r.sessionId, `Payment received: ${what}`, [`${what}. The money goes to your Stripe account.`]).catch(() => {});
  }
  const ok = r?.done;
  return (
    <main className="paid"><div className="paid-card">
      <div className={`paid-mark ${ok ? "ok" : ""}`} aria-hidden="true">{ok ? "✓" : "!"}</div>
      <h1>{ok ? (r?.purpose === "card_on_file" ? "Your card is saved" : "Payment received") : "Not finished yet"}</h1>
      <p>{ok ? `Thanks${r?.name ? `, ${r.name.split(" ")[0]}` : ""}. ${r?.shop} has been notified${r?.purpose === "card_on_file" ? ". You weren't charged." : "."}` : "It looks like the payment didn't go through. You can open the link from your text again, or pay in person."}</p>
      <p className="paid-small">Payments are processed securely by Stripe. You can close this page.</p>
    </div></main>
  );
}
