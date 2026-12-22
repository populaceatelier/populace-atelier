import type { Business } from "./types";
import type { Template } from "./templates";
import { category, type Category } from "./blueprints";
import { hsl } from "./brand";

// The "made for you" half of every proposal: 3 designs styled around THIS business.
//  - If we could read their own website: their colors, logo and font (two versions), plus one look made for their trade.
//  - Otherwise: three looks made for their kind of business (a groomer gets playful and bright, a barber gets old-school, ...).
// Each one reuses one of our six layouts underneath, so everything (booking, reviews, mobile) keeps working.

type Kit = Omit<Template, "id" | "heroStyle"> & { layout: string; decor: string };
const K = (name: string, mood: string, bg: string, ink: string, accent: string, accentInk: string, font: string, body: string, layout: string, decor: string): Kit =>
  ({ name, mood, bg, ink, accent, accentInk, font, body, layout, decor });
const F = {
  fredoka: "Fredoka, 'Baloo 2', Arial, sans-serif", baloo: "'Baloo 2', Fredoka, Arial, sans-serif", nunito: "Nunito, Arial, sans-serif",
  italiana: "Italiana, Georgia, serif", playfair: "'Playfair Display', Georgia, serif", bebas: "'Bebas Neue', Oswald, Arial, sans-serif",
  archivo: "'Archivo Black', Arial, sans-serif", righteous: "Righteous, Arial, sans-serif", abril: "'Abril Fatface', Georgia, serif",
  quick: "Quicksand, Nunito, Arial, sans-serif", fraunces: "Fraunces, Georgia, serif", manrope: "Manrope, Arial, sans-serif", inter: "Inter, Arial, sans-serif",
};

// Three looks per kind of business, based on what the best real sites in that trade look like.
export const KITS: Record<Category, Kit[]> = {
  pet: [
    K("Playful", "Bright, bubbly, made for pet lovers", "#FCE8F3", "#2A1630", "#D63F8C", "#FFFFFF", F.fredoka, F.nunito, "calm", "confetti"),
    K("Sunny", "Cheerful, warm, family-friendly", "#FFF6DD", "#2B2111", "#0E8F8F", "#FFFFFF", F.fredoka, F.nunito, "vintage", "dots"),
    K("Splash", "Fresh and clean, like bath time", "#E5F5FB", "#0F2A3A", "#1A7FB8", "#FFFFFF", F.baloo, F.nunito, "clean", "waves"),
  ],
  beauty: [
    K("Blush", "Soft, feminine, pampering", "#FBEDEE", "#3A1F27", "#B9566F", "#FFFFFF", F.italiana, F.manrope, "calm", "dots"),
    K("Glow", "Dreamy, modern, self-care", "#F3EEFA", "#2A2140", "#8452CF", "#FFFFFF", F.playfair, F.nunito, "clean", "waves"),
    K("Noir rosé", "Glamorous, evening, high-end", "#151214", "#F6EBEE", "#E3A6B5", "#151214", F.italiana, F.manrope, "classic", "grain"),
  ],
  barber: [
    K("Old school", "Classic barber pole, trusted", "#F3EBDD", "#1B2238", "#B3262E", "#FFFFFF", F.bebas, F.manrope, "street", "stripes"),
    K("Smoke", "Dark, sharp, after-hours", "#121314", "#EDEDED", "#D4A24C", "#121314", F.bebas, F.inter, "bold", "grain"),
    K("Fresh fade", "Clean lines, modern cuts", "#EEF2F5", "#111820", "#2357C2", "#FFFFFF", F.archivo, F.inter, "clean", "stripes"),
  ],
  food: [
    K("Diner", "Retro, friendly, come hungry", "#FFF4E6", "#2A160E", "#D2362A", "#FFFFFF", F.righteous, F.nunito, "vintage", "dots"),
    K("Market", "Chalkboard, local, handmade", "#1E2A22", "#F4EFE2", "#F2B544", "#1E2A22", F.abril, F.manrope, "street", "grain"),
    K("Fresh", "Light, healthy, garden-fresh", "#F4F8EC", "#1E2A14", "#4F7F26", "#FFFFFF", F.fredoka, F.nunito, "calm", "confetti"),
  ],
  auto: [
    K("Garage", "Tough, fast, no-nonsense", "#121212", "#F2F2F2", "#F5C400", "#121212", F.bebas, F.inter, "bold", "stripes"),
    K("Chrome", "Polished, precise, showroom", "#E9EDF1", "#0E1620", "#C8102E", "#FFFFFF", F.archivo, F.inter, "clean", "none"),
    K("Racing", "Speed, energy, motorsport", "#0D1B2A", "#EAF1F8", "#FF6B1A", "#0D1B2A", F.righteous, F.inter, "bold", "stripes"),
  ],
  health: [
    K("Care", "Calm, gentle, reassuring", "#EEF6FB", "#0F2638", "#1C7393", "#FFFFFF", F.quick, F.nunito, "calm", "waves"),
    K("Natural", "Holistic, earthy, balanced", "#F1F5EE", "#1D2A20", "#3F7D58", "#FFFFFF", F.fraunces, F.nunito, "vintage", "dots"),
    K("Modern clinic", "Bright, trustworthy, current", "#F7FAFC", "#0B1B2B", "#0B8A7C", "#FFFFFF", F.quick, F.inter, "clean", "none"),
  ],
  fitness: [
    K("Neon", "Loud, electric, all-out", "#0B0B0F", "#F4F4F4", "#C6FF3D", "#0B0B0F", F.bebas, F.inter, "bold", "stripes"),
    K("Grit", "Raw, iron, hard work", "#1A1714", "#F1E9DF", "#E4572E", "#1A1714", F.archivo, F.manrope, "street", "grain"),
    K("Energy", "Upbeat, welcoming, all levels", "#FFF3EC", "#1E1410", "#E2471F", "#FFFFFF", F.righteous, F.nunito, "calm", "confetti"),
  ],
  other: [
    K("Friendly", "Warm, local, easygoing", "#FFF8EE", "#26211B", "#C9621C", "#FFFFFF", F.fredoka, F.nunito, "vintage", "dots"),
    K("Modern", "Crisp, confident, current", "#F4F6F8", "#121821", "#3651C9", "#FFFFFF", F.archivo, F.inter, "clean", "none"),
    K("Bold local", "Dark, punchy, stands out", "#15181D", "#F3F3F0", "#F2B544", "#15181D", F.bebas, F.inter, "bold", "grain"),
  ],
};

