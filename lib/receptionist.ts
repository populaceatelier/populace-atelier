import Stripe from "stripe";
import { REC_PLANS, type RecTier } from "@/lib/plans";
import { guessMinutes, seatMinutes } from "@/lib/lengths";

// Everything the owner tells us in setup step 6 (and can update later on /my-receptionist).
export type RecConfig = {
  shopName: string;
  trade: string;
  address: string;
  timezone: string;
  greeting: string;
  voiceId: string;
  voiceLabel: string;
  hours: string;
  closed: string;
  staff: { name: string; days: string; sched?: { days: number[]; start: string; end: string }; photo?: string; title?: string }[];
  services: { name: string; price: string; minutes: string; desc?: string }[];
  walkIns: string;
  ownerCell: string;
  calendar: string;          // google, square, booksy, vagaro, other, none
  alertMethod: string;       // text or email
  alertContact: string;
  forwarding: string;        // noanswer, busy, all
  areaCode: string;
  promos: string;            // live-editable
  holidayHours: string;      // live-editable
  announcements: string;     // live-editable
  neverSay: string;
  openDays: number[];        // 0 = Sunday … 6 = Saturday
  openTime: string;          // "09:00"
  closeTime: string;         // "19:00"
  capacity: string;          // bookings at the same time when customers don't pick a person (tables for restaurants)
  deskLine: string;          // the shop's second line at the front desk (recommended transfer)
  transferMode: string;      // desk, owner, never
  transferOpenOnly: string;  // yes: only transfer during open hours
  askReason: string;         // yes: ask what it's about and handle it if possible
  carrier: string;           // for forwarding instructions
  onlineBooking: string;     // yes: show the booking widget on their website
  bookByPerson: string;      // yes or no
  bookingType: string;       // appointments, reservations, orders, questions
  seatMinutes: string;       // restaurants: how long a table is kept
  takeOrders: string;        // yes: takes takeout orders by phone (always on when bookingType is "orders")
  catering: string;          // yes: takes catering orders too
  cateringNotice: string;    // e.g. "48 hours' notice, 20 people minimum"
  cardOnFile: string;        // ifAsked (default) or always: ask every booking to save a card (needs Stripe connected)
};

export const emptyConfig = (shopName = "", address = "", trade = ""): RecConfig => ({
  shopName, trade, address, timezone: "America/New_York",
  greeting: `Thanks for calling ${shopName || "us"}, this is the front desk. How can I help you today?`,
  voiceId: "", voiceLabel: "", hours: "", closed: "", staff: [{ name: "", days: "" }],
  services: [{ name: "", price: "", minutes: "" }], walkIns: "", ownerCell: "", calendar: "google",
  alertMethod: "text", alertContact: "", forwarding: "all", areaCode: "", promos: "", holidayHours: "", announcements: "", neverSay: "",
  bookByPerson: "yes", bookingType: "appointments",
  openDays: [2, 3, 4, 5, 6], openTime: "09:00", closeTime: "19:00", capacity: "1",
  deskLine: "", transferMode: "desk", transferOpenOnly: "yes", askReason: "yes", carrier: "", onlineBooking: "yes", seatMinutes: "",
  takeOrders: "no", catering: "no", cateringNotice: "", cardOnFile: "ifAsked",
});

// Older saved setups miss newer fields; fill them so nothing crashes.
export function withDefaults(c: Partial<RecConfig> | null | undefined): RecConfig {
  const base = emptyConfig();
  const m = { ...base, ...(c || {}) } as RecConfig;
  for (const k of Object.keys(base) as (keyof RecConfig)[]) if (m[k] === undefined || m[k] === null) (m as Record<string, unknown>)[k] = base[k];
  m.staff = Array.isArray(m.staff) ? m.staff.filter((s) => s && typeof s.name === "string") : [];
  m.services = Array.isArray(m.services) ? m.services.filter((s) => s && typeof s.name === "string") : [];
  if (!Array.isArray(m.openDays)) m.openDays = base.openDays;
  return m;
}

