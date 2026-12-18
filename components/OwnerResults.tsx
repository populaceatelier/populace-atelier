import { supabase } from "@/lib/data";
import { withDefaults, type RecConfig } from "@/lib/receptionist";
import { localParts, toMin } from "@/lib/tz";

// "Your results" for shop owners: what the receptionist and online booking did for them this month.
export default async function OwnerResults({ session }: { session: string }) {
  const db = supabase(); if (!db) return null;
  const { data: rec } = await db.from("receptionists").select("config,minutes_included").eq("session_id", session).maybeSingle();
  if (!rec?.config) return null;
  const c = withDefaults(rec.config as RecConfig);
  const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
  const [{ data: calls }, { data: books }] = await Promise.all([
    db.from("calls").select("started_at,seconds").eq("session_id", session).gte("started_at", start.toISOString()).limit(20000),
    db.from("bookings").select("service,source,status,party_size").eq("session_id", session).gte("created_at", start.toISOString()).neq("status", "cancelled").limit(20000),
  ]);
  const cl = calls || [], bk = books || [];
  const afterHours = cl.filter((x) => {
    if (!x.started_at) return false;
    const p = localParts(new Date(x.started_at), c.timezone), m = toMin(p.time);
    return !c.openDays.includes(p.weekday) || m < toMin(c.openTime) || m >= toMin(c.closeTime);
  }).length;
  const minutes = Math.round(cl.reduce((s, x) => s + (x.seconds || 0), 0) / 60);
  const price = (svc: string | null) => {
    const hit = c.services.find((x) => svc && (x.name.toLowerCase() === svc.toLowerCase() || svc.toLowerCase().includes(x.name.toLowerCase())));
    const n = parseFloat((hit?.price || "").replace(/[^\d.]/g, "")); return Number.isFinite(n) ? n : 0;
  };
  const phoneB = bk.filter((b) => b.source !== "web"), webB = bk.filter((b) => b.source === "web");
  const value = Math.round(bk.reduce((s, b) => s + price(b.service), 0));
  const hours = Math.round((cl.length * 4) / 60 * 10) / 10; // ~4 staff minutes per call answered for you
  const tile = (n: string | number, label: string) => <div className="card an-tile"><b>{n}</b><span className="small">{label}</span></div>;
  return (
    <>
      <h2>Your results this month</h2>
      <div className="an-tiles">
        {tile(cl.length, "calls answered")}
        {tile(afterHours, "calls after hours (you'd have missed these)")}
        {tile(phoneB.length, "bookings by phone")}
        {tile(webB.length, "bookings online")}
        {value > 0 && tile("$" + value.toLocaleString(), "in bookings (from your prices)")}
        {tile(hours + " hrs", "of phone time saved")}
        {rec.minutes_included ? tile(`${minutes} / ${rec.minutes_included}`, "plan minutes used") : null}
      </div>
      <p className="small">Booking value uses your listed prices. Time saved assumes about 4 minutes of staff time per call.</p>
    </>
  );
}
