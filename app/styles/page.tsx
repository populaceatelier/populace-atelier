import { SAMPLES } from "@/lib/samples";
import { TEMPLATES } from "@/lib/templates";
import StyleBrowser from "./StyleBrowser";

export const metadata = { title: "Browse every design", description: "Six website designs for every kind of local business. Pick a business like yours and see all six, live." };

// "Pick your style": a spinning wall of every design, then all six designs for a business like yours, live.
export default function Styles() {
  const biz = Object.values(SAMPLES).map((s) => ({ slug: s.slug, name: s.name, trade: s.trade, photo: s.photos[0].replace("w=1200", "w=360").replace("q=70", "q=55") }));
  const cards = biz.flatMap((b, i) => TEMPLATES.map((t, j) => ({ key: `${b.slug}-${t.id}`, name: b.name, photo: b.photo, font: t.font, bg: t.bg, ink: t.ink, accent: t.accent === t.bg ? t.ink : t.accent, aci: t.accent === t.bg ? t.bg : t.accentInk, look: t.name, n: i * 6 + j })));
  const ring = (list: typeof cards, cls: string) => (
    <div className={`sw-ring ${cls}`} aria-hidden="true">
      {list.map((c, k) => (
        <div key={c.key} className="sw-card" style={{ transform: `rotateY(${(360 / list.length) * k}deg) translateZ(var(--r))`, background: c.bg, color: c.ink }}>
          <div className="sw-ph" style={{ backgroundImage: `url(${c.photo})` }} />
          <b style={{ fontFamily: c.font }}>{c.name}</b>
          <i style={{ background: c.accent, color: c.aci }}>Book</i>
          <small>{c.look}</small>
        </div>
      ))}
    </div>
  );
  return (
    <main className="sw">
      <section className="sw-hero">
        <div className="sw-stage">{ring(cards.filter((c) => c.n % 2 === 0), "a")}{ring(cards.filter((c) => c.n % 2 === 1), "b")}{ring(cards.filter((c) => c.n % 3 === 0), "m")}</div>
        <div className="sw-copy">
          <p className="hm-k">EVERY DESIGN, LIVE</p>
          <h1>Find the look that <span>fits your business</span></h1>
          <p>Five kinds of business, six designs each, all built the same way yours will be: from Google photos, reviews, services and hours.</p>
          <div className="sw-ctas"><a className="hm-btn grad glow" href="#browse">Browse them ↓</a><a className="hm-btn line" href="/start">Get yours free</a></div>
        </div>
      </section>
      <section id="browse" className="sw-browse"><StyleBrowser biz={biz.map(({ slug, name, trade }) => ({ slug, name, trade }))} looks={TEMPLATES.map((t) => ({ id: t.id, name: t.name, mood: t.mood }))} /></section>
    </main>
  );
}
