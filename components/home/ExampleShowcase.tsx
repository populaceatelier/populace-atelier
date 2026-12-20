"use client";
import { useEffect, useRef, useState } from "react";

type Ex = { slug: string; name: string; trade: string; d: string; c: string; look: string };

// Home page showcase: real example websites playing live in a laptop + phone, scrolling on their own.
// Cycles through the businesses; hover pauses, clicking a business switches to it.
export default function ExampleShowcase({ items }: { items: Ex[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [k, setK] = useState(0); // restarts the progress bar
  const box = useRef<HTMLDivElement>(null);
  const lap = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLIFrameElement>(null);
  const small = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0.5);
  const DUR = 9000;
  const ex = items[i];
  const src = (p = "") => `/s/${ex.slug}${p}?d=${ex.d}&c=${ex.c}`;

  // Only load the live sites when the section is close to the screen.
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "400px" });
    io.observe(el); return () => io.disconnect();
  }, []);
  // The laptop screen shows a 1280px-wide site, scaled to fit.
  useEffect(() => {
    const el = lap.current; if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1280));
    ro.observe(el); return () => ro.disconnect();
  }, [near]);
  // Next business every 9 seconds, unless paused.
  useEffect(() => {
    if (!near || paused) return;
    const t = setTimeout(() => { setReady(false); setI((x) => (x + 1) % items.length); setK((x) => x + 1); }, DUR);
    return () => clearTimeout(t);
  }, [i, near, paused, items.length, k]);
  // Gently scroll both screens down the page, like someone browsing.
  useEffect(() => {
    if (!ready) return;
    let raf = 0; const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / (DUR - 1200));
      const e = p < 0.12 ? 0 : (p - 0.12) / 0.88; const y = e * e * (3 - 2 * e);
      for (const [f, max] of [[big.current, 2600], [small.current, 3400]] as const) {
        try { const w = f?.contentWindow; if (w) w.scrollTo(0, y * Math.min(max, w.document.documentElement.scrollHeight - w.innerHeight)); } catch { /* not loaded yet */ }
      }
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ready, i]);

  const pick = (n: number) => { if (n === i) return; setReady(false); setI(n); setK((x) => x + 1); };

  return (
    <div ref={box} className="xs" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="xs-side">
        <p className="hm-k">SEE A FULL EXAMPLE</p>
        <h3 className="hm-h3">Real sites, built from Google photos and reviews.</h3>
        <p className="hm-muted">Each one comes with six designs and online booking that works. Pick a business like yours.</p>
        <div className="xs-tabs" role="tablist">
          {items.map((s, n) => (
            <button key={s.slug} role="tab" aria-selected={n === i} className={`xs-tab ${n === i ? "on" : ""}`} onClick={() => pick(n)}>
              <b>{s.trade}</b><span>{s.name}</span>
              {n === i && <i key={k} className={`xs-bar ${paused ? "hold" : ""}`} style={{ animationDuration: `${DUR}ms` }} />}
            </button>
          ))}
        </div>
      </div>
      <div className="xs-stage">
        <div className="xs-laptop">
          <div className="xs-chrome"><i /><i /><i /><span>{ex.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.com</span></div>
          <div ref={lap} className="xs-screen">
            {near && <iframe ref={big} key={`b${i}`} src={src()} title={`${ex.name} example website`} tabIndex={-1} aria-hidden="true" onLoad={() => setReady(true)}
              className={ready ? "in" : ""} style={{ width: 1280, height: 800, transform: `scale(${scale})` }} />}
            {!ready && <div className="xs-load"><span /></div>}
          </div>
        </div>
        <div className="xs-phone">
          <div className="xs-notch" />
          {near && <iframe ref={small} key={`s${i}`} src={src()} title={`${ex.name} on a phone`} tabIndex={-1} aria-hidden="true" className={ready ? "in" : ""} />}
        </div>
        <div className="xs-tag"><b>{ex.look}</b><span>1 of 6 designs</span></div>
        <div className="xs-ctas">
          <a className="hm-btn gold glow" href={`/p/${ex.slug}`}>See all 6 designs →</a>
          <a className="hm-btn line" href={src("/book")}>Try booking</a>
        </div>
      </div>
    </div>
  );
}
