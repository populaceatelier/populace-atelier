"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// Small touches that make the site feel crafted: smooth scrolling, magnetic buttons, a back-to-top button
// and a scroll progress line. Turns itself off for people who prefer less motion and inside previews.
export default function SiteFeel() {
  const path = usePathname();
  const [top, setTop] = useState(false);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (window.self !== window.top) return; // inside a preview iframe
    if (path.startsWith("/app") || path.startsWith("/paid")) return; // the owner app and payment page behave like a plain app
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    let lenis: { raf: (t: number) => void; destroy: () => void } | null = null; let raf = 0;
    if (!calm && !path.startsWith("/admin")) {
      import("lenis").then(({ default: Lenis }) => {
        lenis = new Lenis({ lerp: 0.11, smoothWheel: true });
        const loop = (t: number) => { lenis?.raf(t); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
      }).catch(() => {});
    }
    const bar = document.createElement("div"); bar.className = "sf-progress"; document.body.appendChild(bar);
    const onScroll = () => { const h = document.documentElement.scrollHeight - innerHeight; const p = h > 0 ? scrollY / h : 0; bar.style.transform = `scaleX(${p})`; setTop(scrollY > innerHeight * 1.2); };
    // Home: each section eases back (shrinks and dims a little) as the next one slides over it.
    const secs = path === "/" && !calm ? Array.from(document.querySelectorAll<HTMLElement>("main > section.hm-sec, #main > main > section.hm-sec")) : [];
    const shrink = () => {
      for (let i = 0; i < secs.length - 1; i++) {
        const inner = secs[i].firstElementChild as HTMLElement | null; if (!inner) continue;
        const nextTop = secs[i + 1].getBoundingClientRect().top;
        const p = Math.max(0, Math.min(1, (innerHeight - nextTop) / innerHeight));
        inner.style.transform = p > 0 ? `scale(${(1 - 0.05 * p).toFixed(4)}) translateY(${(p * 40).toFixed(1)}px)` : "";
        inner.style.opacity = p > 0 ? (1 - 0.35 * p).toFixed(3) : "";
      }
    };
    const onScroll2 = () => { onScroll(); if (secs.length) requestAnimationFrame(shrink); };
    addEventListener("scroll", onScroll2, { passive: true }); onScroll2();
    // Magnetic buttons: the button leans toward the cursor, then snaps back.
    const sel = ".hm-btn, .xs-btn, .ck-go, .btn, .cs-btn";
    const move = (e: PointerEvent) => { const b = (e.target as HTMLElement)?.closest?.(sel) as HTMLElement | null; if (!b) return; const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.28}px)`; b.dataset.mag = "1"; };
    const leave = (e: PointerEvent) => { const b = (e.target as HTMLElement)?.closest?.(sel) as HTMLElement | null; if (b && b.dataset.mag) { b.style.transform = ""; delete b.dataset.mag; } };
    if (fine && !calm) { document.addEventListener("pointermove", move); document.addEventListener("pointerout", leave); }
    // Custom cursor on our own pages (not customer sites or admin): a gold dot that grows into "View" or "Book".
    let cur: HTMLDivElement | null = null, curMove: ((e: PointerEvent) => void) | null = null;
    if (fine && !calm && !path.startsWith("/s/") && !path.startsWith("/admin")) {
      cur = document.createElement("div"); cur.className = "sf-cur"; cur.innerHTML = "<span></span>"; document.body.appendChild(cur); document.documentElement.classList.add("has-cur");
      let x = -100, y = -100, cx = -100, cy = -100, r2 = 0;
      const loop = () => { cx += (x - cx) * 0.22; cy += (y - cy) * 0.22; cur!.style.transform = `translate(${cx}px,${cy}px)`; r2 = requestAnimationFrame(loop); }; r2 = requestAnimationFrame(loop);
      curMove = (e) => {
        x = e.clientX; y = e.clientY; const t = e.target as HTMLElement;
        // Over live previews (iframes) the normal pointer shows instead: the dot can't follow inside them, and it must never cover buttons.
        const preview = !!t.closest?.(".xs-stage,.xs-screen,.dv,.hm-sample,iframe,.sb-shot");
        const hover = !!t.closest?.("a,button,summary,label,input,select,textarea");
        cur!.className = `sf-cur ${preview ? "off" : hover ? "hov" : ""}`;
        document.documentElement.classList.toggle("cur-native", preview);
      };
      document.addEventListener("pointermove", curMove, { passive: true });
      const stop = () => cancelAnimationFrame(r2); (cur as unknown as { _stop: () => void })._stop = stop;
    }
    return () => { if (cur) { (cur as unknown as { _stop: () => void })._stop(); cur.remove(); document.documentElement.classList.remove("has-cur"); } if (curMove) document.removeEventListener("pointermove", curMove); cancelAnimationFrame(raf); lenis?.destroy(); bar.remove(); removeEventListener("scroll", onScroll2); secs.forEach((x) => { const n = x.firstElementChild as HTMLElement | null; if (n) { n.style.transform = ""; n.style.opacity = ""; } }); document.removeEventListener("pointermove", move); document.removeEventListener("pointerout", leave); };
  }, [path]);
  const ours = !path.startsWith("/s/") && !path.startsWith("/admin") && !path.startsWith("/p/") && !path.startsWith("/app") && !path.startsWith("/paid");
  const demo = process.env.NEXT_PUBLIC_DEMO_NUMBER || "(252) 516-6095";
  if (path.startsWith("/app") || path.startsWith("/paid")) return null; // the owner app and payment page have none of the website extras
  return <>
    <button className={`sf-top ${top ? "on" : ""}`} aria-label="Back to top" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}>↑</button>
    {ours && <div className={`sf-ask ${ask ? "open" : ""}`}>
      {ask && <div className="sf-ask-card" role="dialog" aria-label="Questions">
        <b>Questions? We answer 24/7.</b>
        <a href={`tel:${demo.replace(/[^\d+]/g, "")}`}><span>Call us<small>Our AI receptionist picks up, any hour</small></span></a>
        <a href="mailto:success@populaceatelier.com"><span>Email us<small>success@populaceatelier.com</small></span></a>
        <a href="/#faq" onClick={() => setAsk(false)}><span>Read the FAQ<small>Quick answers</small></span></a>
      </div>}
      <button className="sf-ask-btn" aria-expanded={ask} onClick={() => setAsk(!ask)}>{ask ? "✕" : "Questions?"}</button>
    </div>}
  </>;
}
