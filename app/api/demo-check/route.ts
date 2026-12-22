import { NextResponse } from "next/server";

// Pretend calendar check for the browser demo receptionist. Waits a moment so it sounds like
// someone looking at the calendar, then answers with a real day and date. Nothing is read or booked.
const TZ = "America/Chicago";
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function today(): Date {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date());
  const g = (t: string) => +(p.find((x) => x.type === t)?.value || 0);
  return new Date(Date.UTC(g("year"), g("month") - 1, g("day"), 12));
}
const plus = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);
const ord = (n: number) => n + (n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th");

// "tomorrow", "friday", "next tuesday", "the 28th", "december 28" -> a real date. Sundays roll to Monday.
function resolve(said: string): { date: Date; lead: string } {
  const s = said.toLowerCase();
  const t = today();
  let d: Date | null = null, lead = "";
  if (/\btoday|tonight|this (afternoon|evening|morning)\b/.test(s)) { d = t; lead = "today"; }
  else if (/\btomorrow\b/.test(s)) { d = plus(t, 1); lead = "tomorrow"; }
  else {
    const wd = DAYS.findIndex((x) => s.includes(x) || s.includes(x.slice(0, 3) + " "));
    if (wd >= 0) { let n = (wd - t.getUTCDay() + 7) % 7; if (n === 0 || /\bnext\b/.test(s)) n += n === 0 ? 7 : 0; d = plus(t, n || 7); }
    const m = s.match(/\b(\d{1,2})(st|nd|rd|th)?\b/);
    if (!d && m) { const day = +m[1]; let x = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), day, 12)); if (x < t) x = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, day, 12)); d = x; }
  }
  if (!d) { d = plus(t, 1); lead = "tomorrow"; }
  if (d.getUTCDay() === 0) { d = plus(d, 1); lead = ""; }
  return { date: d, lead };
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const a = (b?.args || {}) as { day?: string; time?: string };
  await new Promise((r) => setTimeout(r, 1600 + Math.random() * 900));
  const { date, lead } = resolve(String(a.day || "").slice(0, 60));
  const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const wk = DAYS[date.getUTCDay()][0].toUpperCase() + DAYS[date.getUTCDay()].slice(1);
  const name = [wk];
  const full = `${wk}, ${MONTHS[date.getUTCMonth()]} ${ord(date.getUTCDate())}`;
  const dayWord = lead ? `${lead}, ${full}` : full;
  const time = String(a.time || "").slice(0, 20);
  const result = time
    ? `${time} on ${dayWord} is open. Say it with the day, like: "It looks like ${time} ${lead || "on " + name[0]} is open."`
    : `Open times on ${dayWord}: 11:30 AM, 2:30 PM and 4:00 PM. Offer two of them and always say the day with them, like: "${lead ? lead[0].toUpperCase() + lead.slice(1) : "On " + name[0]}, I have 2:30 or 4:00."`;
  return NextResponse.json({ result });
}
