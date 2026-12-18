import { NextResponse } from "next/server";
import { authUrl } from "@/lib/google";
import { sign } from "@/lib/secret";
import { paidReceptionist } from "@/lib/receptionist";

// Sends the owner to Google to allow calendar access for their receptionist.
export async function GET(req: Request) {
  const session = new URL(req.url).searchParams.get("session") || "";
  const back = (q: string) => NextResponse.redirect(new URL(`/welcome?session_id=${encodeURIComponent(session)}&calendar=${q}#receptionist`, req.url));
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return back("unavailable");
  if (!(await paidReceptionist(session))) return back("error");
  return NextResponse.redirect(authUrl(`${session}.${sign(session)}`));
}
