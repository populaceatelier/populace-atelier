import { NextResponse } from "next/server";
import { listVoices, type Voice } from "@/lib/retell";

// Voices shown on the setup page. Edit these lists to change the lineup.
const FEATURED = ["Cimo"];          // always shown first (our demo line's voice)
const HIDDEN = ["Iris"];            // never shown

let cache: { at: number; v: unknown[] } | null = null;
export async function GET() {
  if (cache && Date.now() - cache.at < 3600_000) return NextResponse.json(cache.v);
  try {
    const all = await listVoices();
    const name = (v: Voice) => (v.voice_name || "").trim().toLowerCase();
    const hidden = new Set(HIDDEN.map((n) => n.toLowerCase()));
    const featured = FEATURED.map((f) => all.find((v) => name(v) === f.toLowerCase())).filter(Boolean) as Voice[];
    const featuredIds = new Set(featured.map((v) => v.voice_id));
    const pick = all.filter((v) => v.preview_audio_url && !hidden.has(name(v)) && !featuredIds.has(v.voice_id) && (!v.accent || /american|us|english/i.test(v.accent)));
    const seen = new Set<string>();
    const unique = pick.filter((v) => (seen.has(name(v)) ? false : (seen.add(name(v)), true)));
    const by = (g: string) => unique.filter((v) => (v.gender || "").toLowerCase() === g);
    const women = by("female").slice(0, Math.max(0, 4 - featured.filter((v) => (v.gender || "").toLowerCase() === "female").length));
    const men = by("male").slice(0, Math.max(0, 4 - featured.filter((v) => (v.gender || "").toLowerCase() === "male").length));
    const v = [...featured, ...women, ...men].map((x) => ({ id: x.voice_id, name: x.voice_name, gender: x.gender, accent: x.accent, preview: x.preview_audio_url }));
    cache = { at: Date.now(), v };
    return NextResponse.json(v);
  } catch {
    return NextResponse.json([]);
  }
}
