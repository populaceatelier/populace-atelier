import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { verify } from "@/lib/secret";
import { parseDay, parseTime, say, localParts } from "@/lib/tz";
import { suggest, book, upcomingFor, cancelBooking, describe, matchStaff, serviceMinutes, type Ctx } from "@/lib/booking";
import { withDefaults, type RecConfig } from "@/lib/receptionist";
import { sendPayLink, type Purpose } from "@/lib/pay";
import { sendText } from "@/lib/sms";
import { notifyOwner } from "@/lib/alerts";

const dollars = (n: number) => "$" + (n / 100).toFixed(2).replace(/\.00$/, "");
const priceOf = (c: RecConfig, item: string) => {
  const it = item.toLowerCase().trim();
  const hit = c.services.find((x) => x.name.toLowerCase() === it) || c.services.find((x) => it.includes(x.name.toLowerCase()) || x.name.toLowerCase().includes(it));
  const n = parseFloat((hit?.price || "").replace(/[^\d.]/g, "")); return hit && Number.isFinite(n) && n > 0 ? { name: hit.name, cents: Math.round(n * 100) } : null;
};
// Tells the owner by text (if that's how they want alerts) or email.
async function tellOwner(sid: string, c: RecConfig, subject: string, lines: string[]) {
  const d = (c.alertContact || "").replace(/\D/g, "");
  if (c.alertMethod === "text" && d.length >= 10 && (await sendText(d, `${subject}\n${lines.join("\n")}`.slice(0, 560)))) return;
  await notifyOwner(sid, subject, [...lines, { link: `${process.env.SITE_URL || "https://populaceatelier.com"}/app`, label: "Open your app" }]).catch(() => {});
}

// Retell calls these during a phone call: check_availability, book_appointment, cancel_appointment.
// Each shop's tool URL carries its id and a signature, so nobody else can call it.
const reply = (text: string) => NextResponse.json({ result: text });

