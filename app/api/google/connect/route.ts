import { NextResponse } from "next/server";
import { authUrl } from "@/lib/google";
import { sign } from "@/lib/secret";
import { paidReceptionist } from "@/lib/receptionist";

// Sends the owner to Google to allow calendar access for their receptionist.
export async function GET(req: Request) {
  const session = new URL(req.url).searchParams.get("session") || "";
  if (!process.env.GOOGLE_CLIENT_ID) return NextResponse.json({ error: "Google sign-in isn't set up yet." }, { status: 503 });
  if (!(await paidReceptionist(session))) return NextResponse.json({ error: "We couldn't confirm your order." }, { status: 403 });
  return NextResponse.redirect(authUrl(`${session}.${sign(session)}`));
}
