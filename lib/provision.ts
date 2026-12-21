import { supabase } from "@/lib/data";
import { buildPrompt, buildTools, withDefaults, type RecConfig } from "@/lib/receptionist";
import { createLlm, updateLlm, createAgent, updateAgent, buyNumber, setNumberAgent, deleteAgent, deleteLlm } from "@/lib/retell";
import { e164 } from "@/lib/receptionist";
import { sign } from "@/lib/secret";

type Row = { session_id: string; slug: string; config: RecConfig; stripe_account?: string | null; stripe_ready?: boolean | null; retell_llm_id: string | null; retell_agent_id: string | null; phone_number: string | null; google_refresh: string | null };

// Our tool URL for this shop. Calendar booking tools are on only when Google is connected and callers book times.
function bookingFor(row: Row) {
  const t = row.config?.bookingType;
  const site = process.env.SITE_URL || "https://populaceatelier.com";
  return { base: `${site}/api/tools?sid=${encodeURIComponent(row.session_id)}&sig=${sign(row.session_id)}`, calendar: !!row.google_refresh && (t === "appointments" || t === "reservations"), pay: !!(row.stripe_account && row.stripe_ready) };
}
// Some Retell accounts don't take warm-transfer options; fall back to plain transfers.
const plain = (tools: Record<string, unknown>[]) => tools.map((x) => { if (x.type !== "transfer_call") return x; const { transfer_option, ...rest } = x as Record<string, unknown>; void transfer_option; return rest; });
async function withFallback<T>(fn: (tools: Record<string, unknown>[]) => Promise<T>, tools: Record<string, unknown>[]) {
  try { return await fn(tools); } catch (e) { if (/transfer/i.test(String(e))) return fn(plain(tools)); throw e; }
}

// Creates (or updates) a shop's receptionist in Retell from its saved setup. Safe to run again.
export async function provision(sessionId: string, opts: { buyNumber: boolean }) {
  const db = supabase();
  if (!db) throw new Error("Database not connected");
  const { data: row, error } = await db.from("receptionists").select("*").eq("session_id", sessionId).maybeSingle<Row>();
  if (error || !row || !row.config) throw new Error("Receptionist setup not found (they haven't saved step 6 yet)");
  const c = withDefaults(row.config);
  const booking = bookingFor(row);
  const prompt = buildPrompt(c, booking.calendar, booking.pay);
  const tools = buildTools(c, booking);
  const site = process.env.SITE_URL || "https://populaceatelier.com";
  const webhook = process.env.RETELL_WEBHOOK_TOKEN ? `${site}/api/retell-webhook?token=${encodeURIComponent(process.env.RETELL_WEBHOOK_TOKEN)}` : undefined;
  const agentSettings = {
    agent_name: `${c.shopName} – live`.slice(0, 80),
    voice_id: c.voiceId || process.env.RETELL_DEFAULT_VOICE || "11labs-Adrian",
    max_call_duration_ms: 10 * 60 * 1000,
    end_call_after_silence_ms: 30 * 1000,
    ...(webhook ? { webhook_url: webhook } : {}),
  };

  let llmId = row.retell_llm_id, agentId = row.retell_agent_id, phone = row.phone_number;
  if (llmId) await withFallback((tl) => updateLlm(llmId!, prompt, c.greeting, tl), tools);
  else llmId = (await withFallback((tl) => createLlm(prompt, c.greeting, tl), tools)).llm_id;
  await db.from("receptionists").update({ retell_llm_id: llmId, updated_at: new Date().toISOString() }).eq("session_id", sessionId);

  if (agentId) await updateAgent(agentId, agentSettings);
  else agentId = (await createAgent({ response_engine: { type: "retell-llm", llm_id: llmId }, ...agentSettings })).agent_id;
  await db.from("receptionists").update({ retell_agent_id: agentId, updated_at: new Date().toISOString() }).eq("session_id", sessionId);

  if (!phone && opts.buyNumber) {
    const area = parseInt(c.areaCode, 10);
    phone = (await buyNumber(Number.isFinite(area) && area >= 200 && area <= 999 ? area : 0, agentId!, c.shopName.slice(0, 40))).phone_number;
    await db.from("receptionists").update({ phone_number: phone, status: "live", updated_at: new Date().toISOString() }).eq("session_id", sessionId);
  }
  return { llmId, agentId, phone };
}

