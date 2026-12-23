import { createHash } from "crypto";
import nodemailer from "nodemailer";
import { supabase } from "@/lib/data";
import { sign, verify } from "@/lib/secret";
import { siteUrl } from "@/lib/email";
import { localParts } from "@/lib/tz";

// The email agent: sends checked outreach drafts by itself, a few at a time, from separate inboxes.
// It never uses the site's own email service (that one sends receipts and sign-in codes).
//
// Safety rules:
//  - Off until you switch it on in Admin → Prospects.
//  - The first 50 emails only go out after you press Approve on each one. After that, drafts that pass every check send by themselves.
//  - Weekdays 9 AM to 5 PM Central, up to your daily limit per inbox (never over 50).
//  - One first email per address, ever. Never to anyone who unsubscribed or said no.
//  - Three failed sends in a row switch it off and alert you.
export const REVIEW_FIRST = 50, MAX_PER_INBOX = 50, PER_TICK = 2;
const TZ = "America/Chicago";

type Inbox = { user: string; pass: string; host: string; port: number; secure: boolean; from: string };
// OUTREACH_INBOXES in Vercel: [{"user":"hello@yourotherdomain.com","pass":"app password","host":"smtp.gmail.com"}]
export function inboxes(): Inbox[] {
  try {
    const v = JSON.parse(process.env.OUTREACH_INBOXES || "[]");
    if (!Array.isArray(v)) return [];
    return v.filter((x) => typeof x?.user === "string" && x.user.includes("@") && typeof x?.pass === "string" && x.pass)
      .map((x) => ({ user: x.user.toLowerCase(), pass: x.pass, host: x.host || "smtp.gmail.com", port: Number(x.port) || 465, secure: typeof x.secure === "boolean" ? x.secure : (Number(x.port) || 465) === 465, from: x.from || `Populace Atelier <${x.user}>` }));
  } catch { console.error("OUTREACH_INBOXES isn't valid JSON"); return []; }
}

export const cleanEmail = (e: unknown) => { const v = String(e || "").trim().toLowerCase(); return /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/.test(v) && v.length <= 200 ? v : ""; };
// Approval is tied to the exact recipient and wording: any later change needs a new approval.
export const draftHash = (d: { to_email: string | null; subject: string; body: string }) => createHash("sha256").update([cleanEmail(d.to_email), d.subject, d.body].join("\u0000")).digest("hex");
export const unsubUrl = (email: string) => `${siteUrl()}/api/unsubscribe?e=${encodeURIComponent(email)}&t=${sign("unsub:" + email)}`;
export const unsubOk = (email: string, t: string) => !!email && verify("unsub:" + email, t);

export async function unsubscribe(email: string) {
  const db = supabase(); if (!db || !email) return false;
  const { error } = await db.from("unsubscribes").upsert({ email }, { onConflict: "email", ignoreDuplicates: true });
  if (error) { console.error("unsubscribe", error); return false; }
  await db.from("email_drafts").update({ status: "skipped" }).ilike("to_email", email.replace(/[%_\\]/g, "\\$&")).eq("status", "draft");
  return true;
}

