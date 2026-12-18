import { supabase } from "@/lib/data";
import { buildPrompt, buildTools, type RecConfig } from "@/lib/receptionist";
import { createLlm, updateLlm, createAgent, updateAgent, buyNumber } from "@/lib/retell";

type Row = { session_id: string; slug: string; config: RecConfig; retell_llm_id: string | null; retell_agent_id: string | null; phone_number: string | null; cal_api_key: string | null; cal_event_type_id: number | null };

// Creates (or updates) a shop's receptionist in Retell from its saved setup. Safe to run again.
export async function provision(sessionId: string, opts: { buyNumber: boolean }) {
  const db = supabase();
  if (!db) throw new Error("Database not connected");
  const { data: row, error } = await db.from("receptionists").select("*").eq("session_id", sessionId).maybeSingle<Row>();
  if (error || !row) throw new Error("Receptionist setup not found");
  const c = row.config;
  const cal = row.cal_api_key && row.cal_event_type_id ? { apiKey: row.cal_api_key, eventTypeId: row.cal_event_type_id } : null;
  const prompt = buildPrompt(c, !!cal);
  const tools = buildTools(c, cal);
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
  if (llmId) await updateLlm(llmId, prompt, c.greeting, tools);
  else llmId = (await createLlm(prompt, c.greeting, tools)).llm_id;
  await db.from("receptionists").update({ retell_llm_id: llmId, updated_at: new Date().toISOString() }).eq("session_id", sessionId);

  if (agentId) await updateAgent(agentId, agentSettings);
  else agentId = (await createAgent({ response_engine: { type: "retell-llm", llm_id: llmId }, ...agentSettings })).agent_id;
  await db.from("receptionists").update({ retell_agent_id: agentId, updated_at: new Date().toISOString() }).eq("session_id", sessionId);

  if (!phone && opts.buyNumber) {
    const area = parseInt(c.areaCode, 10);
    phone = (await buyNumber(Number.isFinite(area) && area >= 200 && area <= 999 ? area : 0, agentId, c.shopName.slice(0, 40))).phone_number;
    await db.from("receptionists").update({ phone_number: phone, status: "live", updated_at: new Date().toISOString() }).eq("session_id", sessionId);
  }
  return { llmId, agentId, phone };
}

// Only refreshes the prompt (used when the owner edits promos, hours or announcements).
export async function refreshPrompt(sessionId: string) {
  const db = supabase();
  if (!db) return;
  const { data: row } = await db.from("receptionists").select("*").eq("session_id", sessionId).maybeSingle<Row>();
  if (!row?.retell_llm_id) return;
  const cal = row.cal_api_key && row.cal_event_type_id ? { apiKey: row.cal_api_key, eventTypeId: row.cal_event_type_id } : null;
  await updateLlm(row.retell_llm_id, buildPrompt(row.config, !!cal), row.config.greeting, buildTools(row.config, cal));
}
