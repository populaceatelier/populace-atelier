"use client";
import { useEffect } from "react";

// Motion for customer websites that works in every browser (iPhone Safari included):
// fades sections in as they scroll into view, and solidifies the top bar after scrolling.
export default function SiteFx() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("cs-js");
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-r]"));
    let io: IntersectionObserver | null = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io?.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
      els.forEach((el) => io!.observe(el));
    } else els.forEach((el) => el.classList.add("in"));
    const nav = document.querySelector(".cs-nav");
    const onScroll = () => nav?.classList.toggle("solid", window.scrollY > 40);
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io?.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, []);
  return null;
}
