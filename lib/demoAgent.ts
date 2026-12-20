import { supabase } from "./data";
import { createLlm, updateLlm, createAgent, updateAgent } from "./retell";
import type { Business } from "./types";

// One shared "demo receptionist" in Retell. Each browser demo fills in the business's own details
// (name, services, prices, hours) as variables, so the owner hears THEIR receptionist.
// Nothing is booked in a demo. Its id is kept in job_runs (job = "retell_demo_agent").
const VERSION = "v1";
const PROMPT = `This is a live DEMO for the owner of {{business_name}}. They are pretending to be a customer calling their own business, to hear how their AI receptionist would sound.

You are the receptionist for {{business_name}}, a {{trade}} at {{address}}. Answer like their best front desk person.
Business facts:
- Hours: {{hours}}
- Services and prices: {{services}}
- Phone: {{phone}}

How to talk:
- Warm, relaxed, quick. Short sentences. Sound like a friendly person, not a script.
- Answer questions about services, prices and hours using only the facts above. If something isn't listed, say you'll have the team confirm.
- If they want to book, offer two realistic times tomorrow (like 2:30 or 4:00), ask for their name, then confirm the booking out loud with the service, day and time, and say they'll get a text confirmation.
- If they ask for a person or sound upset, say you'd transfer them to the front desk right away (in this demo, just say that's what would happen).
- Never make up facts. Never take card numbers.
- Keep the whole demo under 3 minutes. If asked, say: this is a demo from Populace Atelier; nothing was actually booked.`;
const GREETING = `Hi! Quick note: this is a demo from Populace Atelier. Pretend you're a customer calling {{business_name}}. ... Thanks for calling {{business_name}}! How can I help you today?`;

export async function demoAgentId(): Promise<string> {
  const db = supabase(); if (!db) throw new Error("Database not connected");
  const { data } = await db.from("job_runs").select("detail").eq("job", "retell_demo_agent").maybeSingle();
  const [ver, llmId, agentId] = String(data?.detail || "").split("|");
  const settings = { agent_name: "Populace demo receptionist", voice_id: process.env.RETELL_DEFAULT_VOICE || "11labs-Adrian", max_call_duration_ms: 3 * 60 * 1000, end_call_after_silence_ms: 20 * 1000 };
  if (agentId && ver === VERSION) return agentId;
  if (llmId && agentId) { await updateLlm(llmId, PROMPT, GREETING, []); await updateAgent(agentId, settings); }
  const llm = llmId || (await createLlm(PROMPT, GREETING, [])).llm_id;
  const agent = agentId || (await createAgent({ response_engine: { type: "retell-llm", llm_id: llm }, ...settings })).agent_id;
  await db.from("job_runs").upsert({ job: "retell_demo_agent", detail: `${VERSION}|${llm}|${agent}`, ok: true, ran_at: new Date().toISOString() });
  return agent;
}

export function demoVars(b: Business): Record<string, string> {
  return {
    business_name: b.name, trade: b.trade || "local business", address: b.address || b.city, hours: b.hours || "not listed", phone: b.phone || "",
    services: b.services.map((s) => `${s.name}${s.price ? ` ${s.price}` : ""}`).join("; ") || "not listed",
  };
}
