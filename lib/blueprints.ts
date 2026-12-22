// LAYOUT SETTINGS for customer websites.
// Each design (template id) picks its layout pieces based on the TYPE OF BUSINESS.
// Luxe ("classic") and Minimal ("clean") are fixed. Bold, Warm, Heritage and Calm change per business type.
// To tweak: change the pieces below. Options for each piece are listed in the Blueprint type.

export type Category = "food" | "beauty" | "barber" | "auto" | "pet" | "health" | "fitness" | "other";

export type Blueprint = {
  nav: "bar" | "center";                                  // top bar: logo left, or logo centered
  hero: "full" | "split" | "editorial" | "poster" | "collage" | "arch";
  services: "cards" | "menu" | "list" | "tiles";          // cards · menu (price list with dots) · list (rows, photo on hover) · tiles (big numbered blocks)
  gallery: "grid" | "strip" | "polaroid" | "none";        // grid · strip (auto-scrolls) · polaroid (scattered photos)
  reviews: "carousel" | "marquee" | "quote";              // carousel over a photo · sliding row · one big rotating quote
  story: boolean;                                         // short "about us" section with a photo
  stats: boolean;                                         // rating / reviews / 24-7 numbers row
  band: boolean;                                          // full-width photo with the tagline
  booking: "side" | "center";                             // booking next to a photo, or centered on its own
  slideshow: boolean; serviceStrip: boolean; linkStrip: boolean; thanks: boolean;
  order: ("services" | "stats" | "story" | "gallery" | "band" | "reviews" | "booking")[]; // section order between the top and Visit
};

export const PET = /\bpets?\b|groom|\bvet\b|veterinar|\bdogs?\b|\bcats?\b|kennel|puppy|\bpaws?\b|\bwoof|\bk-?9\b|doggy|canine|feline/;
export const AUTO = /\bauto\b|automotive|\bcars?\b|car (repair|wash|care)|mechanic|\btires?\b|\bdetail(ing)?\b|body shop|garage|transmission|\boil change|smog|muffler|collision/;
export function category(trade: string, name = ""): Category {
  const t = `${trade} ${name}`.toLowerCase();
  // Pets first ("dog bakery", "pet care"), and whole words only, so "care" isn't "car" and "catering" isn't "cat".
  if (PET.test(t)) return "pet";
  if (/restaurant|cafe|café|coffee|kitchen|grill|bistro|pizza|taco|bakery|\bbar\b|diner|eatery|\bfood|steak|sushi|bbq|cater/.test(t)) return "food";
  if (/barber/.test(t)) return "barber";
  if (/nail|salon|\bhair|\bspa\b|massage|\blash|\bbrow|\bwax|beauty|facial|esthetic|tattoo/.test(t)) return "beauty";
  if (AUTO.test(t)) return "auto";
  if (/dent|clinic|doctor|chiro|physio|medical|therapy|optom|health/.test(t)) return "health";
  if (/gym|fitness|yoga|pilates|boxing|martial|crossfit|training/.test(t)) return "fitness";
  return "other";
}

const base = { nav: "bar", story: false, stats: true, band: true, booking: "side", slideshow: false, serviceStrip: true, linkStrip: false, thanks: false } as const;
const ORDER_STD: Blueprint["order"] = ["services", "stats", "gallery", "band", "reviews", "booking"];

// Each business gets its own mix: the same seed (its slug) always gives the same choices,
// so two barbershops never look identical. Luxe and Minimal stay fixed; each design keeps its own top section.
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function blueprintFor(templateId: string, cat: Category, seed: string): Blueprint {
  const bp = blueprint(templateId, cat);
  if (templateId === "classic" || templateId === "clean" || !seed) return bp;
  const h = hash(seed + templateId);
  const pickOf = <T,>(list: T[], shift: number) => list[(h >>> shift) % list.length];
  const galleries: Blueprint["gallery"][] = ["grid", "strip", "polaroid"];
  const reviewsOpts: Blueprint["reviews"][] = ["carousel", "quote", "marquee"];
  // Services style: restaurants keep their menu list; others can vary between list styles that suit them.
  const svc: Blueprint["services"][] = cat === "food" ? ["menu"] : cat === "barber" ? ["menu", "tiles", "list"] : cat === "beauty" || cat === "health" ? ["list", "cards", "menu"] : ["tiles", "list", "cards"];
  const out: Blueprint = { ...bp, gallery: pickOf(galleries, 3), reviews: pickOf(reviewsOpts, 7), services: pickOf(svc, 11), story: bp.story || ((h >>> 15) & 1) === 1, band: ((h >>> 17) & 3) !== 0 && bp.band };
  // Shuffle the middle sections a little (services stay near the top, booking stays last).
  const mid = out.order.filter((k) => k !== "services" && k !== "booking" && k !== "stats");
  if (out.story && !mid.includes("story")) mid.push("story");
  for (let i = mid.length - 1; i > 0; i--) { const j = (h >>> (i * 3)) % (i + 1); [mid[i], mid[j]] = [mid[j], mid[i]]; }
  const first = (h >>> 20) & 1 && out.story ? ["story", "services"] : ["services"];
  out.order = [...first, ...(bp.stats ? ["stats"] : []), ...mid.filter((k) => !first.includes(k)), "booking"] as Blueprint["order"];
  return out;
}

