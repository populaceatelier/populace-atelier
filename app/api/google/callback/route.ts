import { NextResponse } from "next/server";
import { exchangeCode } from "@/lib/google";
import { verify } from "@/lib/secret";
import { supabase } from "@/lib/data";
import { refreshPrompt } from "@/lib/provision";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const [session, sig] = (u.searchParams.get("state") || "").split(".");
  const back = (q: string) => NextResponse.redirect(new URL(`/welcome?session_id=${encodeURIComponent(session || "")}&calendar=${q}#receptionist`, req.url));
  if (!session || !verify(session, sig || "")) return NextResponse.json({ error: "Invalid link" }, { status: 400 });
  if (u.searchParams.get("error")) return back("cancelled");
  try {
    const { refresh, email } = await exchangeCode(u.searchParams.get("code") || "");
    const db = supabase(); if (!db) throw new Error("no db");
    const { data } = await db.from("receptionists").select("session_id").eq("session_id", session).maybeSingle();
    if (data) await db.from("receptionists").update({ google_refresh: refresh, google_email: email, google_broken_at: null, updated_at: new Date().toISOString() }).eq("session_id", session);
    else await db.from("receptionists").insert({ session_id: session, google_refresh: refresh, google_email: email });
    await refreshPrompt(session).catch(() => {});
    return back("connected");
  } catch (e) {
    console.error("google callback", e);
    return back("error");
  }
}
