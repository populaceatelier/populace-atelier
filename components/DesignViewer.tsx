"use client";
import { useEffect, useRef, useState } from "react";

// One design on a proposal: the real website, loaded in a browser-style frame and scaled down.
// Toggle between computer and phone view; scroll inside it; open it full size.
export default function DesignViewer({ src, name }: { src: string; name: string }) {
  const [view, setView] = useState<"desk" | "phone">("desk");
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(560);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const siteW = view === "desk" ? 1280 : 390;
  const scale = view === "desk" ? w / siteW : Math.min(1, (w * 0.62) / siteW);
  const frameH = view === "desk" ? Math.round(w * 0.66) : Math.round(w * 1.2);
  return (
    <div className="dv">
      <div className="dv-bar"><i /><i /><i /><span>{name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.com</span>
        <div className="dv-tog" role="group" aria-label="Preview size">
          <button className={view === "desk" ? "on" : ""} onClick={() => setView("desk")}>Computer</button>
          <button className={view === "phone" ? "on" : ""} onClick={() => setView("phone")}>Phone</button>
        </div>
      </div>
      <div ref={box} className={`dv-box ${view}`} style={{ height: frameH }}>
        <iframe title={`${name} website preview`} src={src} loading="lazy"
          style={{ width: siteW, height: frameH / scale, transform: `scale(${scale})` }} />
      </div>
    </div>
  );
}
