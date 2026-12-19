import type { Business } from "@/lib/types";
import type { Template } from "@/lib/templates";
import { isSample } from "@/lib/samples";
import BookingWidget from "./BookingWidget";
import SiteFx from "./SiteFx";
import ReviewCarousel from "./ReviewCarousel";

// A business's full website, in one of the six designs. Shown at /s/<slug>?d=<design>,
// and inside the proposal previews (which load that same page in a frame).
// Animations: hero words rise in, slow photo zoom, sections reveal on scroll (SiteFx), moving service strip, sliding reviews.
const LAYOUT: Record<string, "full" | "split" | "editorial"> = { classic: "full", clean: "editorial", bold: "full", vintage: "split", street: "editorial", calm: "split" };

// Extra effects, mixed differently per design so the six feel different.
type Fx = { serviceStrip?: boolean; slideshow?: boolean; carousel?: boolean; thanks?: boolean; linkStrip?: boolean; photoStrip?: boolean };
const FX: Record<string, Fx> = {
  classic: { slideshow: true, carousel: true, thanks: true },
  clean: { photoStrip: true, linkStrip: true, serviceStrip: true },
  bold: { slideshow: true, linkStrip: true, carousel: true },
  vintage: { carousel: true, thanks: true, photoStrip: true },
  street: { slideshow: true, thanks: true, linkStrip: true, serviceStrip: true },
  calm: { carousel: true, photoStrip: true },
};

