import { supabase } from "@/lib/data";
import { encrypt, decrypt } from "@/lib/secret";

// Google Calendar for one shop: read busy times and add / remove bookings.
const SCOPES = ["openid", "email", "https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar.freebusy"];
const redirect = () => `${process.env.SITE_URL || "https://populaceatelier.com"}/api/google/callback`;

export function authUrl(state: string) {
  const p = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID || "", redirect_uri: redirect(), response_type: "code", scope: SCOPES.join(" "), access_type: "offline", prompt: "consent", include_granted_scopes: "true", state });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + p.toString();
}

export async function exchangeCode(code: string) {
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID || "", client_secret: process.env.GOOGLE_CLIENT_SECRET || "", redirect_uri: redirect(), grant_type: "authorization_code" }) });
  const j = await r.json();
  if (!r.ok || !j.refresh_token) throw new Error(j.error_description || j.error || "Google didn't return access. Try again.");
  let email = "";
  try { email = JSON.parse(Buffer.from(String(j.id_token).split(".")[1], "base64url").toString()).email || ""; } catch {}
  return { refresh: encrypt(j.refresh_token as string), email };
}

const tokenCache = new Map<string, { token: string; until: number }>();
async function accessToken(sessionId: string) {
  const hit = tokenCache.get(sessionId); if (hit && hit.until > Date.now()) return hit.token;
  const db = supabase(); if (!db) throw new Error("no db");
  const { data } = await db.from("receptionists").select("google_refresh").eq("session_id", sessionId).maybeSingle();
  if (!data?.google_refresh) throw new Error("Google not connected");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID || "", client_secret: process.env.GOOGLE_CLIENT_SECRET || "", refresh_token: decrypt(data.google_refresh), grant_type: "refresh_token" }) });
  const j = await r.json(); if (!r.ok) throw new Error("Google token refresh failed: " + (j.error || r.status));
  tokenCache.set(sessionId, { token: j.access_token, until: Date.now() + (Number(j.expires_in || 3000) - 120) * 1000 });
  return j.access_token as string;
}

export async function busy(sessionId: string, from: Date, to: Date): Promise<{ start: number; end: number }[]> {
  const t = await accessToken(sessionId);
  const r = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", { method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({ timeMin: from.toISOString(), timeMax: to.toISOString(), items: [{ id: "primary" }] }) });
  const j = await r.json(); if (!r.ok) throw new Error("Google freeBusy failed");
  return (j.calendars?.primary?.busy || []).map((b: { start: string; end: string }) => ({ start: Date.parse(b.start), end: Date.parse(b.end) }));
}

export async function addEvent(sessionId: string, e: { summary: string; description: string; start: Date; end: Date; location?: string }) {
  const t = await accessToken(sessionId);
  const r = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", { method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
    body: JSON.stringify({ summary: e.summary, description: e.description, location: e.location, start: { dateTime: e.start.toISOString() }, end: { dateTime: e.end.toISOString() } }) });
  const j = await r.json(); if (!r.ok) throw new Error("Google event failed");
  return j.id as string;
}

export async function removeEvent(sessionId: string, eventId: string) {
  const t = await accessToken(sessionId);
  await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${t}` } });
}
