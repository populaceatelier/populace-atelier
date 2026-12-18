import { NextResponse } from "next/server";
import { clearUser } from "@/lib/auth";
export async function POST(req: Request) {
  const res = NextResponse.redirect(new URL("/", req.url), 303);
  res.cookies.set(clearUser.name, clearUser.value, clearUser.options);
  return res;
}
