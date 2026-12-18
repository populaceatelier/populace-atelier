import Stripe from "stripe";
import { REC_PLANS, type RecTier } from "@/lib/plans";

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
  staff: { name: string; days: string }[];
  services: { name: string; price: string; minutes: string }[];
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
  bookByPerson: string;      // yes or no
  bookingType: string;       // appointments, reservations, orders, questions
};

export const emptyConfig = (shopName = "", address = "", trade = ""): RecConfig => ({
  shopName, trade, address, timezone: "America/New_York",
  greeting: `Thanks for calling ${shopName || "us"}, this is the front desk. How can I help you today?`,
  voiceId: "", voiceLabel: "", hours: "", closed: "", staff: [{ name: "", days: "" }],
  services: [{ name: "", price: "", minutes: "" }], walkIns: "", ownerCell: "", calendar: "google",
  alertMethod: "text", alertContact: "", forwarding: "noanswer", areaCode: "", promos: "", holidayHours: "", announcements: "", neverSay: "",
  bookByPerson: "yes", bookingType: "appointments",
});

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
export function fromBusiness(b: { name: string; trade: string; address: string; hours: string; phone: string; services: { name: string; price: string }[] }) {
  const t = (b.trade || "").toLowerCase();
  const isFood = /\b(restaurant|cafe|café|pizza|pizzeria|bar|pub|grill|diner|bakery|food|kitchen|taco|taqueria|sushi|bistro|eatery)s?\b/.test(t);
  return {
    shopName: b.name, trade: b.trade, address: b.address, hours: b.hours,
    timezone: zoneFor(b.address) || "America/New_York",
    services: b.services.map((s) => ({ name: s.name, price: s.price, minutes: "" })),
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
  for (const k of ["shopName","trade","address","timezone","greeting","voiceId","voiceLabel","hours","closed","walkIns","ownerCell","calendar","alertMethod","alertContact","forwarding","areaCode","promos","holidayHours","announcements","neverSay","bookByPerson","bookingType"] as const) {
    if (k in input) (c as Record<string, unknown>)[k] = clean((input as Record<string, unknown>)[k], k === "greeting" || k === "promos" || k === "announcements" || k === "neverSay" ? 600 : 200);
  }
  if (Array.isArray(input.staff)) c.staff = input.staff.slice(0, 40).map((s) => ({ name: clean(s?.name, 60), days: clean(s?.days, 80) })).filter((s) => s.name);
  if (Array.isArray(input.services)) c.services = input.services.slice(0, 150).map((s) => ({ name: clean(s?.name, 60), price: clean(s?.price, 20), minutes: clean(s?.minutes, 10) })).filter((s) => s.name);
  return c;
}

export const e164 = (phone: string) => { const d = phone.replace(/\D/g, ""); return d.length === 10 ? "+1" + d : d.length === 11 && d[0] === "1" ? "+" + d : ""; };

// The receptionist's instructions, built from the owner's answers. Never mentions Populace Atelier.
export function buildPrompt(c: RecConfig, hasCalendar: boolean) {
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
- Never bring up a price, plan or promotion on your own unless it directly fits what the caller asked. Only answer price questions when asked.
- Callers may use slang or be vague. Figure out what they mean and ask one simple question at a time.

${type === "questions" ? `Questions and messages:
- Answer questions about the business from the facts above. If you don't know, say the team will call them back.
- For anything you can't handle, take their first and last name, the best number to reach them, and a short message.` :
type === "orders" ? `Takeout orders:
- Take their order item by item, repeat it back with any changes, and ask for pickup time.
- Get their first and last name and the best number to reach them.
- Tell them the total will be confirmed when they pick up, and never take payment details by phone.` :
type === "reservations" ? `Reservations:
- Ask for the day, time and party size, and any special requests (birthday, high chair, outdoor seating).
${hasCalendar ? "- Use check_availability to find open times near what they ask for, and offer one or two options.\n- Get their first and last name and the best number to reach them.\n- Use book_appointment to book it. Then confirm out loud: day, time, party size, name." : "- Get their first and last name and the best number to reach them.\n- Repeat it back, then say the restaurant will confirm the reservation shortly."}` :
`Booking:
- Ask what service, which day and time${byPerson ? ", and if they have a preferred staff member. If no preference, offer the first available person" : ""}.
${hasCalendar
  ? "- Use check_availability to find open times near what they ask for, and offer one or two options. Only offer times the calendar shows as open.\n- Get their first and last name and confirm the number they're calling from is best to reach them.\n- Use book_appointment to book it. Then confirm out loud: service, " + (byPerson ? "staff member, " : "") + "day, time."
  : "- Get their first and last name, the best number to reach them, and the service, " + (byPerson ? "staff member, " : "") + "day and time they want.\n- Repeat it back, then say the shop will confirm the appointment with them shortly."}`}

Other rules:
- If they ask for a person, the owner, a manager, or press 0: say "Sure, connecting you now," then use transfer_to_human.${c.ownerCell ? "" : " If the transfer isn't available, take a message instead."}
- Never take card numbers, gift card codes or payment details by voice. If they want to pay or buy a gift card, say the shop will send a secure link.
- If asked whether you're an AI, be honest: yes, you're ${c.shopName}'s AI receptionist, and you can book them or pass them to the team.
${c.neverSay ? `- Never say or do this: ${c.neverSay}\n` : ""}- Never discuss anything unrelated to the business. Never use offensive language, even if the caller does. Stay calm and polite.
- Keep calls short. When done, thank them and say goodbye.`;
}

export function buildTools(c: RecConfig, cal?: { apiKey: string; eventTypeId: number } | null) {
  const tools: Record<string, unknown>[] = [{ type: "end_call", name: "end_call", description: "End the call when the conversation is finished." }];
  const n = e164(c.ownerCell);
  if (n) tools.push({ type: "transfer_call", name: "transfer_to_human", description: "Transfer when the caller asks for a person, the owner, a manager, or presses 0.", transfer_destination: { type: "predefined", number: n } });
  if (cal) {
    tools.push({ type: "check_availability_cal", name: "check_availability", cal_api_key: cal.apiKey, event_type_id: cal.eventTypeId, timezone: c.timezone });
    tools.push({ type: "book_appointment_cal", name: "book_appointment", cal_api_key: cal.apiKey, event_type_id: cal.eventTypeId, timezone: c.timezone });
  }
  return tools;
}

// Confirms a Stripe checkout session paid for a receptionist, and returns its order details.
export async function paidReceptionist(session: string) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !session) return null;
  const s = await new Stripe(key).checkout.sessions.retrieve(session).catch(() => null);
  if (!s || s.payment_status === "unpaid" || s.metadata?.receptionist !== "yes") return null;
  const tier = (s.metadata?.tier || "starter") as RecTier;
  return { slug: s.metadata?.slug || "", tier, billing: s.metadata?.billing || "monthly", staff: Number(s.metadata?.staff || 3), minutes: REC_PLANS[tier]?.minutes ?? 450 };
}
