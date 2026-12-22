import { PET, AUTO } from "./blueprints";
import { tailoredFor, isTailored, type BrandInfo } from "./tailor";
// The 6 website designs every proposal shows. Each one is filled with the
// business's own name, photos, services, hours and reviews.
export type Template = {
  id: string;
  name: string;
  mood: string; // the feeling this style gives, shown on proposals
  bg: string;
  ink: string;
  accent: string;
  accentInk: string;
  font: string; // CSS font-family for headings
  body?: string; // CSS font-family for body text (one special font + one plain font)
  heroStyle: "photo-top" | "photo-full" | "split";
  // "Made for you" designs (lib/tailor.ts) borrow one of the six layouts and add their own touches.
  layout?: string; decor?: string; logo?: string; fontUrl?: string; tailored?: boolean;
};

// Six styles, each built around a feeling rather than a color. Ids stay the same (saved orders use them).
export const TEMPLATES: Template[] = [
  { id: "classic", name: "Luxe", mood: "Dark, upscale, candle-lit", bg: "#0F0E0D", ink: "#F3EDE3", accent: "#C9A86A", accentInk: "#0F0E0D", font: "'Playfair Display', Georgia, serif", heroStyle: "photo-full", body: "Manrope, Arial, sans-serif" },
  { id: "clean", name: "Minimal", mood: "Clean, bright, gallery-like", bg: "#FAFAF7", ink: "#151515", accent: "#151515", accentInk: "#FAFAF7", font: "Syne, Arial, sans-serif", heroStyle: "photo-top", body: "Inter, Arial, sans-serif" },
  { id: "bold", name: "Bold", mood: "Confident, modern, high-energy", bg: "#141517", ink: "#F5F5F2", accent: "#FF7A45", accentInk: "#141517", font: "Oswald, Arial, sans-serif", heroStyle: "photo-full", body: "Inter, Arial, sans-serif" },
  { id: "vintage", name: "Warm", mood: "Cozy, handmade, welcoming", bg: "#F4EEE5", ink: "#2B2420", accent: "#B4532A", accentInk: "#FFF8F0", font: "Fraunces, Georgia, serif", heroStyle: "split", body: "Manrope, Arial, sans-serif" },
  { id: "street", name: "Heritage", mood: "Classic, trusted, established", bg: "#13251E", ink: "#F1EADB", accent: "#C8A15A", accentInk: "#13251E", font: "'Cormorant Garamond', Georgia, serif", heroStyle: "photo-top", body: "'Hanken Grotesk', Arial, sans-serif" },
  { id: "calm", name: "Calm", mood: "Soft, airy, relaxing", bg: "#EEF1EC", ink: "#1E2B24", accent: "#4F6F5A", accentInk: "#F4F7F2", font: "'Bricolage Grotesque', Arial, sans-serif", heroStyle: "split", body: "'Hanken Grotesk', Arial, sans-serif" },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

// Which styles suit which kind of business, best first. Used to order the six designs
// on a proposal (the first one is shown as "Picked for you") and as the default on /s/<slug>.
// Which designs to show first. Light designs (Minimal, Calm, Warm) lead for almost everyone: salons, nails, spas,
// groomers, cafes, clinics. Only naturally dark trades (barbers, tattoo, auto, gyms, bars and steakhouses) lead with dark ones.
export function designOrder(trade: string, name = ""): string[] {
  const t = `${trade || ""} ${name || ""}`.toLowerCase();
  const pick =
    PET.test(t) ? ["clean", "calm", "vintage"] :
    /barber/.test(t) ? ["bold", "street", "classic"] :
    /tattoo|piercing/.test(t) ? ["bold", "classic", "street"] :
    AUTO.test(t) ? ["bold", "street", "classic"] :
    /\bgym|fitness|boxing|martial|crossfit/.test(t) ? ["bold", "street", "classic"] :
    /\bbar\b|lounge|steak|wine|cocktail|pub\b/.test(t) ? ["classic", "street", "bold"] :
    /nail|\blash|\bbrow|\bwax|beauty|\bspa\b|massage|facial|esthetic|salon|\bhair/.test(t) ? ["clean", "calm", "vintage"] :
    /cafe|coffee|bakery|dessert|pizza|taco|diner|restaurant|kitchen|grill|bistro|cater/.test(t) ? ["vintage", "clean", "calm"] :
    /\bdent|clinic|doctor|chiro|physio|medical|therapy|yoga|pilates/.test(t) ? ["clean", "calm", "vintage"] :
    /\blaw\b|account|insur|real estate|financ/.test(t) ? ["clean", "street", "classic"] :
    ["clean", "calm", "vintage"];
  return [...pick, ...TEMPLATES.map((x) => x.id).filter((id) => !pick.includes(id))];
}

// Every proposal's six designs: our three best styles for this kind of business, then three made around the business itself.
type Biz = { trade: string; name: string; brand?: BrandInfo };
export function designsFor(biz: Biz): Template[] {
  return [...designOrder(biz.trade, biz.name).slice(0, 3).map(templateById), ...tailoredFor(biz)];
}
export function designById(id: string | undefined | null, biz: Biz): Template | null {
  if (!id) return null;
  if (isTailored(id)) return tailoredFor(biz).find((t) => t.id === id) || null;
  return TEMPLATES.find((t) => t.id === id) || null;
}
export const isDesignId = (id: string) => isTailored(id) || TEMPLATES.some((t) => t.id === id);