// Can this draft go out? Returns the reason it can't, or "".
export function blocked(d: { channel: string; to_email: string | null; subject: string; body: string; qa: string | null; approved_hash: string | null }, sentSoFar: number): string {
  const approved = !!d.approved_hash && d.approved_hash === draftHash(d);
  if (d.channel !== "email") return "It's a call script.";
  if (!cleanEmail(d.to_email)) return "No valid email address.";
  if (!d.subject?.trim() || !d.body?.trim()) return "Empty subject or email.";
  if (/\[add your mailing address/i.test(d.body)) return "Mailing address missing.";
  if (/\/start\?plan=receptionist|no setup fee/i.test(d.body)) return "Old wording.";
  if (d.qa !== "ok" && d.qa !== "warn") return "Hasn't passed its checks.";
  if (d.qa === "warn" && !approved) return "The checker left a note, so it needs your approval.";
  if (sentSoFar < REVIEW_FIRST && !approved) return "Needs your approval (the first 50 do).";
  return "";
}

export function sendingHours(now = new Date()) {
  const p = localParts(now, TZ), h = parseInt(p.time.slice(0, 2), 10);
  return p.weekday >= 1 && p.weekday <= 5 && h >= 9 && h < 17;
}

export type OutreachStatus = { ready: boolean; on: boolean; perInbox: number; inboxes: string[]; sentToday: number; sentTotal: number; missing: string[] };
export async function outreachStatus(): Promise<OutreachStatus> {
  const db = supabase(); const boxes = inboxes(); const missing: string[] = [];
  const base = { ready: false, on: false, perInbox: 20, inboxes: boxes.map((b) => b.user), sentToday: 0, sentTotal: 0, missing };
  if (!db) { missing.push("Database not connected."); return base; }
  const { data: s, error } = await db.from("prospect_settings").select("auto_send,send_per_inbox").eq("id", 1).maybeSingle();
  if (error) missing.push("Run supabase/migration-2026-12-23.sql in Supabase → SQL Editor.");
  if (!boxes.length) missing.push("Add OUTREACH_INBOXES in Vercel (separate inboxes, not success@).");
  if (!process.env.BUSINESS_ADDRESS) missing.push("Add BUSINESS_ADDRESS in Vercel (the law requires a mailing address).");
  if (!process.env.TOKEN_KEY && !process.env.RETELL_WEBHOOK_TOKEN) missing.push("Add TOKEN_KEY in Vercel (unsubscribe links need it).");
  if (error) return base;
  const day = localParts(new Date(), TZ).date;
  const { count: total } = await db.from("email_drafts").select("id", { count: "exact", head: true }).not("sent_from", "is", null);
  const { data: recent } = await db.from("email_drafts").select("sent_at").not("sent_from", "is", null).gte("sent_at", new Date(Date.now() - 86400_000).toISOString()).limit(2000);
  return { ...base, ready: !missing.length, on: !!s?.auto_send, perInbox: Math.min(MAX_PER_INBOX, s?.send_per_inbox || 20), sentTotal: total || 0,
    sentToday: (recent || []).filter((r) => r.sent_at && localParts(new Date(r.sent_at), TZ).date === day).length };
}

const transport = (b: Inbox) => nodemailer.createTransport({ host: b.host, port: b.port, secure: b.secure, requireTLS: !b.secure, auth: { user: b.user, pass: b.pass }, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000 });
export async function deliver(b: Inbox, to: string, subject: string, body: string) {
  const url = unsubUrl(to);
  await transport(b).sendMail({ from: b.from, replyTo: b.user, to, subject, text: `${body}\nOr unsubscribe here: ${url}`,
    headers: { "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } });
}

export type SendReport = { sent: number; failed: number; note?: string };
// One round, run by the 15-minute manager ping: at most 2 emails per inbox.
export async function runOutreach(limitMs = 20_000): Promise<SendReport> {
  const out: SendReport = { sent: 0, failed: 0 };
  const db = supabase(); if (!db) return { ...out, note: "Database not connected." };
  const st = await outreachStatus();
  if (!st.on) return { ...out, note: "Sending is switched off." };
  if (!st.ready) return { ...out, note: st.missing[0] };
  if (!sendingHours()) return { ...out, note: "Outside sending hours (weekdays 9 to 5 Central)." };
  const start = Date.now(), day = localParts(new Date(), TZ).date;
  const { data: recent, error: recentErr } = await db.from("email_drafts").select("sent_from,sent_at").not("sent_from", "is", null).gte("sent_at", new Date(Date.now() - 86400_000).toISOString()).limit(2000);
  if (recentErr) return { ...out, note: "Couldn't read today's count, so nothing was sent." };
  const usedToday = new Map<string, number>();
  for (const r of recent || []) if (r.sent_at && localParts(new Date(r.sent_at), TZ).date === day) usedToday.set(r.sent_from, (usedToday.get(r.sent_from) || 0) + 1);
  const queue = inboxes().flatMap((b) => Array(Math.max(0, Math.min(PER_TICK, st.perInbox - (usedToday.get(b.user) || 0)))).fill(b) as Inbox[]);
  if (!queue.length) return { ...out, note: "Today's limit is reached." };
  const { data: drafts } = await db.from("email_drafts").select("id,prospect_id,channel,to_email,subject,body,qa,approved_hash").eq("status", "draft").eq("channel", "email").in("qa", ["ok", "warn"]).is("send_error", null).order("created_at", { ascending: true }).limit(400);
  let total = st.sentTotal;
  for (const d of drafts || []) {
    if (!queue.length || Date.now() - start > limitMs) break;
    if (blocked(d, total)) continue;
    const to = cleanEmail(d.to_email);
    // Never twice to the same address, never to someone who opted out or was set aside. If a lookup fails, skip it.
    const like = to.replace(/[%_\\]/g, "\\$&");
    const [gone, before, biz] = await Promise.all([
      db.from("unsubscribes").select("email").eq("email", to).limit(1),
      db.from("email_drafts").select("id").ilike("to_email", like).in("status", ["sent", "sending"]).limit(1),
      db.from("prospects").select("status").eq("id", d.prospect_id).maybeSingle(),
    ]);
    if (gone.error || before.error || biz.error) continue;
    if (gone.data?.length || before.data?.length || !biz.data || ["set_aside", "skipped", "sent"].includes(biz.data.status)) { await db.from("email_drafts").update({ status: "skipped" }).eq("id", d.id).eq("status", "draft"); continue; }
    // Claim it first, only if the text is still what we checked, so it can't go out twice.
    const box = queue.shift()!;
    const { data: mine } = await db.from("email_drafts").update({ status: "sending", sent_from: box.user, sent_at: new Date().toISOString() }).eq("id", d.id).eq("status", "draft").eq("subject", d.subject).eq("body", d.body).eq("to_email", d.to_email).select("id");
    if (!mine?.length) continue;
    try {
      await deliver(box, to, d.subject, d.body);
      await db.from("email_drafts").update({ status: "sent" }).eq("id", d.id);
      await db.from("prospects").update({ status: "sent" }).eq("id", d.prospect_id);
      out.sent++; total++;
    } catch (e) {
      out.failed++;
      await db.from("email_drafts").update({ status: "draft", sent_from: null, sent_at: null, send_error: (e instanceof Error ? e.message : String(e)).slice(0, 300) }).eq("id", d.id);
      if (out.failed >= 3) break;
    }
  }
  if (out.failed && !out.sent) {
    // Failures add up across rounds: three with nothing delivered in between switches sending off.
    const { data: job } = await db.from("job_runs").select("detail").eq("job", "outreach_fails").maybeSingle();
    const n = (parseInt(job?.detail || "0", 10) || 0) + out.failed;
    await db.from("job_runs").upsert({ job: "outreach_fails", ran_at: new Date().toISOString(), ok: false, detail: String(n) });
    if (n >= 3) { await db.from("prospect_settings").update({ auto_send: false }).eq("id", 1); out.note = "Three sends failed, so sending was switched off. Check your inbox passwords."; }
  } else if (out.sent) await db.from("job_runs").upsert({ job: "outreach_fails", ran_at: new Date().toISOString(), ok: true, detail: "0" });
  return out;
}