// Light/dark surfaces for the stacked sections, and a button color that stays readable on each.
const lum = (hex: string) => { const n = parseInt(hex.replace("#", "").slice(0, 6), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function surfaces(t: Template) {
  const darkBg = lum(t.bg) < 0.2;
  const dark = darkBg ? t.bg : t.ink, light = darkBg ? t.ink : t.bg;
  const on = (bg: string, fallback: string) => contrast(t.accent, bg) >= 2.6 ? { ac: t.accent, aci: contrast(t.accentInk, t.accent) >= 3 ? t.accentInk : (lum(t.accent) > 0.4 ? dark : light) } : { ac: fallback, aci: bg };
  return { dark, light, p: on(light, dark), d: on(dark, light) };
}

export default function CustomerSite({ biz, t }: { biz: Business; t: Template }) {
  const layout = LAYOUT[t.id] || "full";
  const fx = FX[t.id] || {};
  const photos = biz.photos.filter(Boolean);
  const hero = photos[0];
  const gallery = photos.slice(1, 9);
  const tel = "tel:" + biz.phone.replace(/[^\d+]/g, "");
  const reviews = (biz.reviews || []).filter((r) => r.text).slice(0, 8);
  const sample = isSample(biz.slug);
  const words = biz.name.split(" ");
  const sf = surfaces(t);
  const vars = { "--ac0": t.accent === t.bg ? t.ink : t.accent, "--aci0": t.accent === t.bg ? t.bg : t.accentInk, "--light": sf.light, "--dark": sf.dark, "--acP": sf.p.ac, "--aciP": sf.p.aci, "--acD": sf.d.ac, "--aciD": sf.d.aci, "--bg": t.bg, "--ink": t.ink, "--ac": t.accent === t.bg ? t.ink : t.accent, "--aci": t.accent === t.bg ? t.bg : t.accentInk, "--font": t.font } as React.CSSProperties;
  const stars = (n: number) => "★".repeat(Math.max(1, Math.min(5, Math.round(n || 5))));
  const trade = biz.trade.toLowerCase();
  const links = [{ label: "Book online", href: "#book" }, { label: "Google reviews", href: biz.mapsUrl || "#reviews" }, { label: "Call us", href: tel }, { label: "Directions", href: biz.mapsUrl || "#visit" }];
  const kicker = /restaurant|cafe|kitchen|bar|grill/.test(trade) ? "On the menu" : "Services";

  return (
    <div className={`cs cs-${layout}`} style={vars}>
      <SiteFx />
      <header className="cs-nav">
        <a href="#top" className="cs-logo">{biz.name}</a>
        <nav><a href="#services">{kicker}</a>{gallery.length > 0 && <a href="#gallery">Gallery</a>}{reviews.length > 0 && <a href="#reviews">Reviews</a>}<a href="#visit">Visit</a></nav>
        <a href="#book" className="cs-btn sm">Book now</a>
      </header>

      <section id="top" className="cs-hero">
        {hero && <div className={`cs-hero-img ${fx.slideshow && photos.length >= 3 ? "show" : ""}`} aria-hidden="true">
          {(fx.slideshow && photos.length >= 3 ? [...photos, ...photos].slice(0, 4) : [hero]).map((p, i, all) => <div key={i} style={{ backgroundImage: `url(${p})`, animationDelay: all.length > 1 ? `0s, ${i * 6 - 1}s` : undefined }} />)}
        </div>}
        {!hero && <div className="cs-hero-glow" aria-hidden="true" />}
        <div className="cs-hero-in">
          {biz.rating ? <p className="cs-pill cs-up" style={{ animationDelay: ".05s" }}><span className="cs-stars">{stars(biz.rating)}</span> {biz.rating} on Google{biz.reviewCount ? ` · ${biz.reviewCount} reviews` : ""}</p> : null}
          <h1 className="cs-title">{words.map((w, i) => <span key={i} className="cs-word" style={{ animationDelay: `${0.15 + i * 0.09}s` }}>{w} </span>)}</h1>
          <p className="cs-tag cs-up" style={{ animationDelay: `${0.3 + words.length * 0.09}s` }}>{biz.tagline}</p>
          <div className="cs-ctas cs-up" style={{ animationDelay: `${0.45 + words.length * 0.09}s` }}>
            <a href="#book" className="cs-btn">Book online</a>
            <a href={tel} className="cs-btn ghost">Call {biz.phone}</a>
          </div>
        </div>
        {layout === "split" && hero && (
          <figure className="cs-float cs-up" style={{ animationDelay: "1s" }}>
            <span className="cs-stars">★★★★★</span>
            <blockquote>{reviews[0] ? `“${reviews[0].text.slice(0, 90)}${reviews[0].text.length > 90 ? "…" : ""}”` : `“The best ${trade || "place"} in ${biz.city.split(",")[0]}.”`}</blockquote>
          </figure>
        )}
        <a href="#services" className="cs-scroll" aria-label="Scroll down"><span /></a>
        <div className="cs-strip" aria-hidden="true"><div>{[0, 1, 2, 3].map((k) => <span key={k}>{biz.services.map((s) => <b key={s.name + k}>{s.name} <i>✦</i> </b>)}</span>)}</div></div>
      </section>


      <div className="cs-panel paper">
      <section id="services" className="cs-sec">
        <div className="cs-head" data-r><p className="cs-k">{kicker}</p><h2>What we do best</h2></div>
        <div className="cs-services">
          {biz.services.map((s, i) => (
            <a key={s.name} href="#book" className="cs-svc" data-r style={{ transitionDelay: `${i * 70}ms` }}>
              <span className="n">{String(i + 1).padStart(2, "0")}</span>
              <span className="nm">{s.name}</span>
              <span className="pr">{s.price}</span>
              <span className="go">Book this →</span>
            </a>
          ))}
        </div>
      </section>

      <section className="cs-stats" data-r>
        {biz.rating ? <div><b>{biz.rating}★</b><span>Google rating</span></div> : null}
        {biz.reviewCount ? <div><b>{biz.reviewCount}+</b><span>Google reviews</span></div> : null}
        <div><b>24/7</b><span>online booking</span></div>
        <div><b>30 sec</b><span>to book a time</span></div>
      </section>
      </div>

      {gallery.length > 0 && (
        <div className="cs-panel deep">
        <section id="gallery" className="cs-sec">
          <div className="cs-head" data-r><p className="cs-k">Gallery</p><h2>Take a look inside</h2></div>
          {fx.photoStrip && gallery.length >= 3 ? (
            <div className="cs-pstrip"><div>{[...gallery, ...gallery].map((p, i) => <img key={i} src={p} alt={i < gallery.length ? `${biz.name} photo ${i + 2}` : ""} aria-hidden={i >= gallery.length} loading="lazy" />)}</div></div>
          ) : (
          <div className={`cs-gallery n${Math.min(gallery.length, 6)}`}>
            {gallery.slice(0, 6).map((p, i) => <figure key={p} data-r style={{ transitionDelay: `${i * 80}ms` }}><img src={p} alt={`${biz.name} photo ${i + 2}`} loading="lazy" /></figure>)}
          </div>)}
        </section>
        </div>
      )}

      {hero && (
        <section className="cs-band" aria-hidden="true"><div style={{ backgroundImage: `url(${gallery[0] || hero})` }} /><p data-r>{biz.tagline}</p></section>
      )}

      {reviews.length > 0 && (
        <div className="cs-panel paper">
        <section id="reviews" className="cs-sec cs-revsec">
          <div className="cs-head" data-r><p className="cs-k">Reviews</p><h2>What customers say</h2>{sample && <p className="cs-note">Example reviews for this sample site.</p>}</div>
          {fx.carousel ? <ReviewCarousel reviews={reviews} bg={gallery[2] || gallery[0] || hero} google={!sample} /> :
          <div className="cs-revs"><div style={{ animationDuration: `${Math.max(24, reviews.length * 8)}s` }}>
            {[...reviews, ...reviews].map((r, i) => (
              <figure key={i} className="cs-rev" aria-hidden={i >= reviews.length}>
                <span className="cs-stars">{stars(r.stars)}</span>
                <blockquote>“{r.text.length > 240 ? r.text.slice(0, 237) + "…" : r.text}”</blockquote>
                <figcaption>{r.author}{sample ? "" : " · Google review"}</figcaption>
              </figure>
            ))}
          </div></div>}
        </section>
        </div>
      )}

      <div className="cs-panel deep">
      <section className="cs-sec cs-booksec">
        <div className="cs-bookwrap" data-r>
          {hero && <div className="cs-bookimg" style={{ backgroundImage: `url(${gallery[1] || hero})` }} aria-hidden="true" />}
          <div className="cs-bookcard"><BookingWidget slug={biz.slug} t={t} phone={biz.phone} /></div>
        </div>
      </section>
      </div>

      <div className="cs-panel paper">
      <section id="visit" className="cs-sec cs-visit">
        <div data-r>
          <p className="cs-k">Visit</p>
          <h2>Come see us</h2>
          {biz.hours.includes(" · ") && biz.hours.split(" · ").length > 3
            ? <ul className="cs-hours">{biz.hours.split(" · ").map((h) => { const [d, ...rest] = h.split(" "); return <li key={h}><b>{d}</b><span>{rest.join(" ")}</span></li>; })}</ul>
            : <p className="cs-big">{biz.hours}</p>}
          <p><a href={biz.mapsUrl} target="_blank" rel="noreferrer">{biz.address}</a></p>
          <p><a href={tel}>{biz.phone}</a></p>
          <div className="cs-ctas"><a href="#book" className="cs-btn">Book online</a><a href={biz.mapsUrl} target="_blank" rel="noreferrer" className="cs-btn ghost">Directions</a></div>
        </div>
        <div className="cs-map" data-r>
          <iframe title={`Map to ${biz.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${encodeURIComponent(biz.address)}&output=embed`} />
        </div>
      </section>
      </div>

      <div className="cs-panel deep cs-end">
      {fx.linkStrip && (
        <div className="cs-links" aria-label="Quick links"><div>{[0, 1].map((k) => <span key={k} aria-hidden={k === 1}>
          {links.map((l) => <a key={l.label + k} href={l.href} tabIndex={k ? -1 : undefined} {...(l.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>{l.label}</a>)}
        </span>)}</div></div>
      )}
      {fx.thanks && <div className="cs-thanks"><span aria-hidden="true" className="f1">✦</span><span aria-hidden="true" className="f2">❦</span><p>Thank you for visiting us!</p><span aria-hidden="true" className="f3">❦</span><span aria-hidden="true" className="f4">✦</span></div>}

      <footer className="cs-foot">
        <span className="cs-logo">{biz.name}</span>
        <span>{sample ? (photos.length ? "Example photos from Unsplash. " : "") : photos.length || reviews.length ? "Photos and reviews from Google. " : ""}© {new Date().getFullYear()} {biz.name}</span>
      </footer>
      </div>

      <div className="cs-mbar"><a href={tel}>Call</a><a href="#book" className="b">Book now</a></div>
    </div>
  );
}
