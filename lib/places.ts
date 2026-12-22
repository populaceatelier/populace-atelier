import { supabase } from "./data";
import { starterServices } from "./starters";
import { pricesFromSite } from "./servicePrices";
import { brandFromSite } from "./brand";
import type { Business, Service } from "./types";

// Builds a business's proposal automatically from Google (Places API, New).
// Needs GOOGLE_PLACES_API_KEY in Vercel (Google Cloud → enable "Places API (New)" → create an API key).
const FIELDS = ["places.id", "places.displayName", "places.formattedAddress", "places.nationalPhoneNumber", "places.rating", "places.userRatingCount",
  "places.regularOpeningHours.weekdayDescriptions", "places.photos", "places.reviews", "places.primaryTypeDisplayName", "places.googleMapsUri", "places.addressComponents", "places.websiteUri", "places.businessStatus"].join(",");

export const placesReady = () => !!process.env.GOOGLE_PLACES_API_KEY;

export type Place = {
  id: string; displayName?: { text: string }; formattedAddress?: string; nationalPhoneNumber?: string; rating?: number; userRatingCount?: number;
  regularOpeningHours?: { weekdayDescriptions?: string[] }; photos?: { name: string }[]; primaryTypeDisplayName?: { text: string }; googleMapsUri?: string; websiteUri?: string; businessStatus?: string;
  reviews?: { rating?: number; text?: { text?: string }; originalText?: { text?: string }; authorAttribution?: { displayName?: string; photoUri?: string } }[];
  addressComponents?: { longText: string; shortText: string; types: string[] }[];
};

export async function findPlace(business: string, city: string): Promise<Place | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY; if (!key) return null;
  const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS },
    body: JSON.stringify({ textQuery: `${business} ${city}`, maxResultCount: 1, languageCode: "en" }), cache: "no-store",
  }).catch(() => null);
  if (!r?.ok) { console.error("places search failed", r?.status, await r?.text().catch(() => "")); return null; }
  const j = await r.json().catch(() => ({}));
  return (j.places && j.places[0]) || null;
}

const DAY: Record<string, string> = { Monday: "Mon", Tuesday: "Tue", Wednesday: "Wed", Thursday: "Thu", Friday: "Fri", Saturday: "Sat", Sunday: "Sun" };
export function hoursText(lines?: string[]) {
  if (!lines?.length) return "";
  return lines.map((l) => l.replace(/^(\w+):\s*/, (_, d) => (DAY[d] || d) + " ").replace(/\u202f|\u2009/g, " ")).join(" · ");
}

// Starter services by trade. Prices are left blank; the owner fills them in after buying.
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 50);

// Finds the business on Google and saves it as a proposal. Returns its slug, or null if not found.
export async function buildFromGoogle(business: string, city: string, email: string): Promise<{ slug: string; name: string } | null> {
  const p = await findPlace(business, city); if (!p?.displayName?.text) return null;
  return buildFromPlace(p, city, email);
}

// Full details (photos, reviews, hours) for one business by its Google place id.
export async function placeDetails(id: string): Promise<Place | null> {
  const key = process.env.GOOGLE_PLACES_API_KEY; if (!key || !/^[\w-]+$/.test(id)) return null;
  const r = await fetch(`https://places.googleapis.com/v1/places/${id}`, { headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS.replace(/places\./g, "") }, cache: "no-store" }).catch(() => null);
  if (!r?.ok) { console.error("place details failed", r?.status); return null; }
  return r.json().catch(() => null);
}

// Saves one Google business as a proposal (six designs). Reuses it if it's already built.
export async function buildFromPlace(p: Place, city: string, email: string): Promise<{ slug: string; name: string } | null> {
  const db = supabase(); if (!db || !p?.displayName?.text) return null;
  const name = p.displayName.text;
  const cityName = p.addressComponents?.find((c) => c.types.includes("locality"))?.longText || city.split(",")[0];
  const state = p.addressComponents?.find((c) => c.types.includes("administrative_area_level_1"))?.shortText || "";
  const base = slugify(`${name} ${cityName}`) || "business";
  // Same business already built? Reuse it.
  const { data: same } = await db.from("businesses").select("slug,address").like("slug", `${base}%`).limit(10);
  const hit = same?.find((b) => b.address === p.formattedAddress); if (hit) return { slug: hit.slug, name };
  const slug = same?.length ? `${base}-${same.length + 1}` : base;
  const trade = p.primaryTypeDisplayName?.text || "";
  const photos = (p.photos || []).slice(0, 8).map((ph) => `/api/photo?n=${encodeURIComponent(ph.name)}`);
  const reviews = (p.reviews || []).map((r) => ({ author: r.authorAttribution?.displayName || "Google user", text: r.originalText?.text || r.text?.text || "", stars: r.rating || 5, photo: r.authorAttribution?.photoUri || "" })).filter((r) => r.text);
  // Real prices from their own website when it lists them; otherwise the starter list (typical prices are filled in when shown).
  const [fromSite, brand] = p.websiteUri ? await Promise.all([pricesFromSite(p.websiteUri).catch(() => []), brandFromSite(p.websiteUri).catch(() => null)]) : [[], null];
  const row = {
    slug, name, trade, city: [cityName, state].filter(Boolean).join(", "), address: p.formattedAddress || "", phone: p.nationalPhoneNumber || "",
    hours: hoursText(p.regularOpeningHours?.weekdayDescriptions), rating: p.rating ?? null, review_count: p.userRatingCount ?? null,
    tagline: p.rating && p.userRatingCount ? `Rated ${p.rating} by ${p.userRatingCount.toLocaleString()} customers in ${cityName}.` : `${trade || "Local business"} in ${cityName}.`,
    services: fromSite.length ? fromSite : starterServices(trade + " " + name), photos, reviews, maps_url: p.googleMapsUri || "", email: email || null, status: "new",
  };
  const { error } = await db.from("businesses").insert(row);
  if (error) { console.error("businesses insert failed", error); return null; }
  // Their own colors/logo for the "made for you" designs (needs the brand column; skipped quietly without it).
  if (brand) await db.from("businesses").update({ brand }).eq("slug", slug).then(() => {}, () => {});
  return { slug, name };
}

export type { Business };