export async function POST(req: Request) {
  const u = new URL(req.url);
  const sid = u.searchParams.get("sid") || "", sig = u.searchParams.get("sig") || "", fn = u.searchParams.get("fn") || "";
  if (!sid || !verify(sid, sig)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const args = (body?.args && typeof body.args === "object" ? body.args : body) as Record<string, unknown>;
  const callerPhone = String(body?.call?.from_number || "");
  const db = supabase(); if (!db) return reply("The booking system is unavailable. Take their name, number and what they want, and say the shop will confirm.");
  const { data: row } = await db.from("receptionists").select("config,google_refresh,status,stripe_account,stripe_ready").eq("session_id", sid).maybeSingle();
  if (!row?.config) return reply("The booking system is unavailable. Take a message.");
  const c = withDefaults(row.config as RecConfig);
  const ctx: Ctx = { sessionId: sid, c, google: !!row.google_refresh };
  const str = (k: string) => (typeof args[k] === "string" ? (args[k] as string) : typeof args[k] === "number" ? String(args[k]) : "");
  const today = localParts(new Date(), c.timezone).date;

  try {
    if (fn === "check_open") {
      const now = localParts(new Date(), c.timezone);
      const { data: closed } = await db.from("time_off").select("id").eq("session_id", sid).is("staff", null).lte("start_date", now.date).gte("end_date", now.date).limit(1);
      const open = c.openDays.includes(now.weekday) && now.time >= c.openTime && now.time < c.closeTime && !(closed && closed.length);
      return reply(open ? "The shop is open now. You can transfer." : "The shop is closed right now. Don't transfer; take a message instead.");
    }
    if (fn === "check_availability" || fn === "book_appointment") {
      const date = parseDay(str("day"), c.timezone);
      if (!date) return reply("I couldn't tell which day they mean. Ask them for the day again.");
      if (date < today) return reply("That day has already passed. Ask for a day from today on.");
      const staffName = matchStaff(c, str("staff"));
      if (staffName === "__unknown__") return reply(`There's nobody named ${str("staff")}. Staff are: ${c.staff.map((s) => s.name).join(", ")}. Ask who they meant, or offer whoever is free.`);
      const party = parseInt(str("party_size"), 10) || undefined;
      const minutes = serviceMinutes(c, str("service"));
      const time = parseTime(str("time"));

      if (fn === "check_availability") {
        const r = await suggest(ctx, date, time, { staff: staffName, minutes, party });
        if (!r.slots.length) return reply(`No openings in the next week${staffName ? ` with ${staffName}` : ""}. Offer to take their name and number for the shop to call back${staffName ? ", or check with someone else" : ""}.`);
        const list = r.slots.map((s) => `${say(s.date, s.time).split(" at ")[1]}${s.staff ? ` with ${s.staff}` : ""}`).join(", ");
        const dayWord = say(r.date, "12:00").split(" at ")[0];
        return reply(`${r.exact ? "That exact time is open. " : time && r.date === date ? "That exact time isn't open. " : r.date !== date ? `Nothing open on that day. ` : ""}Open times on ${dayWord}: ${list}. Offer one or two of these.`);
      }

      const name = str("name").trim();
      if (!name) return reply("Ask for their first and last name before booking.");
      if (!time) return reply("Ask which exact time they want before booking.");
      const phone = str("phone") || callerPhone;
      if (!phone) return reply("Ask for the best phone number to reach them before booking.");
      const r = await book(ctx, { date, time, staff: staffName, service: str("service"), party, name, phone });
      if (!r.ok) return reply("That time was just taken or isn't open. Call check_availability again and offer other times.");
      return reply(`Booked: ${c.bookingType === "reservations" ? `table for ${party || 2}` : str("service") || "appointment"} on ${r.when}${r.staff ? ` with ${r.staff}` : ""} for ${name}. Confirm this out loud.`);
    }

    if (fn === "place_order") {
      const raw = Array.isArray(args.items) ? (args.items as Record<string, unknown>[]) : [];
      const items = raw.slice(0, 60).map((x) => {
        const name = String(x?.name || "").slice(0, 80).trim(); const qty = Math.min(500, Math.max(1, parseInt(String(x?.quantity ?? 1), 10) || 1));
        const p = priceOf(c, name);
        return { name: p?.name || name, qty, notes: String(x?.notes || "").slice(0, 160), price: p ? p.cents : null };
      }).filter((x) => x.name);
      if (!items.length) return reply("The order has no items yet. Ask what they'd like to order.");
      const name = str("name").trim(); if (!name) return reply("Ask for their first and last name before placing the order.");
      const phone = (str("phone") || callerPhone).replace(/\D/g, "").slice(-10);
      if (phone.length < 10) return reply("Ask for the best phone number to reach them.");
      const payment = ["online", "in_person", "person"].includes(str("payment")) ? str("payment") : "in_person";
      const known = items.every((x) => x.price !== null);
      const total = known ? items.reduce((n, x) => n + (x.price || 0) * x.qty, 0) : null;
      const kind = str("kind") === "catering" ? "catering" : "takeout";
      const { data: ord, error } = await db.from("phone_orders").insert({ session_id: sid, kind, customer_name: name.slice(0, 80), phone, items, total_cents: total,
        pickup: str("pickup").slice(0, 80) || "ASAP", details: str("details").slice(0, 600), pay_method: payment }).select("id").single();
      if (error || !ord) throw error || new Error("order insert failed");
      const list = items.map((x) => `${x.qty} x ${x.name}${x.notes ? ` (${x.notes})` : ""}`);
      await tellOwner(sid, c, `New ${kind} order: ${name}`, [...list, `Pickup: ${str("pickup") || "ASAP"}`, ...(str("details") ? [str("details")] : []), `Total: ${total !== null ? dollars(total) + " + tax" : "to confirm"}`, `Pay: ${payment === "online" ? "secure text link" : payment === "in_person" ? "in person" : "wants to talk to someone"}`, `Phone: ${phone}`]);
      const tot = total !== null ? ` The total is ${dollars(total)} plus tax.` : " The team will confirm the total.";
      if (payment === "online") {
        if (total === null) return reply(`Order sent to the kitchen.${tot} Since some prices need confirming, tell them the team will text a secure payment link once the total is set, or they can pay at pickup.`);
        const r = await sendPayLink(sid, c.shopName, { purpose: "order", amountCents: total, name, phone, orderId: ord.id, note: list.join(", ") });
        if (r.ok) return reply(`Order sent to the kitchen.${tot} A secure payment link was just texted to the number ending in ${r.last4}. Tell them they can pay on their phone now, and confirm the pickup time.`);
        return reply(`Order sent to the kitchen.${tot} Online payment isn't available right now, so tell them they can pay when they pick up, or the team can follow up.`);
      }
      return reply(`Order sent to the kitchen.${tot} ${payment === "person" ? "They want to talk to someone about paying: follow the transfer rules, or say the team will call them back." : "They'll pay at pickup."} Confirm the pickup time out loud.`);
    }

    if (fn === "send_payment_link") {
      const purpose = (["deposit", "balance", "gift_card", "card_on_file"].includes(str("purpose")) ? str("purpose") : "balance") as Purpose;
      const name = str("name").trim(); if (!name) return reply("Ask for their first and last name first.");
      const phone = (str("phone") || callerPhone).replace(/\D/g, "").slice(-10);
      if (phone.length < 10) return reply("Ask for the number to text the link to.");
      const amt = parseFloat(str("amount").replace(/[^\d.]/g, ""));
      if (purpose !== "card_on_file" && !(amt >= 1)) return reply("Ask how much it's for, then try again.");
      const r = await sendPayLink(sid, c.shopName, { purpose, amountCents: purpose === "card_on_file" ? null : Math.round(amt * 100), name, phone, note: str("note") });
      if (r.ok) {
        if (purpose === "gift_card") await tellOwner(sid, c, `Gift card link sent: ${name}`, [`$${amt} gift card${str("note") ? ` (${str("note")})` : ""}`, `Phone: ${phone}`, "You'll get another message once it's paid."]);
        return reply(`Texted a secure link to the number ending in ${r.last4}. Tell them they can finish on their phone, even now.`);
      }
      await tellOwner(sid, c, `Payment request: ${name}`, [`Wants to ${purpose === "card_on_file" ? "put a card on file" : `pay $${amt} (${purpose.replace("_", " ")})`}${str("note") ? `: ${str("note")}` : ""}`, `Phone: ${phone}`, "Send them a payment link or call them back."]);
      return reply(r.why === "amount" ? "That amount can't be sent by link. Tell them the team will follow up." : "The text link isn't available right now. Tell them the team will text or call them shortly to take care of it, or they can pay in person.");
    }

    if (fn === "cancel_appointment") {
      const list = await upcomingFor(ctx, str("phone") || callerPhone);
      if (!list.length) return reply("No upcoming booking found for the number they're calling from. Ask if it was booked under another phone number, or take a message for the shop.");
      let pick = list;
      const date = str("day") ? parseDay(str("day"), c.timezone) : null;
      if (date) pick = list.filter((b) => localParts(new Date(b.start_at), c.timezone).date === date);
      if (pick.length !== 1) return reply(`They have these bookings: ${list.map((b) => describe(ctx, b)).join("; ")}. Ask which one to cancel, then call cancel_appointment again with that day.`);
      await cancelBooking(ctx, pick[0]);
      return reply(`Cancelled their booking on ${describe(ctx, pick[0])}. Tell them it's cancelled and ask if they want to book another time.`);
    }
    return reply("Unknown action.");
  } catch (e) {
    console.error("tool error", fn, e);
    return reply("The booking system had a problem. Take their name, number and the time they want, and say the shop will confirm shortly.");
  }
}
