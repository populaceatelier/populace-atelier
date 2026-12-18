"use client";
import { useState } from "react";

type Svc = { name: string; price: string; minutes: string };

// Shrinks a phone photo so it uploads fast (max 1600px, JPEG).
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const cv = document.createElement("canvas"); cv.width = Math.round(img.width * scale); cv.height = Math.round(img.height * scale);
  cv.getContext("2d")!.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
  return cv.toDataURL("image/jpeg", 0.85);
}

// "Paste your price list or snap a photo of your menu" → fills services.
export function MenuImport({ session, trade, onAdd }: { session: string; trade: string; onAdd: (items: Svc[], replace: boolean) => void }) {
  const [open, setOpen] = useState(false); const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const [found, setFound] = useState<Svc[] | null>(null);
  async function read(body: { text?: string; image?: string }) {
    setBusy(true); setMsg(""); setFound(null);
    const r = await fetch("/api/menu-parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session, trade, ...body }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {}; setBusy(false);
    if (r?.ok) setFound(j.services); else setMsg(j.error || "Couldn't read that. Try again.");
  }
  if (!open) return <button className="btn tiny ghost" onClick={() => setOpen(true)}>📋 Paste your price list or 📷 snap your menu</button>;
  return (
    <div className="rs-cal">
      <b>Add services fast</b>
      <p className="small">Paste your price list (from Booksy, Square, a text or your website), or take a photo of your menu board. We fill in names, prices and times. You check them before anything is saved.</p>
      <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Haircut $35\nSkin fade $40\nBeard trim $20"} />
      <div className="ob-row">
        <button className="btn tiny" disabled={busy || text.trim().length < 3} onClick={() => read({ text })}>{busy ? "Reading…" : "Read my list"}</button>
        <label className="btn tiny ghost">📷 Use a photo<input type="file" accept="image/*" capture="environment" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) read({ image: await shrink(f).catch(() => "") }); e.target.value = ""; }} /></label>
        <button className="btn tiny ghost" onClick={() => setOpen(false)}>Close</button>
      </div>
      {msg && <p className="note">{msg}</p>}
      {found && (
        <>
          <p className="small"><b>Found {found.length}:</b> {found.slice(0, 12).map((s) => `${s.name}${s.price ? " " + s.price : ""} (${s.minutes} min)`).join(", ")}{found.length > 12 ? "…" : ""}</p>
          <div className="ob-row">
            <button className="btn tiny" onClick={() => { onAdd(found, true); setOpen(false); }}>Replace my list with these</button>
            <button className="btn tiny ghost" onClick={() => { onAdd(found, false); setOpen(false); }}>Add to my list</button>
          </div>
        </>
      )}
    </div>
  );
}

// Lets the owner text a staff member a private link to set their own hours.
export function StaffInvite({ session, name, shop }: { session: string; name: string; shop: string }) {
  const [msg, setMsg] = useState("");
  async function go(how: "text" | "copy") {
    const r = await fetch(`/api/staff/invite?session=${encodeURIComponent(session)}&name=${encodeURIComponent(name)}`).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    if (!r?.ok) { setMsg(j.error || "Save first, then send the invite."); return; }
    if (how === "copy") { await navigator.clipboard?.writeText(j.url).catch(() => {}); setMsg("Link copied. Send it to " + name + "."); return; }
    location.href = `sms:?&body=${encodeURIComponent(`Hey ${name}, set your work days and hours for ${shop}'s booking here: ${j.url}`)}`;
  }
  if (!name.trim()) return null;
  return (
    <span className="rs-invite">
      <button type="button" className="btn tiny ghost" onClick={() => go("text")}>📲 Text {name.split(" ")[0]} a link to set their hours</button>
      <button type="button" className="btn tiny ghost" onClick={() => go("copy")}>Copy link</button>
      {msg && <span className="small"> {msg}</span>}
    </span>
  );
}
