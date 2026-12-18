import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { sendEmail, siteUrl } from "@/lib/email";

const sent = new Map<string, number>();
// "Finish later": emails the setup link to the email on the order (never to an address typed in, so it can't be abused).
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const order = typeof b?.session === "string" ? await getOrder(b.session) : null;
  if (!order) return NextResponse.json({ error: "We couldn't confirm your order." }, { status: 403 });
  if (!order.email) return NextResponse.json({ error: "No email on this order. Bookmark this page instead." }, { status: 400 });
  if (Date.now() - (sent.get(order.session) || 0) < 120_000) return NextResponse.json({ error: "Already sent. Check your inbox (and spam)." }, { status: 429 });
  sent.set(order.session, Date.now());
  const ok = await sendEmail(order.email, "Your setup link (pick up where you left off)", [
    "Here's your setup link. Your progress is saved, so you can continue on any phone or computer.",
    { link: `${siteUrl()}/welcome?session_id=${order.session}`, label: "Continue my setup" },
    "Or sign in at populaceatelier.com/login with this email.",
  ]);
  if (!ok) return NextResponse.json({ error: "Email isn't working right now. Bookmark this page instead." }, { status: 503 });
  const [u, d] = order.email.split("@");
  return NextResponse.json({ ok: true, to: `${u.slice(0, 2)}…@${d}` });
}
