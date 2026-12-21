"use client";
import { useEffect, useRef, useState } from "react";

// "Watch the 1-min demo call" button that opens the receptionist video in a popup.
export default function VideoButton() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null), close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const t = trigger.current;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); if (e.key === "Tab") { e.preventDefault(); close.current?.focus(); } };
    window.addEventListener("keydown", key); return () => { window.removeEventListener("keydown", key); t?.focus(); };
  }, [open]);
  return (
    <>
      <button ref={trigger} className="hm-btn line" onClick={() => setOpen(true)}>▶ Watch the 1-min demo call</button>
      {open && (
        <div className="hm-vid" role="dialog" aria-modal="true" aria-label="AI receptionist video" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <video src="/demo-call.mp4" controls autoPlay playsInline />
            <button ref={close} onClick={() => setOpen(false)} aria-label="Close video">✕</button>
          </div>
        </div>
      )}
    </>
  );
}