// Tiny color helpers.
const rgb = (h: string) => { const n = parseInt(h.replace("#", "").slice(0, 6), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hex = (c: number[]) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = (h: string) => { const c = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const inkOn = (bg: string) => (contrast("#FFFFFF", bg) >= contrast("#141414", bg) ? "#FFFFFF" : "#141414");
function readable(c: string, bg: string, min = 3) { let x = c; for (let i = 0; i < 10 && contrast(x, bg) < min; i++) x = mix(x, lum(bg) > 0.4 ? "#000000" : "#FFFFFF", 0.15); return x; }

export type BrandInfo = { colors?: string[]; logo?: string; font?: string; from?: string } | null | undefined;
export const TAILORED_IDS = ["mine1", "mine2", "mine3"] as const;
export const isTailored = (id: string) => (TAILORED_IDS as readonly string[]).includes(id);
const googleFont = (f: string) => `https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, "+")}:wght@400;600;700&display=swap`;

function fromKit(id: string, k: Kit): Template {
  return { id, name: k.name, mood: k.mood, bg: k.bg, ink: k.ink, accent: k.accent, accentInk: k.accentInk, font: k.font, body: k.body, heroStyle: "photo-top", layout: k.layout, decor: k.decor, tailored: true };
}

// The three "made for you" designs for one business.
export function tailoredFor(biz: Pick<Business, "trade" | "name"> & { brand?: BrandInfo }): Template[] {
  const kits = KITS[category(biz.trade, biz.name)];
  const b = biz.brand;
  const c1 = b?.colors?.[0];
  if (!c1) return kits.map((k, i) => fromKit(TAILORED_IDS[i], k));
  const c2 = b?.colors?.[1] || mix(c1, "#FFFFFF", 0.45);
  const font = b?.font ? `'${b.font}', ${kits[0].font}` : kits[0].font;
  const fontUrl = b?.font ? googleFont(b.font) : undefined;
  const site = b?.from ? ` from ${b.from}` : "";
  // 1) Their brand, light: a soft tint of their main color, their color for buttons.
  const lightBg = hsl(c1).l > 0.82 ? c1 : mix(c1, "#FFFFFF", 0.88);
  const a1 = readable(c1, lightBg);
  const one: Template = { ...fromKit("mine1", kits[0]), name: "Your brand", mood: `Your own colors${b?.logo ? ", logo" : ""}${b?.font ? " and font" : ""}${site}`,
    bg: lightBg, ink: mix(c1, "#0E0E0E", 0.86), accent: a1, accentInk: inkOn(a1), font, fontUrl, logo: b?.logo };
  // 2) Their brand, bold: their main color as a deep background, second color for buttons.
  const deep = hsl(c1).l < 0.3 ? c1 : mix(c1, "#0B0B0B", 0.62);
  const a2 = readable(hsl(c2).l > 0.35 ? c2 : mix(c2, "#FFFFFF", 0.5), deep, 3);
  const two: Template = { ...fromKit("mine2", kits[1]), name: "Your brand, bold", mood: `Your colors, dialed up${b?.logo ? ", with your logo" : ""}`,
    bg: deep, ink: mix(c1, "#FFFFFF", 0.92), accent: a2, accentInk: inkOn(a2), font, fontUrl, logo: b?.logo };
  // 3) A look made for their trade, using their main color as its accent.
  const k3 = kits[2]; const a3 = readable(c1, k3.bg);
  const three: Template = { ...fromKit("mine3", k3), mood: `${k3.mood}, in your color`, accent: a3, accentInk: inkOn(a3), logo: b?.logo };
  return [one, two, three];
}
