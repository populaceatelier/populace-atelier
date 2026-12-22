import { getUser } from "@/lib/auth";
import { supabase, getBusiness } from "@/lib/data";

// The receptionists the signed-in owner paid for (matched by the email on their order).
export async function myShops() {
  const email = (await getUser()); const db = supabase();
  if (!email || !db) return { email, shops: [] as { session: string; slug: string; name: string }[] };
  const { data } = await db.from("orders").select("session_id,slug,receptionist,created_at").eq("email", email).eq("receptionist", true).order("created_at", { ascending: false }).limit(20);
  const shops = [];
  for (const o of data || []) shops.push({ session: o.session_id as string, slug: o.slug as string, name: (await getBusiness(o.slug))?.name || o.slug });
  return { email, shops };
}
export async function ownsShop(session: string) {
  if (!session) return false;
  const { shops } = await myShops(); return shops.some((s) => s.session === session);
}
