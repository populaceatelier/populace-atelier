import { NextResponse } from "next/server";
import { adminToken } from "@/lib/admin";

export async function POST(req: Request) {
  const form = await req.formData();
  const ok = !!process.env.ADMIN_KEY && form.get("key") === process.env.ADMIN_KEY;
  const res = NextResponse.redirect(new URL("/admin" + (ok ? "" : "?wrong=1"), req.url), 303);
  if (ok) res.cookies.set("pa_admin", adminToken(), { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return res;
}
