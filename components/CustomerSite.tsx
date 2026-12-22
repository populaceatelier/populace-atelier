import type { Business } from "@/lib/types";
import type { Template } from "@/lib/templates";
import { isSample } from "@/lib/samples";
import { withPrices, hasEstimates } from "@/lib/servicePrices";
import { blueprintFor, category, type Blueprint } from "@/lib/blueprints";
import BookingWidget from "./BookingWidget";
import { groupServices, svcId } from "@/lib/serviceGroups";
import SiteFx from "./SiteFx";
import ReviewCarousel from "./ReviewCarousel";

// A business's full website, in one of the six designs. Shown at /s/<slug>?d=<design>,
// and inside the proposal previews (which load that same page in a frame).
// The layout comes from lib/blueprints.ts: each design picks different pieces depending on the type of business.

const lum = (hex: string) => { const n = parseInt(hex.replace("#", "").slice(0, 6), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function surfaces(t: Template) {
  const darkBg = lum(t.bg) < 0.2;
  const dark = darkBg ? t.bg : t.ink, light = darkBg ? t.ink : t.bg;
  const on = (bg: string, fallback: string) => contrast(t.accent, bg) >= 2.6 ? { ac: t.accent, aci: contrast(t.accentInk, t.accent) >= 3 ? t.accentInk : (lum(t.accent) > 0.4 ? dark : light) } : { ac: fallback, aci: bg };
  return { dark, light, p: on(light, dark), d: on(dark, light) };
}
const HERO_CLASS: Record<Blueprint["hero"], string> = { full: "cs-full", split: "cs-split", editorial: "cs-editorial", poster: "cs-poster", collage: "cs-collage", arch: "cs-arch" };

// How content comes in as you scroll, different per design.
const REVEAL: Record<string, string> = { classic: "blur", clean: "wipe", bold: "skew", vintage: "drop", street: "mask", calm: "soft" };
export type SitePage = "home" | "services" | "gallery" | "reviews" | "book";
// Bigger photo for the top of the page (sharper on large screens).
const hi = (u?: string) => !u ? u : u.includes("images.unsplash.com") ? u.replace(/w=\d+/, "w=2000") : u.startsWith("/api/photo") ? u + "&w=1600" : u;

export default function CustomerSite({ biz: raw, t: t0, page = "home", base = `/s/${raw.slug}`, qs = "" }: { biz: Business; t: Template; page?: SitePage; base?: string; qs?: string }) {
  // "Made for you" designs borrow one of the six layouts: style everything by that layout.
  const t: Template = { ...t0, id: t0.layout || t0.id };
  const biz = { ...raw, services: withPrices(raw.services) }; // blank prices get a typical "From $X" (marked est)
  const est = hasEstimates(biz.services);
  const P = (p: SitePage) => `${base}${p === "home" ? "" : "/" + p}${qs}`;
  const home = page === "home";
  const book = P("book");
  const bookFor = (svc: string) => `${book}${book.includes("?") ? "&" : "?"}service=${encodeURIComponent(svc)}`;
  const cat = category(biz.trade, biz.name);
  // Example businesses keep their fixed layouts; real businesses get their own mix.
  const bp = blueprintFor(t.id, cat, isSample(biz.slug) ? "" : biz.slug);
  const photos = biz.photos.filter(Boolean);
  const hero = hi(photos[0]);
  const gallery = photos.slice(1, 9);
  const pic = (i: number) => photos.length ? photos[i % photos.length] : undefined;
  const hpic = (i: number) => hi(pic(i));
  const tel = "tel:" + biz.phone.replace(/[^\d+]/g, "");
  const reviews = (biz.reviews || []).filter((r) => r.text).slice(0, 8);
  const sample = isSample(biz.slug);
  const words = biz.name.split(" ");
  const sf = surfaces(t);
  const vars = { "--ac0": t.accent === t.bg ? t.ink : t.accent, "--aci0": t.accent === t.bg ? t.bg : t.accentInk, "--light": sf.light, "--dark": sf.dark, "--acP": sf.p.ac, "--aciP": sf.p.aci, "--acD": sf.d.ac, "--aciD": sf.d.aci, "--bg": t.bg, "--ink": t.ink, "--ac": t.accent === t.bg ? t.ink : t.accent, "--aci": t.accent === t.bg ? t.bg : t.accentInk, "--font": t.font, "--body": t.body || "Manrope, Arial, sans-serif" } as React.CSSProperties;
  const stars = (n: number) => "★".repeat(Math.max(1, Math.min(5, Math.round(n || 5))));
  const city = biz.city.split(",")[0];
  const links = [{ label: "Book online", href: book }, { label: "Google reviews", href: biz.mapsUrl || "#reviews" }, { label: "Call us", href: tel }, { label: "Directions", href: biz.mapsUrl || "#visit" }];
  const kicker = cat === "food" ? "On the menu" : "Services";
  const slideshow = bp.slideshow && photos.length >= 3;
  // Short FAQ built only from facts we have (services, prices, hours, address), nothing invented.
  const priced = biz.services.filter((s) => s.price).slice(0, 4);
  const faqs = [
    { q: cat === "food" ? "Can I reserve a table online?" : "How do I book?", a: cat === "food" ? `Yes. Use Reservations on this site any time, day or night, or call ${biz.phone}.` : `Book online any time, day or night, on our Book page. Or call ${biz.phone}. Our phone is answered 24/7.` },
    ...(priced.length ? [{ q: cat === "food" ? "What's on the menu?" : "How much do services cost?", a: (est ? "Typical starting prices: " : "") + priced.map((s) => `${s.name}: ${s.price}`).join(" · ") + (biz.services.length > priced.length ? ". See all prices on our Services page." : ".") }] : []),
    ...(biz.hours ? [{ q: "What are your hours?", a: biz.hours }] : []),
    ...(biz.address ? [{ q: "Where are you located?", a: `${biz.address}. Tap Directions below for a map.` }] : []),
    { q: "Can I change or cancel my booking?", a: `Yes. Call or text ${biz.phone} and we'll take care of it.` },
  ];

  const kinetic = t.id === "bold" || t.id === "street";
  let li = 0;
  const title = kinetic
    ? <h1 className="cs-title cs-kinetic" aria-label={biz.name}>{words.map((w, i) => <span key={i} className="cs-kw" aria-hidden="true">{w.split("").map((c, j) => <span key={j} className="cs-ch" style={{ animationDelay: `${0.12 + (li++) * 0.045}s` }}>{c}</span>)}{" "}</span>)}</h1>
    : <h1 className="cs-title">{words.map((w, i) => <span key={i} className="cs-word" style={{ animationDelay: `${0.15 + i * 0.09}s` }}>{w} </span>)}</h1>;
  const pill = biz.rating ? <p className="cs-pill cs-up" style={{ animationDelay: ".05s" }}><span className="cs-stars">{stars(biz.rating)}</span> {biz.rating} on Google{biz.reviewCount ? ` · ${biz.reviewCount} reviews` : ""}</p> : null;
  const tagline = <p className="cs-tag cs-up" style={{ animationDelay: `${0.3 + words.length * 0.09}s` }}>{biz.tagline}</p>;
  const ctas = <div className="cs-ctas cs-up" style={{ animationDelay: `${0.45 + words.length * 0.09}s` }}><a href={book} className="cs-btn">{cat === "food" ? "Reserve a table" : "Book online"}</a><a href={tel} className="cs-btn ghost">Call {biz.phone}</a></div>;
  const badge = biz.rating ? (
    <div className="cs-badge" aria-hidden="true"><svg viewBox="0 0 100 100"><defs><path id="cs-circ" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" /></defs>
      <text><textPath href="#cs-circ">★ {biz.rating} ON GOOGLE ★ {biz.reviewCount || ""} REVIEWS ★ </textPath></text></svg><b>{biz.rating}</b></div>
  ) : null;
  const strip = bp.serviceStrip ? <div className="cs-strip" aria-hidden="true"><div>{[0, 1, 2, 3].map((k) => <span key={k}>{biz.services.map((s) => <b key={s.name + k}>{s.name} <i>✦</i> </b>)}</span>)}</div></div> : null;

  // ---------- top of the page ----------
  const heroEl = (() => {
    if (bp.hero === "poster") return (
      <section id="top" className="cs-hero">
        <div className="cs-poster-name">{title}</div>
        <div className="cs-poster-row">
          <div className="cs-hero-in">{pill}{tagline}{ctas}</div>
          {hero && <div className="cs-poster-pics" data-par="0.06">{[0, 1, 2].map((i) => <div key={i} className="cs-up" style={{ backgroundImage: `url(${hpic(i)})`, animationDelay: `${0.4 + i * 0.15}s` }} />)}</div>}
          {badge}
        </div>
        {strip}
      </section>
    );
    if (bp.hero === "collage") return (
      <section id="top" className="cs-hero">
        <div className="cs-hero-in">{pill}{title}{tagline}{ctas}</div>
        <div className="cs-mosaic" aria-hidden="true" data-par="0.08">
          {hero ? [0, 1, 2].map((i) => <div key={i} className={`m${i} cs-up`} style={{ backgroundImage: `url(${hpic(i)})`, animationDelay: `${0.3 + i * 0.2}s` }} />) : <div className="m0 cs-hero-glow" />}
        </div>
        {strip}
      </section>
    );
    if (bp.hero === "arch") return (
      <section id="top" className="cs-hero">
        <div className="cs-hero-in">{pill}{title}{tagline}{ctas}</div>
        {hero && <div className="cs-archpic cs-up" style={{ animationDelay: ".5s" }}><div style={{ backgroundImage: `url(${hero})` }} /></div>}
        {badge}
        {strip}
      </section>
    );
    // full / split / editorial (Luxe, Minimal, and split for Warm)
    return (
      <section id="top" className="cs-hero">
        {hero && <div className={`cs-hero-img ${slideshow ? "show" : ""}`} aria-hidden="true">
          {(slideshow ? [...photos, ...photos].slice(0, 4).map(hi) : [hero]).map((p, i, all) => <div key={i} style={{ backgroundImage: `url(${p})`, animationDelay: all.length > 1 ? `0s, ${i * 6 - 1}s` : undefined }} />)}
        </div>}
        {!hero && <div className="cs-hero-glow" aria-hidden="true" />}
        <div className="cs-hero-in">{pill}{title}{tagline}{ctas}</div>
        {bp.hero === "split" && hero && (
          <figure className="cs-float cs-up" style={{ animationDelay: "1s" }}>
            <span className="cs-stars">★★★★★</span>
            <blockquote>{reviews[0] ? `“${reviews[0].text.slice(0, 90)}${reviews[0].text.length > 90 ? "…" : ""}”` : `“The best ${biz.trade.toLowerCase() || "place"} in ${city}.”`}</blockquote>
          </figure>
        )}
        <a href="#services" className="cs-scroll" aria-label="Scroll down"><span /></a>
        {strip}
      </section>
    );
  })();

  // ---------- sections ----------
  const svcHref = (name: string) => home ? `${P("services")}#${svcId(name)}` : bookFor(name);
  const items = (list: typeof biz.services, off = 0) => {
    const go = home ? "See more" : "Book this";
    return bp.services === "menu" ? (
      <div className="cs-menu">{list.map((s, k) => { return (
        <a key={s.name} id={home ? undefined : svcId(s.name)} href={svcHref(s.name)} className="cs-mi" data-r style={{ transitionDelay: `${k * 60}ms` }}><span className="nm">{s.name}</span><span className="dots" /><span className="pr">{s.price || "Ask"}</span></a>
      ); })}</div>
    ) : bp.services === "list" ? (
      <div className="cs-list">{list.map((s, k) => { const i = k + off; return (
        <a key={s.name} id={home ? undefined : svcId(s.name)} href={svcHref(s.name)} className="cs-li" data-r style={{ transitionDelay: `${k * 60}ms` }}>
          <span className="n">{String(i + 1).padStart(2, "0")}</span><span className="nm">{s.name}</span><span className="pr">{s.price}</span><span className="go">{home ? "More " : "Book "}</span>
          {pic(i + 1) && <span className="peek" style={{ backgroundImage: `url(${pic(i + 1)})` }} aria-hidden="true" />}
        </a>
      ); })}</div>
    ) : bp.services === "tiles" ? (
      <div className="cs-tiles">{list.map((s, k) => { const i = k + off; return (
        <a key={s.name} id={home ? undefined : svcId(s.name)} href={svcHref(s.name)} className={`cs-tile ${i % 3 === 0 ? "hot" : ""}`} data-r style={{ transitionDelay: `${k * 70}ms` }}>
          <span className="n">{String(i + 1).padStart(2, "0")}</span><span className="nm">{s.name}</span><span className="pr">{s.price}</span><span className="arr">↗</span>
        </a>
      ); })}</div>
    ) : (
      <div className="cs-services">{list.map((s, k) => { const i = k + off; return (
        <a key={s.name} id={home ? undefined : svcId(s.name)} href={svcHref(s.name)} className="cs-svc" data-r style={{ transitionDelay: `${k * 70}ms` }}>
          <span className="n">{String(i + 1).padStart(2, "0")}</span><span className="nm">{s.name}</span><span className="pr">{s.price}</span><span className="go">{go}</span>
        </a>
      ); })}</div>
    );
  };
  const groups = groupServices(biz.services, cat);
  // On home, a service sends you to its spot on the Services page; on the Services page, it books that service.
  const services = home ? (
    <section id="services" className="cs-sec">
      <div className="cs-head" data-r><p className="cs-k">{kicker}</p><h2>{cat === "food" ? "What we're serving" : "What we do best"}</h2>{est && <p className="cs-note">Typical starting prices for the area. {biz.name} sets their own prices.</p>}</div>
      {groups.length > 1 && <div className="cs-cats" data-r>{groups.map((g) => <a key={g.id} href={`${P("services")}#${g.id}`}>{g.title} <i>{g.items.length}</i></a>)}</div>}
      {items(biz.services.slice(0, 6))}
      <p className="cs-more" data-r><a href={P("services")}>See all {cat === "food" ? "menu items" : "services"}{biz.services.length > 6 ? ` (${biz.services.length})` : ""}</a></p>
    </section>
  ) : (
    <section id="services" className="cs-sec">
      {groups.length > 1 && <nav className="cs-cats sticky" aria-label="Categories">{groups.map((g) => <a key={g.id} href={`#${g.id}`}>{g.title}</a>)}</nav>}
      {groups.map((g, gi) => (
        <div key={g.id} id={g.id} className="cs-group">
          {g.title && <div className="cs-grouphead" data-r><h2>{g.title}</h2><span>{g.items.length} {g.items.length === 1 ? "option" : "options"}</span></div>}
          {items(g.items, groups.slice(0, gi).reduce((n, x) => n + x.items.length, 0))}
        </div>
      ))}
      <p className="cs-more" data-r><a href={book}>{cat === "food" ? "Reserve a table" : "Book online"}</a></p>
    </section>
  );

  const stats = bp.stats ? (
    <section className="cs-stats" data-r>
      {biz.rating ? <div><b><span data-count={biz.rating} data-dec="1">{biz.rating}</span>★</b><span>Google rating</span></div> : null}
      {biz.reviewCount ? <div><b><span data-count={biz.reviewCount}>{biz.reviewCount}</span>+</b><span>Google reviews</span></div> : null}
      <div><b>24/7</b><span>online booking</span></div>
      <div><b>30 sec</b><span>to book a time</span></div>
    </section>
  ) : null;

  const story = bp.story ? (
    <section className="cs-sec cs-story">
      <div data-r>
        <p className="cs-k">About us</p>
        <h2>{cat === "food" ? `Made fresh in ${city}.` : `Your ${biz.trade.toLowerCase() || "neighborhood spot"} in ${city}.`}</h2>
        <p className="cs-storytxt">{biz.tagline} {biz.rating && biz.reviewCount ? `${biz.reviewCount.toLocaleString()} customers have rated us ${biz.rating} stars on Google.` : ""} Book online any time, or give us a call. We&apos;d love to see you.</p>
        <a href={book} className="cs-btn">{cat === "food" ? "Reserve a table" : "Book a visit"}</a>
      </div>
      {pic(2) && <div className="cs-storypic" data-par="-0.05" data-r style={{ backgroundImage: `url(${pic(2)})` }} aria-hidden="true" />}
    </section>
  ) : null;

  const galleryEl = gallery.length > 0 && bp.gallery !== "none" ? (
    <section id="gallery" className="cs-sec">
      <div className="cs-head" data-r><p className="cs-k">Gallery</p><h2>Take a look inside</h2></div>
      {bp.gallery === "strip" && gallery.length >= 3 ? (
        <div className="cs-pstrip"><div>{[...gallery, ...gallery].map((p, i) => <img key={i} src={p} alt={i < gallery.length ? `${biz.name} photo ${i + 2}` : ""} aria-hidden={i >= gallery.length} loading="lazy" />)}</div></div>
      ) : bp.gallery === "polaroid" ? (
        <div className="cs-polaroids">{gallery.slice(0, 6).map((p, i) => <figure key={p} data-r style={{ transitionDelay: `${i * 90}ms`, ["--r" as string]: `${[-6, 4, -3, 7, -5, 3][i]}deg` }}><img src={p} alt={`${biz.name} photo ${i + 2}`} loading="lazy" /></figure>)}</div>
      ) : (
        <div className={`cs-gallery n${Math.min(gallery.length, 6)}`}>{gallery.slice(0, 6).map((p, i) => <figure key={p} data-r style={{ transitionDelay: `${i * 80}ms` }}><img src={p} alt={`${biz.name} photo ${i + 2}`} loading="lazy" /></figure>)}</div>
      )}
      {home && <p className="cs-more" data-r><a href={P("gallery")}>See all photos</a></p>}
    </section>
  ) : null;

  const band = bp.band && hero ? <section className="cs-band" aria-hidden="true"><div style={{ backgroundImage: `url(${gallery[0] || hero})` }} /><p data-r>{biz.tagline}</p></section> : null;

  const reviewsEl = reviews.length > 0 ? (
    <section id="reviews" className="cs-sec cs-revsec">
      <div className="cs-head" data-r><p className="cs-k">Reviews</p><h2>What customers say</h2>{sample && <p className="cs-note">Example reviews for this sample site.</p>}</div>
      {bp.reviews === "carousel" ? <ReviewCarousel reviews={reviews} bg={gallery[2] || gallery[0] || hero} google={!sample} />
        : bp.reviews === "quote" ? (
          <div className="cs-quotes" data-r style={{ ["--n" as string]: Math.min(reviews.length, 4) }}>
            {reviews.slice(0, 4).map((r, i) => (
              <figure key={i} className="cs-quote" style={{ animationDelay: `${i * 6}s`, animationDuration: `${Math.min(reviews.length, 4) * 6}s` }}>
                <span className="cs-stars">{stars(r.stars)}</span>
                <blockquote>“{r.text.length > 200 ? r.text.slice(0, 197) + "…" : r.text}”</blockquote>
                <figcaption>{r.author}{sample ? "" : " · Google review"}</figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="cs-revs"><div style={{ animationDuration: `${Math.max(24, reviews.length * 8)}s` }}>
            {[...reviews, ...reviews].map((r, i) => (
              <figure key={i} className="cs-rev" aria-hidden={i >= reviews.length}>
                <span className="cs-stars">{stars(r.stars)}</span>
                <blockquote>“{r.text.length > 240 ? r.text.slice(0, 237) + "…" : r.text}”</blockquote>
                <figcaption>{r.author}{sample ? "" : " · Google review"}</figcaption>
              </figure>
            ))}
          </div></div>
        )}
      {home && <p className="cs-more" data-r><a href={P("reviews")}>Read more reviews</a>{!sample && biz.mapsUrl && <> <a href={biz.mapsUrl} target="_blank" rel="noreferrer">All reviews on Google ↗</a></>}</p>}
    </section>
  ) : null;

  const booking = home ? (
    <section className={`cs-sec cs-booksec ${bp.booking === "center" ? "center" : ""}`}>
      <div className="cs-bookwrap teaser" data-r>
        {bp.booking === "side" && hero && <div className="cs-bookimg" style={{ backgroundImage: `url(${gallery[1] || hero})` }} aria-hidden="true" />}
        <div className="cs-bookcard cs-bookteaser">
          <p className="cs-k">{cat === "food" ? "Reservations" : "Book online"}</p>
          <h2>{cat === "food" ? "Save your table in 30 seconds." : "Pick a time in 30 seconds."}</h2>
          <p>{cat === "food" ? "Choose your night and party size. No phone tag." : "See open times, choose what you need, and you're booked. No phone tag."}</p>
          <a href={book} className="cs-btn">{cat === "food" ? "Reserve a table" : "See open times"}</a>
        </div>
      </div>
    </section>
  ) : (
    <section className={`cs-sec cs-booksec ${bp.booking === "center" ? "center" : ""}`}>
      <div className="cs-bookwrap full" data-r>
        <div className="cs-bookcard"><BookingWidget slug={biz.slug} t={t} phone={biz.phone} /></div>
      </div>
    </section>
  );
  const bookCta = (
    <section className="cs-sec cs-bookcta"><div data-r><h2>{cat === "food" ? "Hungry yet?" : "Ready when you are."}</h2><a href={book} className="cs-btn">{cat === "food" ? "Reserve a table" : "Book online "}</a></div></section>
  );

  // Sub-pages: a short page header, the full section, then booking.
  const titles: Record<SitePage, [string, string]> = { home: ["", ""], services: [cat === "food" ? "Our menu" : "All services", cat === "food" ? "Everything we serve." : "Everything we offer, with prices."], gallery: ["Gallery", `A look inside ${biz.name}.`], book: [cat === "food" ? "Reservations" : "Book online", cat === "food" ? "Pick a night and party size." : "Pick a service and a time that works for you."], reviews: ["Reviews", biz.rating && biz.reviewCount ? `Rated ${biz.rating}★ by ${biz.reviewCount.toLocaleString()} customers on Google.` : "What our customers say."] };
  const pageHead = (
    <section id="top" className="cs-pagehead">
      {hero && <div className="cs-pagehead-img" style={{ backgroundImage: `url(${hero})` }} aria-hidden="true" />}
      <div className="cs-pagehead-in">
        <p className="cs-crumbs"><a href={P("home")}>Home</a> / {titles[page][0]}</p>
        <h1 className="cs-title">{titles[page][0]}</h1>
        <p className="cs-tag cs-up">{titles[page][1]}</p>
      </div>
    </section>
  );
  const galleryAll = (
    <section id="gallery" className="cs-sec">
      <div className="cs-allphotos">{photos.map((p, i) => <figure key={p} data-r style={{ transitionDelay: `${(i % 6) * 70}ms` }}><img src={p} alt={`${biz.name} photo ${i + 1}`} loading="lazy" /></figure>)}</div>
      {sample && <p className="cs-note" style={{ textAlign: "center", marginTop: 18 }}>Example photos from Unsplash.</p>}
    </section>
  );
  const reviewsAll = (
    <section id="reviews" className="cs-sec">
      {biz.rating ? <div className="cs-revsum" data-r><b>{biz.rating}</b><span className="cs-stars">{stars(biz.rating)}</span><span>{biz.reviewCount ? `${biz.reviewCount.toLocaleString()} reviews on Google` : "on Google"}</span>{biz.mapsUrl && <a className="cs-btn ghost sm" href={biz.mapsUrl} target="_blank" rel="noreferrer">See them on Google</a>}</div> : null}
      {sample && <p className="cs-note" style={{ textAlign: "center" }}>Example reviews for this sample site.</p>}
      <div className="cs-revgrid">{(biz.reviews || []).filter((r) => r.text).map((r, i) => (
        <figure key={i} className="cs-rev" data-r style={{ transitionDelay: `${(i % 6) * 60}ms` }}>
          <span className="cs-stars">{stars(r.stars)}</span><blockquote>“{r.text}”</blockquote><figcaption>{r.author}{sample ? "" : " · Google review"}</figcaption>
        </figure>
      ))}</div>
      {biz.mapsUrl && <p className="cs-more" data-r><a className="cs-btn" href={biz.mapsUrl} target="_blank" rel="noreferrer">More reviews on Google ↗</a></p>}
    </section>
  );

  const blocks: Record<Blueprint["order"][number] | "galleryAll" | "reviewsAll" | "bookCta", React.ReactNode> = { services, stats, story, gallery: galleryEl, band, reviews: reviewsEl, booking, galleryAll, reviewsAll, bookCta };
  const order: (keyof typeof blocks)[] = home ? bp.order : page === "services" ? ["services"] : page === "gallery" ? ["galleryAll", "bookCta"] : page === "book" ? ["booking"] : ["reviewsAll", "bookCta"];
  // Group into stacked panels, alternating shade. Stats sit inside the panel before them; the photo band stands alone.
  const panels: React.ReactNode[] = [];
  let cur: React.ReactNode[] = []; let shade = 0;
  const flush = () => { if (cur.length) { panels.push(<div key={panels.length} className={`cs-panel ${shade++ % 2 ? "deep" : "paper"}`}>{cur}</div>); cur = []; } };
  order.forEach((k, i) => {
    const el = blocks[k]; if (!el) return;
    if (k === "band") { flush(); panels.push(<div key={`b${i}`}>{el}</div>); return; }
    if (k === "stats") { cur.push(<div key={k}>{el}</div>); return; }
    flush(); cur.push(<div key={k}>{el}</div>);
  });
  flush();

  return (
    <div className={`cs t-${t.id} ${HERO_CLASS[bp.hero]} cs-nav-${bp.nav} fx-${REVEAL[t.id] || "fade"}${t0.tailored ? ` mine dc-${t0.decor || "none"}` : ""}`} style={vars}>
      {t0.fontUrl && <link rel="stylesheet" href={t0.fontUrl} />}
      {t.id === "vintage" && home && <a href={book} className="cs-orb" aria-label={cat === "food" ? "Reserve a table" : "Book online"}><span>{cat === "food" ? "Reserve" : "Book"}</span></a>}
      <div className="cs-progress" aria-hidden="true" />
      <SiteFx />
      <header className="cs-nav">
        {bp.nav === "center" ? <>
          <nav className="l"><a href={P("services")}>{kicker}</a>{gallery.length > 0 && <a href={P("gallery")}>Gallery</a>}</nav>
          <a href={P("home")} className="cs-logo">{t0.logo && <img className="cs-brandlogo" src={t0.logo} alt="" referrerPolicy="no-referrer" />}{biz.name}</a>
          <nav className="r">{reviews.length > 0 && <a href={P("reviews")}>Reviews</a>}<a href="#visit">Visit</a><a href={book} className={`cs-btn sm ${page === "book" ? "on" : ""}`}>Book now</a></nav>
        </> : <>
          <a href={P("home")} className="cs-logo">{t0.logo && <img className="cs-brandlogo" src={t0.logo} alt="" referrerPolicy="no-referrer" />}{biz.name}</a>
          <nav><a href={P("services")} className={page === "services" ? "on" : ""}>{kicker}</a>{gallery.length > 0 && <a href={P("gallery")} className={page === "gallery" ? "on" : ""}>Gallery</a>}{reviews.length > 0 && <a href={P("reviews")} className={page === "reviews" ? "on" : ""}>Reviews</a>}<a href="#visit">Visit</a></nav>
          <a href={book} className={`cs-btn sm ${page === "book" ? "on" : ""}`}>Book now</a>
        </>}
      </header>

      {home ? heroEl : pageHead}
      {panels}

      {(home || page === "services") && <div className={`cs-panel ${shade++ % 2 ? "deep" : "paper"}`}>
      <section id="faq" className="cs-sec cs-faq">
        <div className="cs-head" data-r><p className="cs-k">Good to know</p><h2>Questions, answered</h2></div>
        <div className="cs-faqs" data-r>{faqs.map((f, i) => <details key={i} className="cs-fq"><summary>{f.q}<i aria-hidden="true">+</i></summary><p>{f.a}</p></details>)}</div>
      </section>
      </div>}

      <div className={`cs-panel ${shade++ % 2 ? "deep" : "paper"}`}>
      <section id="visit" className="cs-sec cs-visit">
        <div data-r>
          <p className="cs-k">Visit</p>
          <h2>Come see us</h2>
          {biz.hours.includes(" · ") && biz.hours.split(" · ").length > 3
            ? <ul className="cs-hours">{biz.hours.split(" · ").map((h) => { const [d, ...rest] = h.split(" "); return <li key={h}><b>{d}</b><span>{rest.join(" ")}</span></li>; })}</ul>
            : <p className="cs-big">{biz.hours}</p>}
          <p className="cs-copyrow"><a href={biz.mapsUrl} target="_blank" rel="noreferrer">{biz.address}</a><button type="button" className="cs-copy" data-copy={biz.address} aria-label="Copy address">Copy</button></p>
          <p className="cs-copyrow"><a href={tel}>{biz.phone}</a><button type="button" className="cs-copy" data-copy={biz.phone} aria-label="Copy phone number">Copy</button></p>
          <div className="cs-ctas"><a href={book} className="cs-btn">{cat === "food" ? "Reserve" : "Book online"}</a><a href={biz.mapsUrl} target="_blank" rel="noreferrer" className="cs-btn ghost">Directions</a></div>
        </div>
        <div className={`cs-map ${["classic", "bold", "street"].includes(t.id) && !/^(#F|#E)/i.test(t.bg) ? "dark" : ""}`} data-r>
          <iframe title={`Map to ${biz.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${encodeURIComponent(biz.address)}&output=embed`} />
        </div>
      </section>
      </div>

      <div className={`cs-panel ${shade % 2 ? "deep" : "paper"} cs-end`}>
      {bp.linkStrip && (
        <div className="cs-links" aria-label="Quick links"><div>{[0, 1].map((k) => <span key={k} aria-hidden={k === 1}>
          {links.map((l) => <a key={l.label + k} href={l.href} tabIndex={k ? -1 : undefined} {...(l.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>{l.label}</a>)}
        </span>)}</div></div>
      )}
      {bp.thanks && <div className="cs-thanks"><span aria-hidden="true" className="f1">✦</span><span aria-hidden="true" className="f2">❦</span><p>Thank you for visiting us!</p><span aria-hidden="true" className="f3">❦</span><span aria-hidden="true" className="f4">✦</span></div>}
      <footer className="cs-foot">
        <span className="cs-logo">{biz.name}</span>
        <span>{sample ? (photos.length ? "Example photos from Unsplash. " : "") : photos.length || reviews.length ? "Photos and reviews from Google. " : ""}© {new Date().getFullYear()} {biz.name}</span>
      </footer>
      </div>

      <div className="cs-mbar"><a href={tel}>Call</a><a href={book} className="b">{cat === "food" ? "Reserve" : "Book now"}</a></div>
    </div>
  );
}
