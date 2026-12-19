"use client";
import { useEffect, useRef, useState } from "react";

type R = { author: string; text: string; stars: number; photo?: string };
// Review cards over a photo, sliding on their own every few seconds, with arrows and dots.
export default function ReviewCarousel({ reviews, bg, google }: { reviews: R[]; bg?: string; google: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0); const [open, setOpen] = useState<number | null>(null); const [hold, setHold] = useState(false);
  const go = (i: number) => {
    const el = track.current; if (!el) return;
    const card = el.children[0] as HTMLElement | undefined; if (!card) return;
    const step = card.offsetWidth + 18; const max = el.scrollWidth - el.clientWidth;
    const n = ((i % reviews.length) + reviews.length) % reviews.length;
    el.scrollTo({ left: Math.min(n * step, max), behavior: "smooth" }); setAt(n);
  };
  useEffect(() => {
    if (hold || reviews.length < 2) return;
    const t = setInterval(() => go(at + 1 >= reviews.length || (track.current && track.current.scrollLeft >= track.current.scrollWidth - track.current.clientWidth - 4) ? 0 : at + 1), 4500);
    return () => clearInterval(t);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="rc" style={bg ? { backgroundImage: `linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.45)),url(${bg})` } : undefined} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}>
      <button className="rc-arrow l" aria-label="Previous review" onClick={() => go(at - 1)}>‹</button>
      <div className="rc-track" ref={track}>
        {reviews.map((r, i) => {
          const long = r.text.length > 110;
          return (
            <figure key={i} className="rc-card">
              <span className="rc-av">{r.photo ? <img src={r.photo} alt="" referrerPolicy="no-referrer" /> : r.author.trim().charAt(0).toUpperCase()}</span>
              <span className="rc-stars" aria-label={`${r.stars} out of 5 stars`}>{"★★★★★".slice(0, Math.round(r.stars || 5))}<i>{"★★★★★".slice(Math.round(r.stars || 5))}</i></span>
              <blockquote>“{open === i || !long ? r.text : r.text.slice(0, 105).trimEnd() + "…"}”</blockquote>
              {long && <button className="rc-more" onClick={() => setOpen(open === i ? null : i)}>{open === i ? "Show less" : "Read full review"} ›</button>}
              <figcaption>{google && <span className="rc-g" aria-label="Google review">G</span>}<b>{r.author}</b></figcaption>
            </figure>
          );
        })}
      </div>
      <button className="rc-arrow r" aria-label="Next review" onClick={() => go(at + 1)}>›</button>
      <div className="rc-dots">{reviews.map((_, i) => <button key={i} aria-label={`Review ${i + 1}`} className={i === at ? "on" : ""} onClick={() => go(i)} />)}</div>
    </div>
  );
}
