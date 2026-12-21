"use client";
import { useEffect, useState } from "react";
import { VAULT, VAULT_KINDS, FONT_PAIRS, REFERENCES, type VaultKind } from "@/lib/vault";
import { PALETTES } from "@/lib/palettes";

// Small live demo for each vault entry. Pointer position goes into --x/--y for the mouse-driven ones.
function Demo({ id, k }: { id: string; k: number }) {
  const track = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--x", `${((e.clientX - r.left) / r.width) * 100}%`); e.currentTarget.style.setProperty("--y", `${((e.clientY - r.top) / r.height) * 100}%`); e.currentTarget.style.setProperty("--dx", `${(e.clientX - r.left) / r.width - 0.5}`); e.currentTarget.style.setProperty("--dy", `${(e.clientY - r.top) / r.height - 0.5}`); };
  const bars = <><i className="b1" /><i className="b2" /><i className="b3" /></>;
  if (id.startsWith("reveal-") && id !== "reveal-letters") return <div key={k} className={`vd vd-rev r-${id.slice(7)}`}>{bars}</div>;
  if (id.startsWith("hero-") && id !== "hero-cinematic") return <div className={`vd vd-hero h-${id.slice(5)}`}><i className="ph" /><i className="t1" /><i className="t2" /><i className="ph2" /></div>;
  switch (id) {
    case "reveal-letters": return <div key={k} className="vd vd-letters">{"Crown".split("").map((c, i) => <span key={i} style={{ animationDelay: `${i * 0.08}s` }}>{c}</span>)}</div>;
    case "hero-cinematic": return <div className="vd vd-cine"><i /><b>Scroll</b></div>;
    case "3d-pushin": return <div className="vd vd-push" onPointerMove={track}><i className="l1" /><i className="l2" /><i className="l3" /><b>Casa Pietra</b></div>;
    case "3d-tilt": return <div className="vd vd-tiltwrap" onPointerMove={track}><div className="vd-tilt"><i /><i /></div></div>;
    case "3d-devices": return <div className="vd vd-dev"><i className="lap" /><i className="pho" /></div>;
    case "3d-tunnel": return <div className="vd vd-tun"><div className="ring">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ transform: `rotateY(${i * 30}deg) translateZ(90px)` }} />)}</div></div>;
    case "card-border": return <div className="vd vd-dark"><div className="vd-bcard"><b>Skin fade</b><span>$40</span></div></div>;
    case "card-spot": case "card-touch": return <div className={`vd vd-spot ${id === "card-touch" ? "touch" : ""}`} onPointerMove={track}><b>{id === "card-touch" ? "Move across me" : "Hover me"}</b></div>;
    case "btn-magnetic": return <div className="vd vd-dark" onPointerMove={(e) => { const b = e.currentTarget.firstElementChild as HTMLElement; const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px,${(e.clientY - r.top - r.height / 2) * 0.35}px)`; }} onPointerLeave={(e) => { (e.currentTarget.firstElementChild as HTMLElement).style.transform = ""; }}><span className="vd-btn mag">Book now</span></div>;
    case "btn-shine": return <div className="vd vd-dark"><span className="vd-btn shine">Book online</span></div>;
    case "btn-ping": return <div className="vd vd-dark"><span className="vd-btn ping">See all 6 designs</span></div>;
    case "text-huge": return <div className="vd vd-huge">{"HALCYON".split("").map((c, i) => <span key={i}>{c}</span>)}<i /></div>;
    case "text-sheen": return <div className="vd vd-dark"><b className="vd-sheen">Google photos</b></div>;
    case "text-marquee": return <div className="vd vd-dark vd-marq"><div>{Array(2).fill("Haircut ✦ Skin fade ✦ Beard trim ✦ Cut + beard ✦ ").join("")}</div></div>;
    case "bg-orbs": return <div className="vd vd-orbs"><i /><i /><i /></div>;
    case "bg-photo": return <div className="vd vd-pal"><i className="img" /><span><i style={{ background: "#7a4a3a" }} /><i style={{ background: "#d7a36d" }} /><i style={{ background: "#2a1d18" }} /></span></div>;
    case "scroll-smooth": return <div className="vd vd-smooth"><div>{bars}{bars}</div></div>;
    case "scroll-progress": return <div className="vd vd-prog"><i /></div>;
    case "scroll-shrink": return <div className="vd vd-shrink"><i className="s1" /><i className="s2" /></div>;
    case "cursor-dot": return <div className="vd vd-cur" onPointerMove={track}><i /><b>View</b></div>;
  }
  return <div className="vd" />;
}

export default function VaultBoard() {
  const [kind, setKind] = useState<VaultKind | "all">("all");
  const [status, setStatus] = useState<"all" | "live" | "planned" | "starred">("all");
  const [stars, setStars] = useState<string[]>([]);
  const [replay, setReplay] = useState<Record<string, number>>({});
  useEffect(() => { try { setStars(JSON.parse(localStorage.getItem("vault-stars") || "[]")); } catch { /* none */ } }, []);
  const star = (id: string) => { const n = stars.includes(id) ? stars.filter((x) => x !== id) : [...stars, id]; setStars(n); try { localStorage.setItem("vault-stars", JSON.stringify(n)); } catch { /* private mode */ } };
  const list = VAULT.filter((v) => (kind === "all" || v.kind === kind) && (status === "all" || (status === "starred" ? stars.includes(v.id) : v.status === status)));
  const live = VAULT.filter((v) => v.status === "live").length;

  return (
    <div className="vt">
      <div className="vt-stats"><b>{VAULT.length}</b> styles · <b>{live}</b> live · <b>{VAULT.length - live}</b> planned · <b>{stars.length}</b> starred{stars.length > 0 && <button className="linkish" onClick={() => navigator.clipboard?.writeText(`Build these from the Style Vault: ${VAULT.filter((v) => stars.includes(v.id)).map((v) => v.name).join(", ")}`)}>Copy request for Claude</button>}</div>
      <div className="vt-filters">
        <button className={kind === "all" ? "on" : ""} onClick={() => setKind("all")}>All</button>
        {VAULT_KINDS.map((k) => <button key={k.id} className={kind === k.id ? "on" : ""} onClick={() => setKind(k.id)}>{k.label}</button>)}
        <span className="sep" />
        {(["all", "live", "planned", "starred"] as const).map((s) => <button key={s} className={status === s ? "on" : ""} onClick={() => setStatus(s)}>{s === "all" ? "Any status" : s === "starred" ? "★ Starred" : s[0].toUpperCase() + s.slice(1)}</button>)}
      </div>
      <div className="vt-grid">
        {list.map((v) => (
          <article key={v.id} className="vt-card" onPointerEnter={() => setReplay((r) => ({ ...r, [v.id]: (r[v.id] || 0) + 1 }))}>
            <Demo id={v.id} k={replay[v.id] || 0} />
            <div className="vt-body">
              <div className="vt-top"><b>{v.name}</b><button className={`vt-star ${stars.includes(v.id) ? "on" : ""}`} onClick={() => star(v.id)} aria-label="Star">★</button></div>
              <p>{v.what}</p>
              <div className="vt-meta"><span className={`vt-st vt-${v.status}`}>{v.status === "live" ? "Live" : "Planned"}</span><span>{v.where}</span></div>
              {v.source && <small>From: {v.source}</small>}
            </div>
          </article>
        ))}
        {!list.length && <p className="small">Nothing here yet.</p>}
      </div>

      <h2 className="vt-h">Reference looks <small className="vt-sub">from getdesign.md · ideas only, never logos or names</small></h2>
      <div className="vt-refs">{REFERENCES.map((r) => (
        <div key={r.brand} className="vt-ref"><div className="vt-sw">{r.swatch.map((c) => <i key={c} style={{ background: c }} />)}</div><b>{r.brand}</b><p>{r.borrow}</p><span>Inspires: <b>{r.ours}</b></span></div>
      ))}</div>

      <h2 className="vt-h">Palettes</h2>
      <div className="vt-pals">{PALETTES.map((p) => (
        <div key={p.id} className="vt-pal" style={{ background: p.bg, color: p.ink }}>
          <b style={{ fontFamily: "Playfair Display, serif" }}>Aa</b><span>{p.name}</span><i style={{ background: p.accent, color: p.accentInk }}>Book</i>
        </div>
      ))}</div>

      <h2 className="vt-h">Font pairings</h2>
      <div className="vt-fonts">{FONT_PAIRS.map((f) => (
        <div key={f.display} className="vt-font">
          <b style={{ fontFamily: `'${f.display}', serif` }}>Crown &amp; Blade</b>
          <p style={{ fontFamily: `'${f.body}', sans-serif` }}>Classic cuts. Sharp fades. No waiting.</p>
          <div className="vt-meta"><span className={`vt-st vt-${f.status}`}>{f.status === "live" ? "Live" : "Planned"}</span><span>{f.display} + {f.body} · {f.feel}</span></div>
        </div>
      ))}</div>
    </div>
  );
}
