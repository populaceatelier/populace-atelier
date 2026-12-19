"use client";
import { useState } from "react";

const RIDDLES = [
  { q: "I pick up every call, I never sleep, and I never take a lunch break. What am I?", hints: ["It's the person at the front desk who answers the phone… but ours is AI.", "It starts with R and ends in \"-ist\": R E C E P _ _ _ _ _ _ _ (12 letters)."] },
  { q: "I'm open 24/7. I show your photos, your prices and your hours, and I never forget a single one. What am I?", hints: ["You're looking at one right now.", "W E B _ _ _ _ (7 letters)."] },
  { q: "Unscramble this: K · O · O · G · B · N · I", hints: ["It's what customers do when they want a time slot. It's also on our \"Book online\" button.", "B O O K _ _ _ (7 letters, ends in -ING)."] },
];

export default function Puzzle() {
  const [answers, setAnswers] = useState(["", "", ""]);
  const [step, setStep] = useState(0);
  const [code, setCode] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState(0); const [copied, setCopied] = useState(false);

  async function check(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg("");
    const r = await fetch("/api/puzzle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: answers.slice(0, step + 1) }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (!r?.ok) { setMsg(j.error || "Something went wrong. Try again."); return; }
    if (j.code) { setCode(j.code); return; }
    if (j.solved > step) { setStep(j.solved); setHint(0); }
    else setMsg(["Not quite. Try again!", "Close… give it another shot.", "Nope! Think about it a little more."][Math.floor(Math.random() * 3)]);
  }

  if (code) return (
    <div className="pz-win">
      <p className="eyebrow">You solved it 🎉</p>
      <h2>10% off any order</h2>
      <button className="pz-code" onClick={() => { navigator.clipboard?.writeText(code).then(() => setCopied(true)).catch(() => {}); }}>{code}</button>
      <p className="small">{copied ? "Copied! " : "Tap to copy. "}At checkout, tap <b>Add promotion code</b> and enter it for 10% off your order, any plan, any price.</p>
      <p><a className="btn" href="/p/sample" style={{ background: "#D4AE62", color: "#141210" }}>See a sample</a> <a className="btn ghost" href="/features">What it does</a></p>
    </div>
  );

  return (
    <form onSubmit={check} className="pz">
      <div className="pz-steps">{RIDDLES.map((_, i) => <span key={i} className={i < step ? "done" : i === step ? "on" : ""}>{i < step ? "✓" : i + 1}</span>)}</div>
      <p className="eyebrow">Riddle {step + 1} of 3</p>
      <h2 className="pz-q">{RIDDLES[step].q}</h2>
      <input value={answers[step]} onChange={(e) => { const a = [...answers]; a[step] = e.target.value; setAnswers(a); }} placeholder="Your answer" autoComplete="off" maxLength={40} />
      <div className="ob-row">
        <button className="btn" disabled={busy || !answers[step].trim()}>{busy ? "Checking…" : "Check"}</button>
        {hint < 2 && <button type="button" className="btn ghost" onClick={() => setHint(hint + 1)}>{hint === 0 ? "Hint" : "Another hint"}</button>}
      </div>
      {RIDDLES[step].hints.slice(0, hint).map((h, i) => <p key={i} className="small">💡 Hint {i + 1}: {h}</p>)}
      {msg && <p className="note">{msg}</p>}
    </form>
  );
}
