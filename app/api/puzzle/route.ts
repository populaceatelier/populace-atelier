import { NextResponse } from "next/server";

// The discount puzzle. Answers are checked here, so the code never appears in the page's source.
const ANSWERS: string[][] = [
  ["receptionist", "ai receptionist", "an ai receptionist", "a receptionist", "the receptionist", "ai"],
  ["website", "a website", "web site", "site", "your website", "the website"],
  ["booking", "bookings", "book"],
];
const norm = (s: unknown) => (typeof s === "string" ? s.toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim() : "");
const hits = new Map<string, number[]>();

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "x";
  const now = Date.now(); const list = (hits.get(ip) || []).filter((t) => now - t < 600_000); list.push(now); hits.set(ip, list);
  if (list.length > 60) return NextResponse.json({ error: "Slow down a little and try again in a few minutes." }, { status: 429 });
  const b = await req.json().catch(() => null);
  const answers: unknown[] = Array.isArray(b?.answers) ? b.answers.slice(0, 3) : [];
  // How many in a row are right (so the page can unlock the next riddle).
  let solved = 0;
  for (let i = 0; i < answers.length; i++) { if (ANSWERS[i].includes(norm(answers[i]))) solved++; else break; }
  return NextResponse.json({ solved, ...(solved === 3 ? { code: process.env.PUZZLE_CODE || "TENDERS" } : {}) });
}
