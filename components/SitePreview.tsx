import type { Business } from "@/lib/types";
import type { Template } from "@/lib/templates";
import { isSample } from "@/lib/samples";

// A real, working website for one business in one template.
// Used inside the six phone previews on a proposal, and full-size on the live site (/s/<slug>).
// `children` is the online booking section, shown right after the services.
export default function SitePreview({ biz, t, bookHref, live, children }: { biz: Business; t: Template; bookHref?: string; live?: boolean; children?: React.ReactNode }) {
  const photo = biz.photos[0];
  const tel = "tel:" + biz.phone.replace(/[^\d+]/g, "");
  const heroBg = photo
    ? { backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.15),rgba(0,0,0,.65)), url(${photo})`, backgroundSize: "cover", backgroundPosition: "center" }
    : { background: `radial-gradient(ellipse at 85% 0%, ${t.accent}66, transparent 60%), radial-gradient(ellipse at 0% 100%, ${t.accent}26, transparent 55%), ${t.bg}` };
  const id = (s: string) => (live ? s : undefined);
  const reviews = (biz.reviews || []).filter((r) => r.text).slice(0, 6);
  const fromGoogle = !isSample(biz.slug);
  const line = `1px solid ${t.ink}22`;
  return (
    <div className="site" style={{ background: t.bg, color: t.ink }}>
      <div id={id("top")} className={`site-hero ${t.heroStyle} ${photo ? "has-photo" : ""}`} style={photo ? undefined : heroBg}>
        {photo && <div className="site-hero-img" aria-hidden="true" style={{ backgroundImage: `url(${photo})` }} />}
        <div className="site-hero-text sv-in" style={{ color: photo ? "#fff" : t.ink }}>
          {biz.rating ? <p className="site-rate">★ {biz.rating}{biz.reviewCount ? ` · ${biz.reviewCount} reviews` : ""}</p> : null}
          <p className="site-name" style={{ fontFamily: t.font }}>{biz.name}</p>
          <p className="site-tag">{biz.tagline}</p>
          <div className="site-btns">
            {bookHref && <a className="site-btn" href={bookHref} style={{ background: t.accent, color: t.accentInk }}>Book online</a>}
            <a className="site-btn" href={tel} style={bookHref ? { background: "transparent", color: "inherit", border: "1px solid currentColor" } : { background: t.accent, color: t.accentInk }}>{bookHref ? "Call us" : "Call to book"}</a>
          </div>
        </div>
      </div>

      <section id={id("services")} className="site-sec sv">
        <p className="site-kick" style={{ color: t.accent === t.bg ? t.ink : t.accent }}>Services</p>
        <ul className="site-services">
          {biz.services.map((s) => (
            <li key={s.name} style={{ borderBottom: line }}><span>{s.name}</span><b>{s.price}</b></li>
          ))}
        </ul>
      </section>

      {children}

      {biz.photos.length > 1 && (
        <section id={id("photos")} className="site-sec sv">
          <p className="site-kick" style={{ color: t.accent === t.bg ? t.ink : t.accent }}>Photos</p>
          <div className="site-strip">
            {biz.photos.slice(1, 7).map((p) => <img key={p} src={p} alt={`${biz.name} photo`} loading="lazy" />)}
          </div>
        </section>
      )}

      {reviews.length > 0 && (
        <section id={id("reviews")} className="site-sec sv">
          <p className="site-kick" style={{ color: t.accent === t.bg ? t.ink : t.accent }}>Reviews</p>
          {!fromGoogle && <p className="site-credit" style={{ margin: "0 0 8px" }}>Example reviews for this sample site.</p>}
          <div className="site-revs-view">
          <div className="site-revs" style={{ animationDuration: `${Math.max(18, reviews.length * 7)}s` }}>
            {[...reviews, ...reviews].map((r, i) => (
              <figure key={i} className="site-rev" aria-hidden={i >= reviews.length} style={{ border: line, background: t.bg }}>
                <span className="site-stars" style={{ color: t.accent === t.bg ? t.ink : t.accent }}>{"★".repeat(Math.max(1, Math.min(5, Math.round(r.stars || 5))))}</span>
                <blockquote>“{r.text.length > 220 ? r.text.slice(0, 217) + "…" : r.text}”</blockquote>
                <figcaption>{r.author}{fromGoogle ? " · Google review" : ""}</figcaption>
              </figure>
            ))}
          </div>
          </div>
        </section>
      )}

      <section id={id("visit")} className="site-foot sv" style={{ borderTop: line }}>
        <p className="site-kick" style={{ color: t.accent === t.bg ? t.ink : t.accent }}>Visit</p>
        <p><b>{biz.hours}</b></p>
        <p><a href={biz.mapsUrl} target="_blank" rel="noreferrer" style={{ color: "inherit" }}>{biz.address}</a></p>
        <p><a href={tel} style={{ color: "inherit" }}>{biz.phone}</a></p>
        {fromGoogle && (biz.photos.length > 0 || reviews.length > 0) && <p className="site-credit">Photos and reviews from Google.</p>}
        {!fromGoogle && biz.photos.length > 0 && <p className="site-credit">Example photos from Unsplash.</p>}
      </section>
    </div>
  );
}
