import { NextResponse } from "next/server";
import { supabase } from "@/lib/data";
import { verify } from "@/lib/secret";
import { parseDay, parseTime, say, localParts } from "@/lib/tz";
import { suggest, book, upcomingFor, cancelBooking, describe, matchStaff, serviceMinutes, type Ctx } from "@/lib/booking";
import { withDefaults, type RecConfig } from "@/lib/receptionist";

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
  const { data: row } = await db.from("receptionists").select("config,google_refresh,status").eq("session_id", sid).maybeSingle();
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
