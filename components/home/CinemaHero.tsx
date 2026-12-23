"use client";
import { useEffect, useRef, useState } from "react";

const N = 176; // frames in /public/cinema (15 fps)
const src = (i: number) => `/cinema/f${String(i + 1).padStart(3, "0")}.jpg`;
// Three beats, timed to the clip: quiet shop → the phone rings → the calendar fills.
const BEATS = [
  { at: 0, k: "9:47 PM · SHOP CLOSED", h: ["Everyone", "went home."], p: "But your phone didn't stop ringing." },
  { at: 0.2, k: "INCOMING CALL", h: ["Someone", "calls anyway."], p: "Your AI receptionist answers on the first ring, as your business." },
  { at: 0.5, k: "WHILE YOU SLEEP", h: ["Your week", "fills up."], p: "It books them into your calendar, texts them a confirmation and texts you." },
];

// Cinematic scroll section: a pinned frame sequence that plays forward and backward with the scroll.
export default function CinemaHero() {
  const wrap = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [beat, setBeat] = useState(0);
  const [prog, setProg] = useState(0);

  useEffect(() => {
    const el = wrap.current, cv0 = canvas.current; if (!el || !cv0) return; const cv: HTMLCanvasElement = cv0;
    const ctx = cv.getContext("2d")!; const imgs: (HTMLImageElement | null)[] = Array(N).fill(null);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let want = calm ? N - 1 : 0, shown = -1, raf = 0, started = false;
    const load = (i: number) => { if (imgs[i]) return; const im = new Image(); im.decoding = "async"; im.src = src(i); im.onload = () => { if (Math.abs(i - want) < 8) draw(); }; imgs[i] = im; };
    const nearest = (i: number) => { for (let d = 0; d < N; d++) { for (const j of [i - d, i + d]) { const im = imgs[j]; if (im && im.complete && im.naturalWidth) return im; } } return null; };
    const size = () => { const r = cv.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); shown = -1; draw(); };
    function draw() {
      const im = nearest(want); if (!im) return;
      const cw = cv.width, ch = cv.height, s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
      const w = im.naturalWidth * s, h = im.naturalHeight * s;
      ctx.drawImage(im, (cw - w) / 2, (ch - h) * 0.6, w, h); shown = want;
    }
    const start = () => {
      if (started) return; started = true;
      load(want); for (let i = 0; i < N; i += 6) load(i); // a rough pass first, so scrubbing works right away
      let k = 0; const fill = () => { for (let n = 0; n < 12 && k < N; n++, k++) load(k); if (k < N) setTimeout(fill, 60); }; setTimeout(fill, 300);
    };
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) start(); }, { rootMargin: "800px" }); io.observe(el);
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0; const r = el.getBoundingClientRect(); const span = r.height - innerHeight;
        const p = calm ? 1 : Math.max(0, Math.min(1, -r.top / Math.max(1, span)));
        want = Math.min(N - 1, Math.round(p * (N - 1)));
        if (want !== shown) draw();
        setProg(p); setBeat(BEATS.reduce((b, x, i) => (p >= x.at ? i : b), 0));
      });
    };
    size(); onScroll();
    addEventListener("resize", size); addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); removeEventListener("resize", size); removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section ref={wrap} className="cine" aria-label="How the AI receptionist works, as a short film">
      <div className="cine-pin">
        <canvas ref={canvas} className="cine-cv" style={{ backgroundImage: "url(/cinema/poster.jpg)" }} aria-hidden="true" />
        <div className="cine-shade" aria-hidden="true" />
        <div className="cine-sweep" aria-hidden="true" style={{ transform: `translateX(${-60 + prog * 220}%)` }} />
        {BEATS.map((b, i) => (
          <div key={i} className={`cine-txt ${i === beat ? "on" : ""}`} aria-hidden={i !== beat}>
            <p className="cine-k">{b.k}</p>
            <h2>{b.h.map((l, j) => <span key={j} style={{ transitionDelay: `${j * 90}ms` }}>{l}</span>)}</h2>
            <p className="cine-p">{b.p}</p>
          </div>
        ))}
        <div className={`cine-end ${prog > 0.86 ? "on" : ""}`}>
          <a className="hm-btn grad glow" href="#demo">Hear it answer</a>
          <a className="hm-btn line" href="/start?plan=receptionist">$599 once, then from $99/mo</a>
        </div>
        <div className="cine-bar" aria-hidden="true"><i style={{ transform: `scaleX(${prog})` }} /></div>
        <p className="cine-hint" style={{ opacity: prog < 0.03 ? 1 : 0 }} aria-hidden="true">Scroll</p>
      </div>
    </section>
  );
}