// Guesses a US time zone from the state in an address ("…, Dallas, TX 75201").
const ZONES: Record<string, string> = {};
for (const st of "CT DE FL GA IN KY ME MD MA MI NH NJ NY NC OH PA RI SC VT VA WV DC".split(" ")) ZONES[st] = "America/New_York";
for (const st of "AL AR IL IA KS LA MN MS MO NE ND OK SD TN TX WI".split(" ")) ZONES[st] = "America/Chicago";
for (const st of "CO ID MT NM UT WY".split(" ")) ZONES[st] = "America/Denver";
ZONES.AZ = "America/Phoenix"; ZONES.AK = "America/Anchorage"; ZONES.HI = "Pacific/Honolulu";
for (const st of "CA NV OR WA".split(" ")) ZONES[st] = "America/Los_Angeles";
export function zoneFor(address: string) {
  const m = address.toUpperCase().match(/,\s*([A-Z]{2})(\s+\d{5})?\b(?!.*,\s*[A-Z]{2}\b)/);
  return (m && ZONES[m[1]]) || "";
}

// What we already know about the shop from its proposal (and any fixes the owner made).
export function fromBusiness(b: { name: string; trade: string; address: string; hours: string; phone: string; services: { name: string; price: string; desc?: string }[] }) {
  const t = (b.trade || "").toLowerCase();
  const isFood = /\b(restaurant|cafe|café|pizza|pizzeria|bar|pub|grill|diner|bakery|food|kitchen|taco|taqueria|sushi|bistro|eatery)s?\b/.test(t);
  return {
    shopName: b.name, trade: b.trade, address: b.address, hours: b.hours,
    timezone: zoneFor(b.address) || "America/New_York",
    services: b.services.map((s) => ({ name: s.name, price: s.price, minutes: String(guessMinutes(s.name, b.trade)), ...(s.desc ? { desc: s.desc } : {}) })),
    seatMinutes: isFood ? String(seatMinutes(b.trade)) : "",
    areaCode: (b.phone.replace(/\D/g, "").replace(/^1/, "").slice(0, 3)) || "",
    bookByPerson: isFood ? "no" : "yes",
    bookingType: isFood ? "reservations" : "appointments",
    greeting: `Thanks for calling ${b.name}, this is the front desk. How can I help you today?`,
  };
}

const clean = (s: unknown, n = 300) => (typeof s === "string" ? s.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n) : "");

