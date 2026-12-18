// Time zone helpers without extra libraries.
// Offset (minutes) of a zone at a given instant, e.g. America/Chicago in winter = -360.
export function zoneOffset(tz: string, at: Date) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUtc - at.getTime()) / 60000);
}
// "2026-12-19" + "14:30" in tz → the real instant.
export function zonedToDate(date: string, time: string, tz: string) {
  const [y, m, d] = date.split("-").map(Number); const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let off = zoneOffset(tz, new Date(guess));
  let t = guess - off * 60000;
  const off2 = zoneOffset(tz, new Date(t));
  if (off2 !== off) t = guess - off2 * 60000;
  return new Date(t);
}
// Local date parts of an instant in tz.
export function localParts(at: Date, tz: string) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, weekday: wd };
}
export const addDays = (date: string, n: number) => { const [y, m, d] = date.split("-").map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); };
export const weekdayOf = (date: string) => { const [y, m, d] = date.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
export const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
export const fromMin = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
export function say(date: string, time: string) {
  const [y, m, d] = date.split("-").map(Number); const [hh, mm] = time.split(":").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
  const h12 = ((hh + 11) % 12) + 1; return `${day} at ${h12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${hh < 12 ? "AM" : "PM"}`;
}
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
// Understands "today", "tomorrow", "friday", "next friday", "2026-12-19", "12/19", "december 19".
export function parseDay(input: string, tz: string, now = new Date()): string | null {
  const today = localParts(now, tz).date; const s = (input || "").toLowerCase().trim();
  if (!s || s === "today") return today;
  if (s === "tomorrow") return addDays(today, 1);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (iso) return s;
  const md = s.match(/^(\d{1,2})[/-](\d{1,2})$/);
  const months = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
  const named = s.match(/([a-z]{3})[a-z]*\.?\s+(\d{1,2})/);
  let mo = -1, da = -1;
  if (md) { mo = +md[1] - 1; da = +md[2]; } else if (named && months.includes(named[1])) { mo = months.indexOf(named[1]); da = +named[2]; }
  if (mo >= 0) { const y0 = +today.slice(0, 4); let c = `${y0}-${String(mo + 1).padStart(2, "0")}-${String(da).padStart(2, "0")}`; if (c < today) c = `${y0 + 1}${c.slice(4)}`; return c; }
  const wd = DAYS.findIndex((d) => s.includes(d) || s.includes(d.slice(0, 3)));
  if (wd >= 0) { const cur = weekdayOf(today); let n = (wd - cur + 7) % 7; if (s.includes("next") && n === 0) n = 7; return addDays(today, n); }
  return null;
}
// Understands "2pm", "2:30 pm", "14:30", "noon".
export function parseTime(input: string): string | null {
  const s = (input || "").toLowerCase().replace(/\s+/g, "");
  if (!s) return null; if (s === "noon") return "12:00";
  const m = s.match(/^(\d{1,2})(?::?(\d{2}))?(am|pm|a|p)?$/); if (!m) return null;
  let h = +m[1]; const mm = m[2] ? +m[2] : 0; const ap = m[3];
  if (ap?.startsWith("p") && h < 12) h += 12; if (ap?.startsWith("a") && h === 12) h = 0;
  if (!ap && h >= 1 && h <= 7) h += 12; // "at 3" means 3 PM for a shop
  return h < 24 && mm < 60 ? fromMin(h * 60 + mm) : null;
}
