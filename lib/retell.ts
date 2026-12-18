// Small wrapper around Retell's REST API (server only).
const BASE = "https://api.retellai.com";

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const key = process.env.RETELL_API_KEY;
  if (!key) throw new Error("RETELL_API_KEY is not set");
  const r = await fetch(BASE + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`Retell ${path} ${r.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

export type Voice = { voice_id: string; voice_name: string; gender?: string; accent?: string; provider?: string; preview_audio_url?: string };
export const listVoices = () => call<Voice[]>("GET", "/list-voices");

export type Tool = Record<string, unknown>;
export const createLlm = (general_prompt: string, begin_message: string, general_tools: Tool[]) =>
  call<{ llm_id: string }>("POST", "/create-retell-llm", { general_prompt, begin_message, general_tools });
export const updateLlm = (llmId: string, general_prompt: string, begin_message: string, general_tools: Tool[]) =>
  call<{ llm_id: string }>("PATCH", `/update-retell-llm/${encodeURIComponent(llmId)}`, { general_prompt, begin_message, general_tools });
export const createAgent = (b: Record<string, unknown>) => call<{ agent_id: string }>("POST", "/create-agent", b);
export const updateAgent = (agentId: string, b: Record<string, unknown>) => call<{ agent_id: string }>("PATCH", `/update-agent/${encodeURIComponent(agentId)}`, b);
export const buyNumber = (area_code: number, inbound_agent_id: string, nickname: string) =>
  call<{ phone_number: string }>("POST", "/create-phone-number", { area_code, inbound_agent_id, nickname });
export const deleteAgent = (id: string) => call<unknown>("DELETE", `/delete-agent/${encodeURIComponent(id)}`);
export const deleteLlm = (id: string) => call<unknown>("DELETE", `/delete-retell-llm/${encodeURIComponent(id)}`);
export const deleteNumber = (n: string) => call<unknown>("DELETE", `/delete-phone-number/${encodeURIComponent(n)}`);
export const setNumberAgent = (n: string, agentId: string | null) => call<unknown>("PATCH", `/update-phone-number/${encodeURIComponent(n)}`, { inbound_agent_id: agentId });
