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

    // Tap to copy (address, phone).
    const onCopy = (e: MouseEvent) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>(".cs-copy"); if (!b) return;
      navigator.clipboard?.writeText(b.dataset.copy || "").then(() => { const t = b.textContent; b.textContent = "Copied ✓"; b.classList.add("ok"); setTimeout(() => { b.textContent = t; b.classList.remove("ok"); }, 1600); }).catch(() => {});
    };
    document.addEventListener("click", onCopy);

    // Colors from the photo: read the main photo's strongest color and tint the hero and glows with it.
    const site = document.querySelector<HTMLElement>(".cs");
    const heroPic = document.querySelector<HTMLElement>(".cs #top [style*='background-image']");
    const m = heroPic && /url\(["']?([^"')]+)/.exec(heroPic.style.backgroundImage);
    if (site && m) {
      let u = m[1]; if (u.startsWith("/api/photo")) u = u.replace(/[?&]w=\d+/, "") + "&w=200&raw=1";
      const img = new Image(); img.crossOrigin = "anonymous"; img.src = u;
      img.onload = () => {
        try {
          const c = document.createElement("canvas"); c.width = c.height = 24; const g = c.getContext("2d")!; g.drawImage(img, 0, 0, 24, 24);
          const d = g.getImageData(0, 0, 24, 24).data; let best = [0, 0, 0], score = -1, sum = [0, 0, 0], n = 0;
          for (let i = 0; i < d.length; i += 4) {
            const [r, gg, b] = [d[i], d[i + 1], d[i + 2]]; const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); const l = (mx + mn) / 510, s = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
            sum[0] += r; sum[1] += gg; sum[2] += b; n++;
            const sc = s * (1 - Math.abs(l - 0.5) * 1.6); if (sc > score) { score = sc; best = [r, gg, b]; }
          }
          const pick = score > 0.18 ? best : sum.map((x) => Math.round(x / n));
          site.style.setProperty("--pc", `rgb(${pick.join(",")})`); site.classList.add("has-pc");
        } catch { /* photo couldn't be read */ }
      };
    }

    // Live 3D hero: photo layers drift against the mouse, text drifts with it, so a flat photo feels deep.
    // Touchable surface: a soft light follows the cursor across the hero, and a ripple spreads where you click.
    const hero = document.querySelector<HTMLElement>(".cs #top");
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    let heroMove: ((e: PointerEvent) => void) | null = null, heroDown: ((e: PointerEvent) => void) | null = null, heroLeave: (() => void) | null = null;
    if (hero && fine && !reduce) {
      const touch = document.createElement("div"); touch.className = "cs-touch"; touch.setAttribute("aria-hidden", "true"); hero.appendChild(touch);
      let tx = 0, ty = 0, cx = 0, cy = 0, raf3 = 0;
      const L: [string, number, number][] = [[".cs-hero-img>div", -34, -24], [".cs-hero-in", 14, 10], [".cs-poster-pics>div:nth-child(1)", -18, -14], [".cs-poster-pics>div:nth-child(2)", -34, -22], [".cs-poster-pics>div:nth-child(3)", -50, -30], [".cs-mosaic>div:nth-child(1)", -20, -16], [".cs-mosaic>div:nth-child(2)", -40, -26], [".cs-mosaic>div:nth-child(3)", -28, -34], [".cs-archpic>div", -26, -18], [".cs-badge", 30, 24], [".cs-float", 26, 18], [".cs-poster-name", 10, 0]];
      const layers = L.flatMap(([q, fx, fy]) => Array.from(hero.querySelectorAll<HTMLElement>(q)).map((el) => ({ el, fx, fy })));
      const tick = () => { cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08; for (const { el, fx, fy } of layers) el.style.translate = `${(cx * fx).toFixed(2)}px ${(cy * fy).toFixed(2)}px`; raf3 = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.0005 ? requestAnimationFrame(tick) : 0; };
      heroMove = (e) => { const r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - 0.5; ty = (e.clientY - r.top) / r.height - 0.5; hero.style.setProperty("--tx", `${e.clientX - r.left}px`); hero.style.setProperty("--ty", `${e.clientY - r.top}px`); hero.classList.add("touching"); if (!raf3) raf3 = requestAnimationFrame(tick); };
      heroLeave = () => { tx = 0; ty = 0; hero.classList.remove("touching"); if (!raf3) raf3 = requestAnimationFrame(tick); };
      heroDown = (e) => { if ((e.target as HTMLElement).closest("a,button")) return; const r = hero.getBoundingClientRect(); const w = document.createElement("i"); w.className = "cs-ripple"; w.style.left = `${e.clientX - r.left}px`; w.style.top = `${e.clientY - r.top}px`; touch.appendChild(w); setTimeout(() => w.remove(), 1200); };
      hero.addEventListener("pointermove", heroMove); hero.addEventListener("pointerleave", heroLeave); hero.addEventListener("pointerdown", heroDown);
    }
    return () => {
      document.removeEventListener("click", onCopy);
      if (hero && heroMove) { hero.removeEventListener("pointermove", heroMove); hero.removeEventListener("pointerleave", heroLeave!); hero.removeEventListener("pointerdown", heroDown!); hero.querySelector(".cs-touch")?.remove(); } io?.disconnect(); window.removeEventListener("scroll", onScroll); document.removeEventListener("pointermove", onMove); };
  }, []);
  return null;
}