export function blueprint(templateId: string, cat: Category): Blueprint {
  switch (templateId) {
    // Fixed (you liked these as they are).
    case "classic": return { ...base, hero: "full", services: "cards", gallery: "grid", reviews: "carousel", slideshow: true, thanks: true, order: ORDER_STD };
    case "clean": return { ...base, hero: "editorial", services: "cards", gallery: "strip", reviews: "marquee", linkStrip: true, order: ORDER_STD };

    // BOLD: giant name across the top, spinning rating badge. Punchy, fewer sections.
    case "bold":
      if (cat === "barber") return { ...base, hero: "poster", services: "menu", gallery: "grid", reviews: "quote", band: false, linkStrip: true, order: ["services", "reviews", "gallery", "stats", "booking"] };
      if (cat === "auto" || cat === "fitness") return { ...base, hero: "poster", services: "tiles", gallery: "strip", reviews: "quote", band: false, order: ["services", "stats", "reviews", "gallery", "booking"] };
      if (cat === "food") return { ...base, hero: "poster", services: "menu", gallery: "polaroid", reviews: "quote", stats: false, order: ["services", "gallery", "reviews", "booking"] };
      return { ...base, hero: "poster", services: "tiles", gallery: "grid", reviews: "quote", band: false, order: ["services", "reviews", "gallery", "booking"] };

    // WARM: friendly and personal. Photo collage, scattered photos, an "about us" story.
    case "vintage":
      if (cat === "food") return { ...base, hero: "split", services: "menu", gallery: "polaroid", reviews: "carousel", story: true, stats: false, thanks: true, order: ["story", "services", "gallery", "reviews", "booking"] };
      if (cat === "pet") return { ...base, hero: "split", services: "list", gallery: "polaroid", reviews: "carousel", story: true, band: false, thanks: true, order: ["services", "gallery", "story", "reviews", "booking"] };
      if (cat === "beauty") return { ...base, hero: "split", services: "list", gallery: "polaroid", reviews: "marquee", story: true, stats: false, thanks: true, order: ["services", "story", "gallery", "reviews", "booking"] };
      return { ...base, hero: "split", services: "list", gallery: "polaroid", reviews: "carousel", story: true, thanks: true, order: ["story", "services", "gallery", "reviews", "booking"] };

    // HERITAGE: established and trusted. Centered logo, photo in an arch, printed-menu price list, big quote.
    case "street":
      if (cat === "food") return { ...base, nav: "center", hero: "arch", services: "menu", gallery: "grid", reviews: "quote", story: true, stats: false, serviceStrip: false, order: ["story", "services", "band", "gallery", "reviews", "booking"] };
      if (cat === "auto") return { ...base, nav: "center", hero: "arch", services: "tiles", gallery: "strip", reviews: "quote", story: true, serviceStrip: false, order: ["services", "stats", "story", "reviews", "gallery", "booking"] };
      return { ...base, nav: "center", hero: "arch", services: "menu", gallery: "strip", reviews: "quote", story: true, serviceStrip: false, thanks: true, order: ["story", "services", "reviews", "band", "gallery", "booking"] };

    // CALM: airy and soft. Floating photo mosaic, gentle list, booking centered on its own.
    case "calm":
      if (cat === "beauty" || cat === "health") return { ...base, hero: "collage", services: "list", gallery: "grid", reviews: "marquee", story: cat === "health", band: false, booking: "center", serviceStrip: false, order: ["services", "gallery", "story", "reviews", "booking"] };
      if (cat === "pet") return { ...base, hero: "collage", services: "tiles", gallery: "strip", reviews: "carousel", band: false, booking: "center", serviceStrip: false, order: ["services", "gallery", "reviews", "booking"] };
      return { ...base, hero: "collage", services: "list", gallery: "strip", reviews: "marquee", booking: "center", serviceStrip: false, order: ["services", "stats", "gallery", "reviews", "booking"] };
  }
  return { ...base, hero: "full", services: "cards", gallery: "grid", reviews: "carousel", order: ORDER_STD };
}
