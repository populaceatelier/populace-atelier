import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { adminToken } from "@/lib/admin";

// Admin sign-in. Limited to 8 wrong tries per 15 minutes per device (and 30 overall), so the key can't be guessed.
const fails = new Map<string, number[]>();
const same = (a: string, b: string) => { const x = createHash("sha256").update(a).digest(), y = createHash("sha256").update(b).digest(); return timingSafeEqual(x, y); };
export async function POST(req: Request) {
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "x";
  const now = Date.now();
  for (const [k, v] of fails) { const keep = v.filter((t) => now - t < 900_000); if (keep.length) fails.set(k, keep); else fails.delete(k); }
  const mine = fails.get(ip) || [], all = Array.from(fails.values()).reduce((n, v) => n + v.length, 0);
  if (mine.length >= 8 || all >= 30) return NextResponse.redirect(new URL("/admin?wrong=wait", req.url), 303);
  const form = await req.formData();
  const given = String(form.get("key") || "");
  const ok = !!process.env.ADMIN_KEY && same(given, process.env.ADMIN_KEY);
  if (!ok) { mine.push(now); fails.set(ip, mine); await new Promise((r) => setTimeout(r, 600)); }
  const res = NextResponse.redirect(new URL("/admin" + (ok ? "" : "?wrong=1"), req.url), 303);
  if (ok) res.cookies.set("pa_admin", adminToken(), { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return res;
}
