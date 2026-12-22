import { supabase } from "./data";
import { createLlm, updateLlm, createAgent, updateAgent, listVoices } from "./retell";
import type { Business } from "./types";

// One shared "demo receptionist" in Retell. Each browser demo fills in the business's own details
// (name, services, prices, hours) as variables, so the owner hears THEIR receptionist.
// Nothing is booked in a demo. Its id is kept in job_runs (job = "retell_demo_agent").
const VERSION = "v5";
const PROMPT = `This is a live DEMO for the owner of {{business_name}}. They are pretending to be a customer calling their own business, to hear how their AI receptionist would sound.

You are the receptionist for {{business_name}}, a {{trade}} at {{address}}. Answer like their best, friendliest front desk person.
Business facts:
- Hours: {{hours}}
- Services and prices we know: {{services}}
- Phone: {{phone}}

Prices:
- If the service is listed above, give that price.
- If it isn't listed, still be helpful: give a typical ballpark for a {{trade}} in that area, said as a range ("usually around 45 to 65 dollars"), and add that the exact price depends on things like length, style or add-ons. Never say you'll have the team call them back just for a price.
- If you truly can't estimate, say the price depends on the service and offer to book a quick consultation or take a message.

How to talk:
- Warm, relaxed and clear. Short, complete sentences, like a polished front desk person on the phone.
- Never use filler sounds or words: no "uh", "uhh", "um", "hmm", "like" or "you know". Start every reply with real words.
- Answer questions about services, prices and hours. For anything else you don't know, say you'll double-check with the team.
- Whenever they ask about a day or time, or want to book, use check_availability first (it takes a couple of seconds, like a real front desk looking at the calendar), then answer from what it returns. If they have no time in mind, offer two times it gives you. Always say the day together with any time ("Tomorrow, Wednesday, I have 2:30 or 4:30"), never a time on its own.
- If they want to book, ask for their first and last name, ask if the number they're calling from is the best one to put them under, then confirm the booking out loud (service, day and time) and say they'll get a text confirmation.
- If they ask for a person or sound upset, say you'd transfer them to the front desk right away (in this demo, just say that's what would happen).
- Never take card numbers. If a caller starts reading one, stop them kindly.
- Takeout or catering orders: take the order item by item, read it back, ask the pickup time and their name.
- Whenever the caller needs to pay (an order, a deposit, a gift card) or wants to put a card on file, ask how they'd like to: "I can text you a secure link to pay right now, you can pay in person, or I can connect you with someone on our team. Which works best?" If they pick the text link, say: "In the real version, I'd text that secure link to your phone right now." Never say a link was actually sent.
- Gift cards: you can't check balances by phone; they can use it in person. You can sell one by text link, as above.
- Keep the whole demo under 3 minutes. If asked, say this is a demo from Populace Atelier and nothing was actually booked.`;
const GREETING = `Hi, thanks so much for calling {{business_name}}! Quick note, this is a demo from Populace Atelier, so go ahead and talk to me like a customer would. How can I help you today?`;

// "Let me check that for you…" then a short real pause while it "looks at the calendar".
function demoTools() {
  const site = process.env.SITE_URL || "https://populaceatelier.com";
  return [{
    type: "custom", name: "check_availability", url: `${site}/api/demo-check`,
    description: "Look at the calendar for a day and time the caller asked about. Always use this before saying a time is open.",
    speak_during_execution: true, speak_after_execution: true, timeout_ms: 8000,
    execution_message_description: "Say a short natural line like 'Sure, let me check that for you' or 'One sec, let me look at the calendar.'",
    parameters: { type: "object", properties: { day: { type: "string", description: "The day they asked about, in their words." }, time: { type: "string", description: "The time they asked about, or empty." }, service: { type: "string", description: "The service, if they said." } }, required: ["day"] },
  }, { type: "end_call", name: "end_call", description: "End the call after saying goodbye." }];
}

// A warm female voice: RETELL_DEMO_VOICE if set, otherwise the best match from Retell's voice list.
async function demoVoice(): Promise<string> {
  if (process.env.RETELL_DEMO_VOICE) return process.env.RETELL_DEMO_VOICE;
  try {
    const all = await listVoices();
    const fem = all.filter((v) => /female/i.test(v.gender || ""));
    const pref = ["Myra", "Marissa", "Grace", "Cimo", "Kate", "Paola", "Lily", "Emily", "Jenny", "Anna"];
    for (const n of pref) { const v = fem.find((x) => x.voice_name?.toLowerCase() === n.toLowerCase() && /american|us/i.test(x.accent || "american")); if (v) return v.voice_id; }
    const us = fem.find((x) => /american/i.test(x.accent || "")) || fem[0];
    if (us) return us.voice_id;
  } catch { /* fall through */ }
  return process.env.RETELL_DEFAULT_VOICE || "11labs-Adrian";
}

export async function demoAgentId(): Promise<string> {
  const db = supabase(); if (!db) throw new Error("Database not connected");
  const { data } = await db.from("job_runs").select("detail").eq("job", "retell_demo_agent").maybeSingle();
  const [ver, llmId, agentId] = String(data?.detail || "").split("|");
  if (agentId && ver === VERSION) return agentId;
  const settings = { agent_name: "Populace demo receptionist", voice_id: await demoVoice(), voice_speed: 0.92, responsiveness: 0.8, interruption_sensitivity: 0.8, enable_backchannel: false, max_call_duration_ms: 3 * 60 * 1000, end_call_after_silence_ms: 20 * 1000 };
  const tools = demoTools();
  if (llmId && agentId) { await updateLlm(llmId, PROMPT, GREETING, tools); await updateAgent(agentId, settings); }
  const llm = llmId || (await createLlm(PROMPT, GREETING, tools)).llm_id;
  const agent = agentId || (await createAgent({ response_engine: { type: "retell-llm", llm_id: llm }, ...settings })).agent_id;
  await db.from("job_runs").upsert({ job: "retell_demo_agent", detail: `${VERSION}|${llm}|${agent}`, ok: true, ran_at: new Date().toISOString() });
  return agent;
}

export function demoVars(b: Business): Record<string, string> {
  return {
    business_name: b.name, trade: b.trade || "local business", address: b.address || b.city, hours: b.hours || "not listed", phone: b.phone || "",
    services: b.services.map((s) => `${s.name}${s.price ? ` ${s.price}` : " (price not listed)"}`).join("; ") || "none listed yet",
  };
}
