import type { Business } from "@/lib/types";
import type { Template } from "@/lib/templates";

// A real, working mini website for one business in one template.
// Call, map and booking buttons all work.
export default function SitePreview({ biz, t, bookHref }: { biz: Business; t: Template; bookHref?: string }) {
  const photo = biz.photos[0];
  const tel = "tel:" + biz.phone.replace(/[^\d+]/g, "");
  const heroBg = photo
    ? { backgroundImage: `linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.35)), url(${photo})`, backgroundSize: "cover", backgroundPosition: "center" }
    : { background: `linear-gradient(160deg, ${t.accent}, ${t.bg})` };
  return (
    <div className="site" style={{ background: t.bg, color: t.ink }}>
      <div className={`site-hero ${t.heroStyle}`} style={heroBg}>
        <div className="site-hero-text" style={{ color: photo || t.heroStyle === "photo-full" ? "#fff" : t.ink }}>
          <p className="site-name" style={{ fontFamily: t.font }}>{biz.name}</p>
          <p className="site-tag">{biz.tagline}</p>
          <div className="site-btns">
            {bookHref && <a className="site-btn" href={bookHref} style={{ background: t.accent, color: t.accentInk }}>Book online</a>}
            <a className="site-btn" href={tel} style={bookHref ? { background: "transparent", color: "inherit", border: "1px solid currentColor" } : { background: t.accent, color: t.accentInk }}>{bookHref ? "Call us" : "Call to book"}</a>
          </div>
        </div>
      </div>
      <ul className="site-services">
        {biz.services.map((s) => (
          <li key={s.name}><span>{s.name}</span><b>{s.price}</b></li>
        ))}
      </ul>
      {biz.photos.length > 1 && (
        <div className="site-strip">
          {biz.photos.slice(1, 4).map((p) => <img key={p} src={p} alt={`${biz.name} photo`} />)}
        </div>
      )}
      <div className="site-foot">
        {biz.rating ? <p>★ {biz.rating} on Google{biz.reviewCount ? ` (${biz.reviewCount} reviews)` : ""}</p> : null}
        <p>{biz.hours}</p>
        <p><a href={biz.mapsUrl} target="_blank" rel="noreferrer" style={{ color: "inherit" }}>{biz.address}</a></p>
      </div>
    </div>
  );
}
