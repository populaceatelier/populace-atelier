import { NextResponse } from "next/server";

// Shows a Google business photo without exposing our API key: looks up the photo's
// short-lived Google image address and redirects to it. Cached for a day.
export async function GET(req: Request) {
  const n = new URL(req.url).searchParams.get("n") || "";
  const w = Math.min(1600, Math.max(200, parseInt(new URL(req.url).searchParams.get("w") || "1200", 10) || 1200));
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key || !/^places\/[\w-]+\/photos\/[\w-]+$/.test(n)) return new NextResponse("Not found", { status: 404 });
  const r = await fetch(`https://places.googleapis.com/v1/${n}/media?maxWidthPx=${w}&skipHttpRedirect=true&key=${key}`, { next: { revalidate: 86400 } }).catch(() => null);
  const j = r?.ok ? await r.json().catch(() => null) : null;
  if (!j?.photoUri) return new NextResponse("Not found", { status: 404 });
  // raw=1: send the image itself (same address as the site), so the page can read its colors.
  if (new URL(req.url).searchParams.get("raw") === "1") {
    const img = await fetch(j.photoUri, { next: { revalidate: 86400 } }).catch(() => null);
    if (!img?.ok) return new NextResponse("Not found", { status: 404 });
    return new NextResponse(img.body, { headers: { "Content-Type": img.headers.get("content-type") || "image/jpeg", "Cache-Control": "public, max-age=86400, s-maxage=86400" } });
  }
  return NextResponse.redirect(j.photoUri, { status: 302, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