// Only refreshes the prompt (used when the owner edits promos, hours or announcements).
export async function refreshPrompt(sessionId: string) {
  const db = supabase();
  if (!db) return;
  const { data: row } = await db.from("receptionists").select("*").eq("session_id", sessionId).maybeSingle<Row>();
  if (!row?.retell_llm_id || !row.config) return;
  row.config = withDefaults(row.config);
  const booking = bookingFor(row);
  await withFallback((tl) => updateLlm(row.retell_llm_id!, buildPrompt(row.config, booking.calendar, booking.pay), row.config.greeting, tl), buildTools(row.config, booking));
}

// Paused (e.g. they stopped paying): the AI stops helping, but callers are never left with dead air.
// Their number gets a tiny "connect only" agent that passes every call straight to the shop:
// front desk line, else owner's cell, else the cell they get alerts on. Returns the number used ("" = none).
export async function pauseToShop(sessionId: string) {
  const db = supabase(); if (!db) throw new Error("Database not connected");
  const { data: row } = await db.from("receptionists").select("*").eq("session_id", sessionId).maybeSingle();
  if (!row?.phone_number) return "";
  const c = withDefaults(row.config);
  const target = e164(c.deskLine) || e164(c.ownerCell) || (c.alertMethod === "text" ? e164(c.alertContact) : "");
  const shop = c.shopName || "the shop";
  const prompt = target
    ? "Your only job is to connect the caller to the shop. Right after your greeting, use transfer_to_shop. Don't answer questions or take bookings. If the transfer fails, say: \"Sorry, nobody can pick up right now. Please try again a little later.\" Then use end_call."
    : "This line isn't taking calls. After your greeting, use end_call. Don't answer questions.";
  const greeting = target ? `Thanks for calling ${shop}. One moment while I connect you.` : `Thanks for calling ${shop}. We can't take calls on this line right now. Please try again later. Goodbye.`;
  const tools: Record<string, unknown>[] = [{ type: "end_call", name: "end_call", description: "End the call." }];
  if (target) tools.push({ type: "transfer_call", name: "transfer_to_shop", description: "Connect the caller to the shop.", transfer_destination: { type: "predefined", number: target }, transfer_option: { type: "cold_transfer", show_transferee_as_caller: true } });
  let llm = row.pause_llm_id as string | null, agent = row.pause_agent_id as string | null;
  if (llm) await withFallback((tl) => updateLlm(llm!, prompt, greeting, tl), tools);
  else llm = (await withFallback((tl) => createLlm(prompt, greeting, tl), tools)).llm_id;
  const settings = { agent_name: `${shop} – paused (connect only)`.slice(0, 80), voice_id: c.voiceId || process.env.RETELL_DEFAULT_VOICE || "11labs-Adrian", max_call_duration_ms: 3 * 60 * 1000, end_call_after_silence_ms: 15 * 1000 };
  if (agent) await updateAgent(agent, settings);
  else agent = (await createAgent({ response_engine: { type: "retell-llm", llm_id: llm }, ...settings })).agent_id;
  await setNumberAgent(row.phone_number, agent);
  await db.from("receptionists").update({ pause_llm_id: llm, pause_agent_id: agent, status: "paused", updated_at: new Date().toISOString() }).eq("session_id", sessionId);
  return target;
}

// Cleans up the "connect only" agent (on resume nothing is needed; on remove/delete call this).
export async function removePauseAgent(row: { pause_agent_id?: string | null; pause_llm_id?: string | null }) {
  if (row.pause_agent_id) await deleteAgent(row.pause_agent_id).catch(() => {});
  if (row.pause_llm_id) await deleteLlm(row.pause_llm_id).catch(() => {});
}
