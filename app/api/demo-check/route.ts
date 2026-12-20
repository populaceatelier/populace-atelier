import { NextResponse } from "next/server";

// Pretend calendar check for the browser demo receptionist. Waits a moment so it sounds like
// someone looking at the calendar, then says the time is open. Nothing is read or booked.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const a = (b?.args || {}) as { day?: string; time?: string };
  await new Promise((r) => setTimeout(r, 1600 + Math.random() * 900));
  const day = String(a.day || "that day").slice(0, 40);
  const time = String(a.time || "").slice(0, 20);
  const result = time
    ? `${time} on ${day} is open. (Demo: say it looks like that spot is available.)`
    : `On ${day} there are openings at 11:30 AM, 2:30 PM and 4:00 PM. Offer two of them.`;
  return NextResponse.json({ result });
}
