"use client";
import { useEffect, useRef, useState } from "react";

// "Talk to your receptionist" button: a real voice call in the browser with the business's own receptionist.
type Client = { startCall: (o: { accessToken: string; transport?: string; callId?: string; iceServers?: unknown[] }) => Promise<void>; stopCall: () => void; on: (e: string, cb: (...a: unknown[]) => void) => void };
export default function LiveDemo({ slug, name }: { slug: string; name: string }) {
  const [why, setWhy] = useState("");
  const [state, setState] = useState<"idle" | "starting" | "live" | "ended" | "error">("idle");
  const [msg, setMsg] = useState(""); const [secs, setSecs] = useState(0); const [talking, setTalking] = useState(false);
  const client = useRef<Client | null>(null);
  useEffect(() => { if (state !== "live") return; const t = setInterval(() => setSecs((s) => s + 1), 1000); return () => clearInterval(t); }, [state]);
  useEffect(() => () => client.current?.stopCall(), []);
  const start = async () => {
    setState("starting"); setMsg(""); setWhy(""); setSecs(0);
    // Ask for the microphone first, so every browser (Chrome, Safari, Edge, Firefox) shows its "Allow microphone" prompt.
    if (!navigator.mediaDevices?.getUserMedia) { setState("error"); setMsg("This browser can't use a microphone here. Try Chrome or Safari, or call the demo line."); return; }
    try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); st.getTracks().forEach((x) => x.stop()); }
    catch (e) {
      const n = (e as DOMException)?.name || "";
      setState("error");
      setMsg(n === "NotAllowedError" || n === "SecurityError"
        ? "Your browser blocked the microphone. Click the 🔒 or 🎤 icon next to the web address, set Microphone to Allow, then try again."
        : n === "NotFoundError" ? "We couldn't find a microphone. Plug one in or try on your phone." : "We couldn't turn on your microphone. Try again, or call the demo line.");
      setWhy(n); return;
    }
    const r = await fetch("/api/demo-call", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok || !j.accessToken) { setState("error"); setMsg(j.error || "Couldn't start the demo."); setWhy(j.why || ""); return; }
    try {
      const { RetellWebClient } = await import("retell-client-js-sdk");
      const c = new RetellWebClient() as unknown as Client; client.current = c;
      c.on("call_started", () => setState("live"));
      c.on("call_ended", () => setState("ended"));
      c.on("agent_start_talking", () => setTalking(true)); c.on("agent_stop_talking", () => setTalking(false));
      c.on("error", (e: unknown) => { setState("error"); setMsg("The call couldn't connect or dropped. Please try again."); setWhy(String((e as { message?: string })?.message || e || "").slice(0, 200)); try { c.stopCall(); } catch { /* already closed */ } });
      await c.startCall({ accessToken: j.accessToken, transport: j.transport, callId: j.callId, iceServers: j.iceServers });
    } catch (e) { setState("error"); setMsg("Couldn't connect the call. Please try again."); setWhy(String((e as Error)?.message || e).slice(0, 200)); }
  };
  const pos = /s$/i.test(name.trim()) ? `${name}'` : `${name}'s`;
  const mm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <div className={`ld ${state}`}>
      {state === "live" ? (
        <div className="ld-live"><span className={`ld-orb ${talking ? "talk" : ""}`} /><div><b>On a call with {pos} receptionist</b><br /><span>{mm} · speak normally, like a customer</span></div>
          <button className="hm-btn line" onClick={() => client.current?.stopCall()}>End call</button></div>
      ) : (
        <button className="hm-btn grad glow" onClick={start} disabled={state === "starting"}>{state === "starting" ? "Connecting…" : state === "ended" ? "🎙 Talk to it again" : `🎙 Talk to ${pos} receptionist now`}</button>
      )}
      {why && <p className="ld-why">Details: {why}</p>}
      <p className="ld-note">{msg || "Uses your microphone. Pretend you're a customer calling. Demo, nothing gets booked. Up to 3 minutes."}</p>
    </div>
  );
}
