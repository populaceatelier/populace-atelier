"use client";
import { useEffect } from "react";

// Motion for customer websites (works in every browser, iPhone Safari included):
// - sections come in as they scroll into view (style depends on the design: blur, wipe, skew, drop, mask, soft)
// - numbers count up, photos drift at different speeds (parallax), a thin progress bar tracks the scroll
// - cards light up under the cursor (spotlight), the top bar turns solid after scrolling
export default function SiteFx() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("cs-js");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-r]"));
    const count = (el: HTMLElement) => {
      const to = parseFloat(el.dataset.count || "0"), dec = parseInt(el.dataset.dec || "0", 10);
      if (reduce || !to) return;
      const t0 = performance.now(), dur = 1400;
      const step = (t: number) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = (to * e).toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, dec ? "" : ","); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    };
    let io: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver((list) => list.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        e.target.querySelectorAll<HTMLElement>("[data-count]").forEach(count);
        io?.unobserve(e.target);
      }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
      els.forEach((el) => io!.observe(el));
    } else els.forEach((el) => el.classList.add("in"));

    const nav = document.querySelector(".cs-nav");
    const bar = document.querySelector<HTMLElement>(".cs-progress");
    const par = Array.from(document.querySelectorAll<HTMLElement>("[data-par]"));
    let ticking = false;
    const onScroll = () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
        nav?.classList.toggle("solid", y > 40);
        if (bar) bar.style.transform = `scaleX(${h > 0 ? Math.min(1, y / h) : 0})`;
        if (!reduce) par.forEach((el) => { const r = el.getBoundingClientRect(); const mid = r.top + r.height / 2 - innerHeight / 2; el.style.translate = `0 ${(-mid * parseFloat(el.dataset.par || "0")).toFixed(1)}px`; });
        ticking = false;
      });
    };
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });

    // Spotlight: cards glow where the cursor is.
    const onMove = (e: PointerEvent) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>(".cs-svc,.cs-tile,.cs-mi,.cs-li,.cs-rev,.rc-card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`); card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => { io?.disconnect(); window.removeEventListener("scroll", onScroll); document.removeEventListener("pointermove", onMove); };
  }, []);
  return null;
}
