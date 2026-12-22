import { fixStarter } from "./starters";
import { createClient } from "@supabase/supabase-js";
import type { Business } from "./types";

import { sampleBusiness } from "./samples";

// Example businesses (/p/sample, /p/sample-auto, …) live in lib/samples.ts.
export const SAMPLE = sampleBusiness("sample")!;

export function supabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function getBusiness(slug: string): Promise<Business | null> {
  const raw = await getBase(slug);
  if (!raw) return null;
  const base = { ...raw, services: fixStarter(raw.services, raw.trade, raw.name) }; // e.g. a groomer once saved with car services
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
  const sample = sampleBusiness(slug); if (sample) return sample;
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
    brand: data.brand ?? null,
  };
}