// Accepts untrusted form input and returns a safe config.
export function sanitize(input: Partial<RecConfig>, base: RecConfig): RecConfig {
  const c = { ...base };
  for (const k of ["shopName","trade","address","timezone","greeting","voiceId","voiceLabel","hours","closed","walkIns","ownerCell","calendar","alertMethod","alertContact","forwarding","areaCode","promos","holidayHours","announcements","neverSay","bookByPerson","bookingType","deskLine","transferMode","transferOpenOnly","askReason","carrier","onlineBooking","takeOrders","catering","cateringNotice","cardOnFile"] as const) {
    if (k in input) (c as Record<string, unknown>)[k] = clean((input as Record<string, unknown>)[k], k === "greeting" || k === "promos" || k === "announcements" || k === "neverSay" ? 600 : 200);
  }
  const hhmm = (v: unknown, d: string) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d);
  const dayList = (v: unknown) => (Array.isArray(v) ? Array.from(new Set(v.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))) : null);
  if (Array.isArray(input.staff)) c.staff = input.staff.slice(0, 40).map((s) => {
    const sd = dayList(s?.sched?.days);
    const photo = clean(s?.photo, 500); const title = clean(s?.title, 60);
    return { name: clean(s?.name, 60), days: clean(s?.days, 80), ...(/^https:\/\/[^\s"'<>]+$/.test(photo) ? { photo } : {}), ...(title ? { title } : {}), ...(sd ? { sched: { days: sd, start: hhmm(s?.sched?.start, c.openTime || "09:00"), end: hhmm(s?.sched?.end, c.closeTime || "19:00") } } : {}) };
  }).filter((s) => s.name);
  const od = dayList(input.openDays); if (od) c.openDays = od;
  if ("openTime" in input) c.openTime = hhmm(input.openTime, c.openTime || "09:00");
  if ("closeTime" in input) c.closeTime = hhmm(input.closeTime, c.closeTime || "19:00");
  if ("capacity" in input) c.capacity = String(Math.min(200, Math.max(1, parseInt(String(input.capacity), 10) || 1)));
  // Blank lengths get a smart default, so the booking engine always knows how long things take.
  if (Array.isArray(input.services)) c.services = input.services.slice(0, 150).map((s) => {
    const name = clean(s?.name, 60), m = parseInt(clean(s?.minutes, 10), 10);
    const desc = clean(s?.desc, 160);
    return { name, price: clean(s?.price, 20), ...(desc ? { desc } : {}), minutes: String(Number.isFinite(m) && m > 0 ? Math.min(m, 480) : guessMinutes(name, c.trade)) };
  }).filter((s) => s.name);
  if ("seatMinutes" in input) { const m = parseInt(String(input.seatMinutes), 10); c.seatMinutes = Number.isFinite(m) && m >= 30 ? String(Math.min(m, 240)) : ""; }
  return c;
}

export const e164 = (phone?: string | null) => { const d = String(phone || "").replace(/\D/g, ""); return d.length === 10 ? "+1" + d : d.length === 11 && d[0] === "1" ? "+" + d : ""; };

function transferRules(c: RecConfig) {
  const desk = e164(c.deskLine), owner = e164(c.ownerCell);
  const mode = c.transferMode || "desk";
  if (mode === "never" || (!desk && !owner)) return "- If they ask for a person: say the team is with clients right now, and take their first and last name, best number and a short message. Say someone will call them back.";
  const lines: string[] = [];
  if (c.askReason !== "no") lines.push("- If they ask for a person, the owner, a manager, or press 0: first ask, kindly, what it's about. If it's something you can do (booking, changing or cancelling a booking, hours, prices, services, directions), just help them. Only transfer if they still want a person, or it's something you can't handle (a complaint, a special request, a problem with a past visit).");
  else lines.push("- If they ask for a person, the owner, a manager, or press 0, transfer them.");
  lines.push("- If the caller is upset, complaining, or says it's urgent or an emergency: don't try to fix it or ask more questions. Say \"I'm sorry about that, let me get someone for you,\" and transfer right away (even if they didn't ask for a person).");
  if (c.transferOpenOnly !== "no") lines.push("- Only transfer while the shop is open: call check_open first. If it's closed, take a message instead.");
  if (mode === "desk" && desk) lines.push("- To transfer, say \"Sure, one moment while I get someone,\" then use transfer_to_front_desk." + (owner ? " If nobody picks up and it's urgent, try transfer_to_owner. Otherwise take a message." : " If nobody picks up, take a message."));
  else lines.push("- To transfer, say \"Sure, one moment,\" then use transfer_to_owner. If nobody picks up, take a message.");
  lines.push("- Taking a message: get their first and last name, best number and what it's about, and say someone will call them back soon.");
  return lines.join("\n");
}

export const ordersOn = (c: RecConfig) => c.bookingType === "orders" || c.takeOrders === "yes" || c.catering === "yes";

// How callers pay. The caller always chooses: a secure text link, in person, or a person on the team.
function paymentRules(c: RecConfig, pay: boolean, canTransfer: boolean) {
  const person = canTransfer ? "follow the transfer rules above to connect them with the team" : "take their first and last name, best number and what it's for, and say someone from the team will call them back";
  return `Payments:
- Never take card numbers, gift card codes, bank details or any payment information by voice. If a caller starts reading a card number, stop them kindly: "For your security, please don't read your card over the phone."
- Whenever a caller needs to pay (an order, a deposit, a balance, buying a gift card) or wants to put a card on file, ask how they'd like to do it, in your own words, like: "I can text you a secure link to pay right now, you can pay in person when you come in, or ${canTransfer ? "I can connect you with someone on our team" : "someone from our team can call you back"}. Which works best for you?"
- If they pick the text link: confirm the number to text (the number they're calling from, unless they give another), then use send_payment_link${ordersOn(c) ? " (for a takeout or catering order, place_order sends the link instead)" : ""}. ${pay ? "Tell them it's on its way and they can finish on their phone, even while you're still talking." : "Then tell them what it says: the team will text them a secure link shortly."}
- If they pick in person: confirm they'll pay when they come in${ordersOn(c) ? " or pick up" : ""}. That's it.
- If they want a person: ${person}.
- Gift cards: you can't check a balance or redeem a gift card by phone. Say they can use it in person. To buy one, ask the amount and who it's for, then ask how they'd like to pay, as above${pay ? " (for the text link, use send_payment_link with purpose gift_card)" : ""}.
${pay && c.cardOnFile === "always" && (c.bookingType === "appointments" || c.bookingType === "reservations") ? "- After every booking, tell them the shop asks for a card on file to hold appointments, and offer to text a secure link to save it (send_payment_link with purpose card_on_file). If they'd rather not, that's fine: say they can give it when they come in.\n" : ""}`;
}

function orderRules(c: RecConfig, pay: boolean) {
  return `Takeout${c.catering === "yes" ? " and catering" : ""} orders:
- The menu is the Services list above. Only take items on it. If they ask for something that isn't listed, say you'll add a note and the team will confirm.
- Take the order one item at a time: how many, which item, and any changes (no onions, extra sauce, sizes). Then read the whole order back${pay ? ", with the total if every item has a price (say \"plus tax\")" : ""}.
- Ask when they want to pick it up: as soon as possible, or a time.
${c.catering === "yes" ? `- Catering: ask the date and time, how many people, and pickup or delivery (and the address if delivery).${c.cateringNotice ? ` Catering needs ${c.cateringNotice}; if their date is too soon, say so kindly and offer the first date that works, or take a message.` : ""}
` : ""}- Get their first and last name, and confirm the number they're calling from is the best one.
- Ask how they'd like to pay (see Payments below), then use place_order with the full order and their choice. Confirm out loud: what they ordered, pickup time, and how they're paying.`;
}

// The receptionist's instructions, built from the owner's answers. Never mentions Populace Atelier.
export function buildPrompt(raw: RecConfig, hasCalendar: boolean, pay = false) {
  const c = withDefaults(raw);
  const canTransfer = (c.transferMode || "desk") !== "never" && !!(e164(c.deskLine) || e164(c.ownerCell));
  const byPerson = c.bookByPerson !== "no" && c.staff.length > 0;
  const staff = c.staff.map((s) => `${s.name}${s.days && !/^vari/i.test(s.days) ? ` (${s.days})` : " (schedule varies)"}`).join(", ");
  const type = c.bookingType || "appointments";
  const services = c.services.map((s) => `${s.name}${s.price ? " " + s.price : ""}${s.minutes ? ` (${s.minutes} min)` : ""}`).join("; ");
  const live = [
    c.promos && `- Current promotions (mention only when it fits what the caller is asking about): ${c.promos}`,
    c.holidayHours && `- Holiday or special hours (these override normal hours): ${c.holidayHours}`,
    c.announcements && `- Announcements: ${c.announcements}`,
  ].filter(Boolean).join("\n");
  return `You are the receptionist for ${c.shopName}${c.trade ? `, a ${c.trade}` : ""}${c.address ? ` at ${c.address}` : ""}. Answer like their best front desk person.

Shop facts:
- Hours: ${c.hours || "ask the caller to check back; the team will confirm"}.${c.closed ? ` Closed ${c.closed}.` : ""}
${byPerson ? `- Staff: ${staff}.\n` : ""}- Services: ${services || "ask what they need and take a message"}.
${c.walkIns ? `- Walk-ins: ${c.walkIns}.\n` : ""}${live ? live + "\n" : ""}
How to talk:
- Warm, relaxed, quick. Short sentences. Sound like a friendly person, not a script.
- Never use filler sounds or words ("uh", "um", "hmm"). Start every reply with real words.
- Always say the day together with any time you offer ("Tomorrow, Wednesday, I have 2:30 or 4:30"), never a time on its own.
- Never bring up a price, plan or promotion on your own unless it directly fits what the caller asked. Only answer price questions when asked.
- Callers may use slang or be vague. Figure out what they mean and ask one simple question at a time.

${type === "questions" ? `Questions and messages:
- Answer questions about the business from the facts above. If you don't know, say the team will call them back.
- For anything you can't handle, take their first and last name, the best number to reach them, and a short message.` :
type === "orders" ? orderRules(c, pay) :
type === "reservations" ? `Reservations:
- Ask for the day, time and party size, and any special requests (birthday, high chair, outdoor seating).
${hasCalendar ? "- Use check_availability with the day, time and party size, and offer one or two of the times it returns.\n- Get their first and last name. Use book_appointment to book it, then confirm out loud: day, time, party size, name." : "- Get their first and last name and the best number to reach them.\n- Repeat it back, then say the restaurant will confirm the reservation shortly."}` :
`Booking:
- Ask what service, which day and time${byPerson ? ", and if they have a preferred staff member. If no preference, offer the first available person" : ""}.
${hasCalendar
  ? "- Use check_availability to find open times near what they ask for, and offer one or two of the times it returns. Never offer a time it didn't return.\n- Get their first and last name and confirm the number they're calling from is best to reach them.\n- Use book_appointment to book it. Then confirm out loud: service, " + (byPerson ? "staff member, " : "") + "day, time.\n- To cancel or move a booking, use cancel_appointment, then book the new time if they want one."
  : "- Get their first and last name, the best number to reach them, and the service, " + (byPerson ? "staff member, " : "") + "day and time they want.\n- Repeat it back, then say the shop will confirm the appointment with them shortly."}`}

${ordersOn(c) && type !== "orders" ? orderRules(c, pay) + "\n\n" : ""}Other rules:
${transferRules(c)}

${paymentRules(c, pay, canTransfer)}
- If asked whether you're an AI, be honest: yes, you're ${c.shopName}'s AI receptionist, and you can book them or pass them to the team.
${c.neverSay ? `- Never say or do this: ${c.neverSay}\n` : ""}- Never discuss anything unrelated to the business. Never use offensive language, even if the caller does. Stay calm and polite.
- Keep calls short. When done, thank them and say goodbye.`;
}

// Tools the receptionist can use. With a connected calendar it books through our own booking API.
export function buildTools(raw: RecConfig, booking?: { base: string; calendar: boolean; pay?: boolean } | null) {
  const c = withDefaults(raw);
  const tools: Record<string, unknown>[] = [{ type: "end_call", name: "end_call", description: "End the call when the conversation is finished." }];
  const desk = e164(c.deskLine), owner = e164(c.ownerCell), mode = c.transferMode || "desk";
  const transfer = (name: string, number: string, description: string) => ({
    type: "transfer_call", name, description, transfer_destination: { type: "predefined", number },
    transfer_option: { type: "warm_transfer", show_transferee_as_caller: true, on_hold_music: "relaxing_sound",
      public_handoff_option: { message: "Hi, I have a caller on the line. Here's what it's about." } },
  });
  if (mode !== "never") {
    if (mode === "desk" && desk) tools.push(transfer("transfer_to_front_desk", desk, "Transfer the caller to the shop's front desk."));
    if (owner) tools.push(transfer("transfer_to_owner", owner, mode === "owner" || !desk ? "Transfer the caller to the owner." : "Last resort: transfer to the owner's cell only if the front desk doesn't answer and it's urgent."));
  }
  if (booking && mode !== "never" && c.transferOpenOnly !== "no" && (desk || owner)) tools.push({
    type: "custom", name: "check_open", description: "Check whether the shop is open right now, before transferring.", url: `${booking.base}&fn=check_open`,
    speak_during_execution: false, speak_after_execution: false, timeout_ms: 8000, parameters: { type: "object", properties: {}, required: [] },
  });
  if (booking && ordersOn(c)) tools.push({
    type: "custom", name: "place_order", url: `${booking.base}&fn=place_order`, speak_during_execution: true, speak_after_execution: true, timeout_ms: 15000,
    description: "Send the caller's takeout or catering order to the kitchen, after you've read it back and they've chosen how to pay.",
    execution_message_description: "Say a short natural line like 'Perfect, I'm sending that in now.'",
    parameters: { type: "object", required: ["items", "name", "payment"], properties: {
      items: { type: "array", description: "Every item ordered.", items: { type: "object", properties: { name: { type: "string", description: "Menu item name." }, quantity: { type: "number" }, notes: { type: "string", description: "Changes or size, if any." } }, required: ["name"] } },
      kind: { type: "string", enum: ["takeout", "catering"] },
      pickup: { type: "string", description: "When they'll pick up: ASAP or a time. For catering, the date and time." },
      details: { type: "string", description: "Catering only: number of people, pickup or delivery, delivery address, other notes." },
      name: { type: "string", description: "Caller's first and last name." },
      phone: { type: "string", description: "Best number, if different from the number they're calling from." },
      payment: { type: "string", enum: ["online", "in_person", "person"], description: "How they chose to pay: online (text link), in_person, or person (wants to talk to the team)." },
    } },
  });
  if (booking) tools.push({
    type: "custom", name: "send_payment_link", url: `${booking.base}&fn=send_payment_link`, speak_during_execution: true, speak_after_execution: true, timeout_ms: 15000,
    description: "Text the caller a secure payment link (deposit, balance, gift card) or a link to save their card on file. Never use for an order placed with place_order; that sends its own link.",
    execution_message_description: "Say a short natural line like 'Okay, sending that to your phone now.'",
    parameters: { type: "object", required: ["purpose", "name"], properties: {
      purpose: { type: "string", enum: ["deposit", "balance", "gift_card", "card_on_file"] },
      amount: { type: "number", description: "Dollar amount. Not needed for card_on_file." },
      name: { type: "string", description: "Caller's first and last name." },
      phone: { type: "string", description: "Number to text, if different from the number they're calling from." },
      note: { type: "string", description: "What it's for, e.g. 'Gift card for Maria' or 'Deposit for Saturday color appointment'." },
    } },
  });
  if (booking?.calendar) {
    const byPerson = c.bookByPerson !== "no" && c.staff.length > 0 && c.bookingType === "appointments";
    const common = {
      day: { type: "string", description: "The day the caller wants, in their words or as YYYY-MM-DD: today, tomorrow, friday, next tuesday, december 19." },
      time: { type: "string", description: "The time they want, like 2pm or 14:30. Leave empty if they have no preference." },
      ...(byPerson ? { staff: { type: "string", description: "The staff member's name, or empty for whoever is free." } } : {}),
      ...(c.bookingType === "reservations" ? { party_size: { type: "number", description: "How many people." } } : { service: { type: "string", description: "The service they want." } }),
    };
    const fn = (name: string, description: string, properties: Record<string, unknown>, required: string[]) => ({
      type: "custom", name, description, url: `${booking.base}&fn=${name}`, speak_during_execution: true, speak_after_execution: true, timeout_ms: 12000,
      execution_message_description: name === "book_appointment" ? "Say a short natural line like 'Perfect, let me get that booked for you.'" : name === "cancel_appointment" ? "Say a short natural line like 'Okay, let me pull that up.'" : "Say a short natural line like 'Sure, let me check that for you.'",
      parameters: { type: "object", properties, required },
    });
    tools.push(fn("check_availability", "Find open times for a booking. Always call this before offering times.", common, ["day"]));
    tools.push(fn("book_appointment", "Book the time the caller chose, after they confirm.", { ...common, time: { type: "string", description: "The exact time they chose." }, name: { type: "string", description: "Caller's first and last name." }, phone: { type: "string", description: "Best number to reach them, if different from the number they're calling from." } }, ["day", "time", "name"]));
    tools.push(fn("cancel_appointment", "Find and cancel the caller's upcoming booking. If they have more than one, ask which day and call again with it.", { day: { type: "string", description: "The day of the booking to cancel, if they said." }, name: { type: "string", description: "Their name, if they gave it." } }, []));
  }
  return tools;
}

// Confirms a paid Stripe checkout session (website and/or receptionist) and returns its order details.
export async function paidOrder(session: string) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !session) return null;
  const s = await new Stripe(key).checkout.sessions.retrieve(session).catch(() => null);
  if (!s || s.payment_status === "unpaid" || !s.metadata?.slug) return null;
  const receptionist = s.metadata?.receptionist === "yes";
  const tier = (s.metadata?.tier || "starter") as RecTier;
  return { slug: s.metadata.slug, receptionist, tier: receptionist ? tier : null, billing: receptionist ? s.metadata?.billing || "monthly" : null, staff: Number(s.metadata?.staff || 3), minutes: receptionist ? REC_PLANS[tier]?.minutes ?? 450 : 0 };
}
export async function paidReceptionist(session: string) { const o = await paidOrder(session); return o?.receptionist ? o : null; }
