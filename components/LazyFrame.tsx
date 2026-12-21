"use client";
import { useEffect, useRef, useState } from "react";

// An iframe that only exists while it's on or near the screen. Phones run out of memory with
// several live websites loaded at once, so far-away previews are unloaded again.
export default function LazyFrame(props: { src: string; title: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const small = matchMedia("(max-width: 860px), (pointer: coarse)").matches;
    const io = new IntersectionObserver((e) => setLive(e[0].isIntersecting), { rootMargin: small ? "150px 0px" : "600px 0px" });
    io.observe(el); return () => io.disconnect();
  }, []);
  return <span ref={ref} className="lf">{live ? <iframe src={props.src} title={props.title} tabIndex={-1} aria-hidden="true" /> : <span className="dv-wait" aria-hidden="true"><span /></span>}</span>;
}
