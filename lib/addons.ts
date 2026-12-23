import { supabase } from "@/lib/data";

// Extras sold inside the owner app. They show as locked tabs until the owner asks for one and you turn it on in Admin.
export type AddonId = "google" | "winback" | "ads" | "loyalty" | "scenes";
export type Addon = { icon: string; name: string; price: string; soon?: boolean; line: string; gets: string[]; example: [string, string][] };
export const ADDONS: Record<AddonId, Addon> = {
  google: { icon: "◉", name: "Google manager", price: "$39/mo", line: "We keep your Google profile fresh, so people who find you there pick you.",
    gets: ["A new post every week", "Replies to your reviews, once you approve us to answer them", "Hours, photos and services kept current", "Your Google profile itself is always free, and you stay its owner"],
    example: [["New post", "Holiday hours and gift cards"], ["Review from Maria", "Reply ready for you"], ["Photos", "4 new ones added"]] },
  winback: { icon: "↺", name: "Win-back texts", price: "$49/mo", soon: true, line: "A friendly text to customers who haven't been in for a while.",
    gets: ["Finds customers who haven't been back", "Sends only to people who agreed to get texts", "Books them straight into your calendar", "They can reply STOP any time"],
    example: [["Jessica M.", "Last visit 74 days ago"], ["David R.", "Last visit 91 days ago"], ["Ana P.", "Booked again"]] },
  ads: { icon: "◈", name: "Meta ads", price: "$149/mo + your ad budget", line: "Facebook and Instagram ads for your shop, run for you.",
    gets: ["One new ad every week", "Shown to people near your shop", "A weekly text with what it cost and what it brought in", "You set the budget and pay Meta directly"],
    example: [["This week's ad", "New client special"], ["People reached", "Example only"], ["Bookings from ads", "Example only"]] },
  loyalty: { icon: "♡", name: "Loyalty card", price: "Coming soon", soon: true, line: "A digital punch card that lives in your customer's phone wallet.",
    gets: ["No app for customers to download", "Your colors and logo", "Rewards you choose"],
    example: [["Visits", "7 of 10"], ["Next reward", "Free add-on"], ["Card holders", "Example only"]] },
  scenes: { icon: "◇", name: "Custom 3D scene", price: "$299 once", line: "A moving 3D scene made for your shop, at the top of your website.",
    gets: ["Designed around your work and colors", "Works on phones and computers", "You approve it before it goes live"],
    example: [["Scene", "Opening shot"], ["Colors", "Matched to your brand"], ["Status", "Waiting for your OK"]] },
};
export const isAddon = (v: string): v is AddonId => Object.prototype.hasOwnProperty.call(ADDONS, v);

export type AddonStatus = "requested" | "active";
// What this shop has asked for or already has. Empty until the database update is run.
export async function addonsFor(session: string): Promise<Partial<Record<AddonId, AddonStatus>>> {
  const db = supabase(); if (!db) return {};
  const { data } = await db.from("addons").select("addon,status").eq("session_id", session);
  const out: Partial<Record<AddonId, AddonStatus>> = {};
  for (const r of data || []) if (isAddon(r.addon) && (r.status === "requested" || r.status === "active")) out[r.addon] = r.status;
  return out;
}

// Callers whose last call was 60+ days ago: a real number for the Win-back tab. Null when there's nothing to say.
export async function quietCallers(session: string): Promise<number | null> {
  const db = supabase(); if (!db) return null;
  const since = new Date(Date.now() - 60 * 86400_000).toISOString();
  const [{ data: old }, { data: recent }] = await Promise.all([
    db.from("calls").select("from_number").eq("session_id", session).lt("started_at", since).not("from_number", "is", null).limit(1000),
    db.from("calls").select("from_number").eq("session_id", session).gte("started_at", since).not("from_number", "is", null).limit(1000),
  ]);
  if ((recent || []).length >= 1000) return null; // too many calls to count reliably here
  const back = new Set((recent || []).map((r) => r.from_number));
  const quiet = new Set((old || []).map((r) => r.from_number).filter((n) => n && !back.has(n)));
  return quiet.size || null;
}
