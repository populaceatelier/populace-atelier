import type { Service } from "./types";

// Prices for a business's services.
// 1) Real prices from the business's own website, when it lists them (pricesFromSite, at build time).
// 2) Otherwise a typical starting price for the trade, shown as "From $X" and marked est,
//    with a note on the site that the owner sets their real prices. Never presented as their price.
const TYPICAL: Record<string, number> = {
  "haircut": 30, "skin fade": 35, "beard trim": 15, "cut + beard": 45,
  "women's haircut": 55, "men's haircut": 30, "color": 90, "blowout": 45,
  "manicure": 25, "pedicure": 40, "gel manicure": 40, "full set": 50,
  "massage": 80, "facial": 75, "body treatment": 90, "couples massage": 160,
  "oil change": 50, "brake service": 150, "diagnostics": 100, "tire service": 25,
  "cleaning": 100, "exam": 75, "whitening": 250, "emergency visit": 150,
  "lash extensions": 120, "lash fill": 60, "lash lift": 75, "brow shaping": 25,
  "brow wax": 15, "bikini wax": 40, "leg wax": 60, "full body wax": 150,
  "bath & brush": 45, "full groom": 65, "nail trim": 15, "puppy groom": 40,
  "custom tattoo": 150, "flash tattoo": 80, "touch-up": 50,
  "class": 20, "personal training": 60, "intro session": 30,
};

export const typicalPrice = (name: string) => TYPICAL[name.trim().toLowerCase()];

// Fills blank prices with typical starting prices (marked est). Real prices are left alone.
export function withPrices(list: Service[]): Service[] {
  return list.map((s) => {
    if (s.price) return s;
    const n = typicalPrice(s.name);
    return n ? { ...s, price: `From $${n}`, est: true } : s;
  });
}
export const hasEstimates = (list: Service[]) => list.some((s) => s.est);

const publicSite = (u: string) => {
  try {
    const b = new URL(u);
    if (!/^https?:$/.test(b.protocol) || /^(localhost|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(b.hostname) || !b.hostname.includes(".") || /\.(local|internal)$/i.test(b.hostname)) return null;
    if (/(facebook|instagram|tiktok|yelp|google|x|twitter)\.com$/i.test(b.hostname.replace(/^www\./, ""))) return null; // no prices to read there
    return b;
  } catch { return null; }
};
const text = (html: string) => html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ")
  .replace(/<\/(p|div|li|tr|td|h\d|dt|dd|span|a|section|article)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "'").replace(/&nbsp;/g, " ").replace(/[ \t]+/g, " ");

// Reads "Service ..... $35" pairs from the business's own website (home, services, prices, menu pages).
// Returns real services with real prices, or [] if it can't find at least 3.
export async function pricesFromSite(site: string): Promise<Service[]> {
  const base = publicSite(site); if (!base) return [];
  const found = new Map<string, string>();
  // All pages at once, 3.5 s each: the finder has ~60 s per run, so this must stay quick.
  const pages = await Promise.all(["", "/services", "/prices", "/pricing", "/menu", "/service-menu"].map(async (path) => {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 3500);
    try {
      const r = await fetch(new URL(path || "/", base).toString(), { signal: ctl.signal, redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; PopulaceAtelierBot/1.0; +https://populaceatelier.com)" } });
      if (!r.ok || !(r.headers.get("content-type") || "").includes("text/html")) return "";
      return (await r.text()).slice(0, 400_000);
    } catch { return ""; } finally { clearTimeout(t); }
  }));
  for (const html of pages) if (found.size < 8 && html) readPairs(html, found);
  const list = Array.from(found.values()).map((v) => { const [name, price] = v.split("|"); return { name, price }; });
  return list.length >= 3 ? list : [];
}

// Adds "name|$price" pairs found in one page of HTML to the map (up to 8).
export function readPairs(html: string, found: Map<string, string>) {
    const lines = text(html).split("\n").map((l) => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length && found.size < 8; i++) {
      // "Gel Manicure $40" / "Gel Manicure - $40+" / name on one line, price alone on the next
      const one = /^([A-Za-z][A-Za-z0-9 &'+/().,-]{2,40}?)\s*(?:[-–—:.…|]+\s*)?\$\s?(\d{1,4}(?:\.\d{2})?)(\+)?\s*$/.exec(lines[i]);
      const two = !one && /^\$\s?(\d{1,4}(?:\.\d{2})?)(\+)?$/.exec(lines[i + 1] || "") && /^[A-Za-z][A-Za-z0-9 &'+/().,-]{2,40}$/.test(lines[i]) ? [lines[i], ...(/^\$\s?(\d{1,4}(?:\.\d{2})?)(\+)?$/.exec(lines[i + 1]) || []).slice(1)] : null;
      const name = (one?.[1] || two?.[0] || "").replace(/[\s.,:-]+$/, "").trim();
      const amt = one?.[2] || two?.[1]; const plus = one?.[3] || two?.[2];
      if (!name || !amt || /total|tax|tip|gift card|deposit|fee|shipping|subtotal|cart/i.test(name) || name.split(" ").length > 6) continue;
      const k = name.toLowerCase(); if (!found.has(k)) found.set(k, `${name}|$${amt.replace(/\.00$/, "")}${plus ? "+" : ""}`);
    }
}
