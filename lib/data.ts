import { createClient } from "@supabase/supabase-js";
import type { Business } from "./types";

// Sample business used until Supabase is connected, and at /p/sample.
export const SAMPLE: Business = {
  slug: "sample",
  name: "Crown & Blade Barbers",
  trade: "Barbershop",
  city: "Dallas, TX",
  address: "123 Main St, Dallas, TX",
  phone: process.env.NEXT_PUBLIC_DEMO_NUMBER || "(214) 555-0147",
  hours: "Tue–Sat 9am–7pm",
  rating: 4.9,
  reviewCount: 212,
  tagline: "Classic cuts. Sharp fades. No waiting.",
  services: [
    { name: "Haircut", price: "$35" },
    { name: "Skin fade", price: "$40" },
    { name: "Beard trim", price: "$20" },
    { name: "Cut + beard", price: "$50" },
  ],
  photos: [],
  reviews: [],
  mapsUrl: "https://maps.google.com/?q=Crown+%26+Blade+Barbers+Dallas",
};

export function supabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function getBusiness(slug: string): Promise<Business | null> {
  const base = await getBase(slug);
  if (!base) return null;
  const db = supabase();
  if (!db) return base;
  const { data: e } = await db.from("site_edits").select("*").eq("slug", slug).maybeSingle();
  if (!e) return base;
  return {
    ...base,
    services: Array.isArray(e.services) && e.services.length ? e.services : base.services,
    hours: e.hours || base.hours,
    phone: e.phone || base.phone,
    address: e.address || base.address,
  };
}

async function getBase(slug: string): Promise<Business | null> {
  if (slug === "sample") return SAMPLE;
  const db = supabase();
  if (!db) return null;
  const { data, error } = await db.from("businesses").select("*").eq("slug", slug).maybeSingle();
  if (error || !data) return null;
  return {
    slug: data.slug,
    name: data.name,
    trade: data.trade ?? "",
    city: data.city ?? "",
    address: data.address ?? "",
    phone: data.phone ?? "",
    hours: data.hours ?? "",
    rating: data.rating,
    reviewCount: data.review_count,
    tagline: data.tagline ?? "",
    services: data.services ?? [],
    photos: data.photos ?? [],
    reviews: data.reviews ?? [],
    mapsUrl: data.maps_url ?? "",
  };
}
