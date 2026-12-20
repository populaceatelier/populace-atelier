import { NextResponse } from "next/server";
import { getBusiness } from "@/lib/data";
import { createWebCall } from "@/lib/retell";
import { demoAgentId, demoVars } from "@/lib/demoAgent";
import { supabase } from "@/lib/data";

// Starts a browser demo call with the business's own receptionist (max 3 minutes; nothing gets booked).
const hits = new Map<string, number[]>();
export async function POST(req: Request) {
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "x";
  const now = Date.now();
  for (const [k, v] of hits) { const keep = v.filter((t) => now - t < 3600_000); if (keep.length) hits.set(k, keep); else hits.delete(k); }
  const list = hits.get(ip) || []; list.push(now); hits.set(ip, list);
  const all = Array.from(hits.values()).reduce((n, v) => n + v.length, 0);
  if (list.length > 4 || all > 40) return NextResponse.json({ error: "Too many demo calls right now. Try again in a bit, or call our demo line." }, { status: 429 });
  if (!process.env.RETELL_API_KEY) return NextResponse.json({ error: "Demo calls aren't set up yet." }, { status: 503 });
  const b = await req.json().catch(() => ({}));
  const biz = typeof b.slug === "string" ? await getBusiness(b.slug) : null;
  if (!biz) return NextResponse.json({ error: "Business not found." }, { status: 404 });
  try {
    const agent = await demoAgentId();
    const call = await createWebCall(agent, demoVars(biz), { demo: true, slug: biz.slug });
    return NextResponse.json({ accessToken: call.access_token, callId: call.call_id, transport: call.transport || "gateway", iceServers: call.ice_servers || [] });
  } catch (e) {
    const why = String((e as Error)?.message || e).replace(/key_[A-Za-z0-9]+/g, "key_…").slice(0, 240);
    console.error("demo call", why);
    // Saved so the admin page can show the exact reason.
    await supabase()?.from("job_runs").upsert({ job: "demo_call_error", ran_at: new Date().toISOString(), ok: false, detail: why }).then(() => {}, () => {});
    const short = /RETELL_API_KEY/.test(why) ? "Retell isn't connected" : /Database/.test(why) ? "database not connected" : (/Retell (\S+) (\d{3})/.exec(why) || []).slice(1).join(" ") || "server error";
    return NextResponse.json({ error: `Couldn't start the demo (${short}). Please try again.`, why }, { status: 500 });
  }
}
