import { NextResponse } from "next/server";
import { listVoices } from "@/lib/retell";

// A short list of natural English voices with preview clips, for the setup page.
let cache: { at: number; v: unknown[] } | null = null;
export async function GET() {
  if (cache && Date.now() - cache.at < 3600_000) return NextResponse.json(cache.v);
  try {
    const all = await listVoices();
    const pick = all.filter((v) => v.preview_audio_url && (!v.accent || /american|us|english/i.test(v.accent)));
    const by = (g: string) => pick.filter((v) => (v.gender || "").toLowerCase() === g).slice(0, 4);
    const v = [...by("female"), ...by("male")].map((x) => ({ id: x.voice_id, name: x.voice_name, gender: x.gender, accent: x.accent, preview: x.preview_audio_url }));
    cache = { at: Date.now(), v };
    return NextResponse.json(v);
  } catch {
    return NextResponse.json([]);
  }
}
