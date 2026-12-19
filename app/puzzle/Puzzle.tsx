"use client";
import { useState } from "react";

const RIDDLES = [
  { q: "I pick up every call, I never sleep, and I never take a lunch break. What am I?", hint: "Every shop has one at the front desk… ours is AI." },
  { q: "I'm open 24/7. I show your photos, your prices and your hours, and I never forget a single one. What am I?", hint: "You're looking at one right now." },
  { q: "Unscramble this: K · O · O · G · B · N · I", hint: "What customers do when they want a time slot." },
];

export default function Puzzle() {
  const [answers, setAnswers] = useState(["", "", ""]);
  const [step, setStep] = useState(0);
  const [code, setCode] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(false); const [copied, setCopied] = useState(false);

  async function check(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg("");
    const r = await fetch("/api/puzzle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: answers.slice(0, step + 1) }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (!r?.ok) { setMsg(j.error || "Something went wrong. Try again."); return; }
    if (j.code) { setCode(j.code); return; }
    if (j.solved > step) { setStep(j.solved); setHint(false); }
    else setMsg(["Not quite. Try again!", "Close… give it another shot.", "Nope! Think about it a little more."][Math.floor(Math.random() * 3)]);
  }

  if (code) return (
    <div className="pz-win">
      <p className="eyebrow">You solved it 🎉</p>
      <h2>Here&apos;s 10% off</h2>
      <button className="pz-code" onClick={() => { navigator.clipboard?.writeText(code).then(() => setCopied(true)).catch(() => {}); }}>{code}</button>
      <p className="small">{copied ? "Copied! " : "Tap to copy. "}Enter it in the <b>Add promotion code</b> box at checkout for 10% off your first payment.</p>
      <p><a className="btn" href="/p/sample" style={{ background: "#D4AE62", color: "#141210" }}>See a sample</a> <a className="btn ghost" href="/features">What it does</a></p>
    </div>
  );

  return (
    <form onSubmit={check} className="pz">
      <div className="pz-steps">{RIDDLES.map((_, i) => <span key={i} className={i < step ? "done" : i === step ? "on" : ""}>{i < step ? "✓" : i + 1}</span>)}</div>
      <p className="eyebrow">Riddle {step + 1} of 3</p>
      <h2 className="pz-q">{RIDDLES[step].q}</h2>
      <input value={answers[step]} onChange={(e) => { const a = [...answers]; a[step] = e.target.value; setAnswers(a); }} placeholder="Your answer" autoComplete="off" autoFocus maxLength={40} />
      <div className="ob-row">
        <button className="btn" disabled={busy || !answers[step].trim()}>{busy ? "Checking…" : "Check"}</button>
        <button type="button" className="btn ghost" onClick={() => setHint(true)}>Hint</button>
      </div>
      {hint && <p className="small">💡 {RIDDLES[step].hint}</p>}
      {msg && <p className="note">{msg}</p>}
    </form>
  );
}
