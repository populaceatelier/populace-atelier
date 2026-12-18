import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { guessMinutes } from "@/lib/lengths";

export const maxDuration = 30;
// Reads a pasted price list or a photo of a menu board and returns services with prices and lengths.
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.session !== "string") return NextResponse.json({ error: "Bad request" }, { status: 400 });
  if (!(await getOrder(b.session))) return NextResponse.json({ error: "We couldn't confirm your order." }, { status: 403 });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ error: "Menu reading isn't available right now. Add services by hand." }, { status: 503 });
  const text = typeof b.text === "string" ? b.text.slice(0, 8000) : "";
  const img = typeof b.image === "string" ? b.image.match(/^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/) : null;
  if (!text.trim() && !img) return NextResponse.json({ error: "Paste your prices or add a photo." }, { status: 400 });
  if (img && img[3].length > 4_000_000) return NextResponse.json({ error: "That photo is too big. Try a smaller one." }, { status: 400 });
  const trade = typeof b.trade === "string" ? b.trade.slice(0, 60) : "";

  const content: unknown[] = [];
  if (img) content.push({ type: "image", source: { type: "base64", media_type: img[1], data: img[3] } });
  content.push({ type: "text", text: `${text ? `Price list:\n"""\n${text}\n"""\n` : "Read the menu or price board in the photo.\n"}
Business type: ${trade || "unknown"}.
List every service or menu item with its price. Return ONLY JSON: {"items":[{"name":"Skin fade","price":"$40","minutes":45}]}
Rules: name under 50 characters; price like "$40" or "$40+" or "" if none; minutes = how long the appointment takes if written, else 0. No other text.` });

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: process.env.MENU_MODEL || process.env.HELP_MODEL || "claude-haiku-5-5", max_tokens: 3000, messages: [{ role: "user", content }] }),
  }).catch(() => null);
  const j = r ? await r.json().catch(() => null) : null;
  const out = String(j?.content?.[0]?.text || "");
  let items: { name?: unknown; price?: unknown; minutes?: unknown }[] = [];
  try { items = JSON.parse(out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1)).items || []; } catch {}
  const clean = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, n) : "");
  const services = (Array.isArray(items) ? items : []).slice(0, 150).map((x) => {
    const name = clean(x.name, 60); const m = Number(x.minutes);
    return { name, price: clean(x.price, 20), minutes: String(Number.isFinite(m) && m > 0 && m <= 480 ? Math.round(m) : guessMinutes(name, trade)) };
  }).filter((x) => x.name);
  if (!services.length) return NextResponse.json({ error: "We couldn't read any services. Try pasting the text instead." }, { status: 422 });
  return NextResponse.json({ services });
}
