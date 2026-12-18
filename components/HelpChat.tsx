"use client";
import { useEffect, useRef, useState } from "react";

type Msg = { role: "user" | "assistant"; content: string };
const HELLO: Msg = { role: "assistant", content: "Hi! I can help with your setup, prices, changes, domains or billing. What do you need?" };
const QUICK = ["How do I see my site on my phone?", "How much are changes?", "How do I cancel?", "Connect my own domain"];

export default function HelpChat() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([HELLO]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState(false);
  const [contact, setContact] = useState("");
  const [sent, setSent] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, ticket, open]);

  async function ask(q: string) {
    if (!q.trim() || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: q.trim() }];
    setMsgs(next); setText(""); setBusy(true);
    const r = await fetch("/api/help", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.filter((m) => m !== HELLO) }) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) : null;
    setMsgs([...next, { role: "assistant", content: j?.reply || "Sorry, I couldn't connect. Tap 'Talk to a person'." }]);
    setBusy(false);
  }

  async function sendTicket() {
    const r = await fetch("/api/help", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket: true, contact, message: text, page: location.pathname, messages: msgs }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (r?.ok) { setSent(true); setTicket(false); setText(""); setMsgs((m) => [...m, { role: "assistant", content: "Sent! A person will reply within 1 business day. You can keep asking me questions here." }]); }
    else setMsgs((m) => [...m, { role: "assistant", content: (j.error || "That didn't send.") + " You can also email success@populaceatelier.com." }]);
  }

  return (
    <>
      <button className="hc-fab" onClick={() => setOpen(!open)} aria-label="Help">{open ? "✕" : "Help"}</button>
      {open && (
        <div className="hc" role="dialog" aria-label="Help chat">
          <div className="hc-top"><b>Populace Atelier help</b><span className="small">Usually answers right away</span></div>
          <div className="hc-msgs">
            {msgs.map((m, i) => <div key={i} className={`hc-m ${m.role}`}>{m.content}</div>)}
            {msgs.length === 1 && <div className="hc-quick">{QUICK.map((q) => <button key={q} onClick={() => ask(q)}>{q}</button>)}</div>}
            {busy && <div className="hc-m assistant hc-typing">…</div>}
            {ticket && (
              <div className="hc-ticket">
                <p className="small">A person will reply within 1 business day.</p>
                <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Your email or phone" />
                <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you need help with?" rows={3} />
                <button className="btn" disabled={contact.trim().length < 5 || text.trim().length < 3} onClick={sendTicket}>Send to a person</button>
                <button className="hc-back" onClick={() => setTicket(false)}>← Back to chat</button>
              </div>
            )}
            <div ref={end} />
          </div>
          {!ticket && (
            <form className="hc-in" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a question…" />
              <button className="btn" disabled={busy}>Send</button>
            </form>
          )}
          {!ticket && !sent && <button className="hc-human" onClick={() => { setTicket(true); setText([...msgs].reverse().find((m) => m.role === "user")?.content || ""); }}>Talk to a person</button>}
        </div>
      )}
    </>
  );
}
