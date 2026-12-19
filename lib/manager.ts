import { supabase } from "./data";
import { getSettings } from "./prospect";
import { placesReady } from "./places";

// The "manager": checks every automatic job is running and its work looks right.
// Runs after each daily prospecting run (and live when you open Admin → Prospects).
export type Check = { name: string; level: "ok" | "warn" | "bad"; detail: string };
const HOUR = 3600_000;

export async function beat(job: string, ok: boolean, detail: string) {
  const db = supabase(); if (!db) return;
  await db.from("job_runs").upsert({ job, ran_at: new Date().toISOString(), ok, detail: detail.slice(0, 500) }).then(() => {}, () => {});
}

export async function managerCheck(): Promise<Check[]> {
  const db = supabase();
  if (!db) return [{ name: "Database", level: "bad", detail: "Not connected." }];
  const out: Check[] = [];
  const ago = (iso?: string | null) => (iso ? (Date.now() - Date.parse(iso)) / HOUR : Infinity);
  const { data: runs } = await db.from("job_runs").select("*");
  const run = (j: string) => (runs || []).find((r) => r.job === j);

  // 1) Daily checks job (calendars, clashes, billing).
  const daily = run("daily");
  out.push(!daily ? { name: "Daily checks", level: "warn", detail: "No run recorded yet. It runs every day at 6 AM Eastern." }
    : ago(daily.ran_at) > 26 ? { name: "Daily checks", level: "bad", detail: `Last ran ${Math.round(ago(daily.ran_at))} hours ago. Check Vercel → Cron Jobs.` }
    : { name: "Daily checks", level: daily.ok ? "ok" : "warn", detail: daily.detail || "Ran today." });

  // 1b) The manager itself (pinged every 15 minutes).
  const mgr = run("manager");
  out.push(!mgr ? { name: "Manager", level: "warn", detail: "Not on a 15-minute schedule yet. See the setup step on this page." }
    : ago(mgr.ran_at) > 1 ? { name: "Manager", level: "bad", detail: `Last check ${Math.round(ago(mgr.ran_at) * 60)} minutes ago. Is the 15-minute ping still on?` }
    : { name: "Manager", level: "ok", detail: `Checked ${Math.max(1, Math.round(ago(mgr.ran_at) * 60))} min ago. ${mgr.detail || ""}`.trim() });

  // 2) Prospecting job.
  const s = await getSettings();
  if (!placesReady()) out.push({ name: "Business finder", level: "bad", detail: "GOOGLE_PLACES_API_KEY is missing in Vercel." });
  else if (!s.enabled) out.push({ name: "Business finder", level: "warn", detail: "Switched off. Turn it on to run every day." });
  else if (!s.city) out.push({ name: "Business finder", level: "bad", detail: "No city set." });
  else if (ago(s.last_run) > 26) out.push({ name: "Business finder", level: "bad", detail: s.last_run ? `Last ran ${Math.round(ago(s.last_run))} hours ago.` : "Hasn't run yet. Press Run now." });
  else if (s.last_report?.note) out.push({ name: "Business finder", level: /Daily limit/.test(s.last_report.note) ? "ok" : "bad", detail: s.last_report.note });
  else if ((s.last_report?.found || 0) === 0) out.push({ name: "Business finder", level: "warn", detail: "Last run found nothing new. Add nearby cities or more business types." });
  else out.push({ name: "Business finder", level: "ok", detail: `Last run found ${s.last_report!.found}: ${s.last_report!.built} designs built, ${s.last_report!.emails} emails.` });

  // 3) Website builds actually worked.
  const weekAgo = new Date(Date.now() - 7 * 24 * HOUR).toISOString();
  const { data: web } = await db.from("prospects").select("slug").eq("kind", "website").gte("created_at", weekAgo);
  const noSlug = (web || []).filter((p) => !p.slug).length;
  out.push(noSlug && noSlug >= Math.max(2, (web || []).length / 3)
    ? { name: "Design builder", level: "bad", detail: `${noSlug} of ${(web || []).length} businesses this week didn't get their designs. Check the Google key and the database.` }
    : { name: "Design builder", level: "ok", detail: `${(web || []).length - noSlug} sets of designs built this week.` });

  // 4) Drafts: quality and backlog.
  const { data: drafts } = await db.from("email_drafts").select("id,channel,subject,body,to_email,created_at").eq("status", "draft").limit(500);
  const bad = (drafts || []).filter((d) => d.channel === "email" && (!d.to_email || !/https?:\/\//.test(d.body) || /\[add your mailing address/.test(d.body) || d.body.length > 2000 || !d.subject));
  out.push(bad.length ? { name: "Email drafts", level: "warn", detail: `${bad.length} draft${bad.length > 1 ? "s need" : " needs"} a fix (missing link, address or recipient). ${/\[add your mailing address/.test(bad[0].body) ? "Add BUSINESS_ADDRESS in Vercel, then press Draft again." : ""}`.trim() }
    : { name: "Email drafts", level: "ok", detail: `${(drafts || []).length} ready to send, all look right.` });
  const old = (drafts || []).filter((d) => ago(d.created_at) > 72).length;
  if (old) out.push({ name: "Follow-through", level: "warn", detail: `${old} draft${old > 1 ? "s have" : " has"} waited more than 3 days. Send or skip them while the designs are fresh.` });

  // 5) Receptionists and open alerts.
  const { data: broken } = await db.from("receptionists").select("session_id").not("google_broken_at", "is", null);
  if (broken?.length) out.push({ name: "Receptionists", level: "bad", detail: `${broken.length} shop${broken.length > 1 ? "s have" : " has"} a disconnected Google Calendar.` });
  else out.push({ name: "Receptionists", level: "ok", detail: "All calendars connected." });
  const { count } = await db.from("alerts").select("id", { count: "exact", head: true }).is("resolved_at", null);
  if (count) out.push({ name: "Open alerts", level: count > 5 ? "warn" : "ok", detail: `${count} unresolved on the admin page.` });
  return out;
}
