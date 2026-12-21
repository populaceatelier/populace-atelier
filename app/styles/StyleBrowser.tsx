"use client";
import { useEffect, useRef, useState } from "react";
import LazyFrame from "@/components/LazyFrame";

type B = { slug: string; name: string; trade: string };
type L = { id: string; name: string; mood: string };

// Pick a business like yours, see its six designs running live (scaled down), open any one full size.
export default function StyleBrowser({ biz, looks }: { biz: B[]; looks: L[] }) {
  const [i, setI] = useState(0);
  const b = biz[i];
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = grid.current; if (!el) return;
    const ro = new ResizeObserver(() => { const w = el.querySelector<HTMLElement>(".sb-shot")?.clientWidth || 0; if (w) el.style.setProperty("--s", String(w / 1280)); });
    ro.observe(el); return () => ro.disconnect();
  }, []);
  return (
    <div className="sb">
      <div className="sb-head">
        <div><p className="hm-k">PICK A BUSINESS LIKE YOURS</p><h2 className="hm-h2">Six designs for {b.trade.toLowerCase()}s.</h2></div>
        <div className="sb-tabs" role="tablist">{biz.map((x, n) => <button key={x.slug} role="tab" aria-selected={n === i} className={n === i ? "on" : ""} onClick={() => setI(n)}>{x.trade}</button>)}</div>
      </div>
      <div className="sb-grid" ref={grid}>
        {looks.map((l) => (
          <article key={b.slug + l.id} className="sb-card">
            <a className="sb-shot" href={`/s/${b.slug}?d=${l.id}`} target="_blank" rel="noreferrer" aria-label={`Open the ${l.name} design full size`}>
              <LazyFrame src={`/s/${b.slug}?d=${l.id}`} title={`${b.name} · ${l.name}`} />
              <span className="sb-open">Open full size ↗</span>
            </a>
            <div className="sb-meta"><b>{l.name}</b><span>{l.mood}</span></div>
          </article>
        ))}
      </div>
      <p className="sb-foot"><a className="hm-btn grad glow" href={`/p/${b.slug}`}>See {b.name}&apos;s proposal, colors and booking</a><a className="hm-btn line" href="/start">Get six designs for your business, free</a></p>
    </div>
  );
}
