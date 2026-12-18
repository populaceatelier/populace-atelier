import { NextResponse } from "next/server";
import { POLICY, faqAnswer } from "@/lib/faq";
import { supabase } from "@/lib/data";

type Msg = { role: "user" | "assistant"; content: string };
const FALLBACK = "I'm not sure about that one. Tap 'Talk to a person' and we'll reply within 1 business day.";

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  // A ticket for a person
  if (b.ticket) {
    const t = { contact: String(b.contact || "").slice(0, 200), message: String(b.message || "").slice(0, 2000), page: String(b.page || "").slice(0, 300), chat: Array.isArray(b.messages) ? b.messages.slice(-12) : [] };
    if (t.contact.length < 5 || t.message.length < 3) return NextResponse.json({ error: "Add your email or phone and a short message." }, { status: 400 });
    const db = supabase();
    if (!db) return NextResponse.json({ error: "Help desk isn't connected yet." }, { status: 503 });
    const { error } = await db.from("help_tickets").insert(t);
    if (error) return NextResponse.json({ error: "Couldn't save your message." }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const messages: Msg[] = (Array.isArray(b.messages) ? b.messages : []).slice(-12)
    .filter((m: Msg) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m: Msg) => ({ role: m.role, content: m.content.slice(0, 1500) }));
  const last = messages.filter((m) => m.role === "user").pop()?.content || "";
  if (!last) return NextResponse.json({ error: "Empty message" }, { status: 400 });

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ reply: faqAnswer(last) || FALLBACK });

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env.HELP_MODEL || "claude-haiku-5-5",
        max_tokens: 400,
        system: `You are the friendly help assistant for Populace Atelier. Answer in 1-3 short sentences, plain words, no markdown. Only use these facts; if unsure, or the customer wants a refund, billing change, cancellation done for them, or anything you can't do, tell them to tap "Talk to a person". Never invent prices or promises.\n\n${POLICY}`,
        messages,
      }),
    });
    const j = await r.json();
    const reply = j?.content?.[0]?.text || faqAnswer(last) || FALLBACK;
    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json({ reply: faqAnswer(last) || FALLBACK });
  }
}
