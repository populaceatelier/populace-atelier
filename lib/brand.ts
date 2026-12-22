// Reads a business's own branding from its website: main colors, logo and font.
// Used to build the "made for you" designs (lib/tailor.ts). Nothing is invented: if the site
// can't be read, the designs fall back to looks made for that kind of business.

export type Brand = { colors: string[]; logo?: string; font?: string; from: string };

const UA = { "User-Agent": "Mozilla/5.0 (compatible; PopulaceAtelierBot/1.0; +https://populaceatelier.com)" };
async function get(url: string, ms = 3500): Promise<string> {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, redirect: "follow", headers: UA });
    if (!r.ok) return "";
    return (await r.text()).slice(0, 600_000);
  } catch { return ""; } finally { clearTimeout(t); }
}

const hex2rgb = (h: string) => { let x = h.replace("#", ""); if (x.length === 3) x = x.split("").map((c) => c + c).join(""); const n = parseInt(x.slice(0, 6), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const rgb2hex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
export function hsl(h: string) {
  const [r, g, b] = hex2rgb(h).map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  const d = mx - mn; const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let hue = 0; if (d) hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (hue * 60 + 360) % 360, s, l };
}
const dist = (a: string, b: string) => { const x = hex2rgb(a), y = hex2rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

// Known "not your brand" colors: WordPress/Elementor/Bootstrap defaults, social icons, link blue.
const DEFAULTS = ["#0073AA", "#007BFF", "#0D6EFD", "#6EC1E4", "#54595F", "#7A7A7A", "#61CE70", "#4054B2", "#23A455", "#3B5998", "#1877F2", "#25D366", "#1DA1F2", "#E4405F", "#FF0000", "#0000FF", "#0000EE", "#551A8B", "#CF2E2E", "#FF6900", "#FCB900", "#7BDCB5", "#00D084", "#8ED1FC", "#0693E3", "#ABB8C3", "#EB144C", "#F78DA7", "#9B51E0", "#2271B1", "#135E96", "#4285F4", "#34A853", "#FBBC05", "#EA4335"];

function colorsIn(css: string, weight: number, score: Map<string, number>) {
  const add = (h: string, w: number) => {
    const c = h.length === 4 ? "#" + h.slice(1).split("").map((x) => x + x).join("") : h.slice(0, 7);
    const up = c.toUpperCase(); const { s, l } = hsl(up);
    if (s < 0.22 || l < 0.12 || l > 0.9 || DEFAULTS.includes(up)) return; // grays, near-black/white, platform defaults
    score.set(up, (score.get(up) || 0) + w);
  };
  for (const m of css.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) add("#" + m[1], weight);
  for (const m of css.matchAll(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/gi)) add(rgb2hex(+m[1], +m[2], +m[3]), weight);
  // Theme colors that site builders name as the brand get extra weight.
  for (const m of css.matchAll(/--(?:e-global-color-(?:primary|secondary|accent)|primary|brand|accent|theme-color|main-color|wp--preset--color--(?:primary|secondary|accent))[\w-]*\s*:\s*(#[0-9a-f]{3,6}\b|rgba?\([^)]+\))/gi)) colorsIn(m[1], weight * 6, score);
}

// Pick up to 3 distinct brand colors, most-used first.
function topColors(score: Map<string, number>) {
  const list = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const out: string[] = [];
  for (const c of list) { if (out.every((o) => dist(o, c) > 70)) out.push(c); if (out.length === 3) break; }
  return out;
}

const KNOWN_FONTS = ["Fredoka", "Fredoka One", "Poppins", "Montserrat", "Raleway", "Lato", "Open Sans", "Roboto", "Nunito", "Quicksand", "Playfair Display", "Lora", "Merriweather", "Oswald", "Bebas Neue", "Josefin Sans", "Dancing Script", "Pacifico", "Great Vibes", "Abril Fatface", "Cormorant Garamond", "Libre Baskerville", "DM Serif Display", "Comfortaa", "Baloo 2", "Righteous", "Archivo Black", "Anton", "Italiana", "Cinzel", "Marcellus", "Prata", "Rubik", "Work Sans", "Mulish", "Barlow", "Kanit", "Outfit", "Urbanist", "Sora", "Lexend", "Satisfy", "Amatic SC", "Caveat", "Permanent Marker", "Bangers", "Luckiest Guy", "Chewy", "Lilita One", "Titan One"];
const PLAIN = /^(open sans|roboto|lato|arial|helvetica|inter|system-ui|sans-serif|serif|mulish|work sans)$/i;

function fontIn(html: string): string | undefined {
  const fams = new Map<string, number>();
  for (const m of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'\s>]+)/gi))
    for (const f of decodeURIComponent(m[1].replace(/&amp;/g, "&")).matchAll(/family=([^:&|]+)/g)) for (const n of f[1].split("|")) { const k = n.replace(/\+/g, " ").trim(); fams.set(k, (fams.get(k) || 0) + 3); }
  for (const m of html.matchAll(/font-family\s*:\s*["']?([A-Za-z0-9 ]{3,30})["']?/gi)) { const k = m[1].trim(); if (KNOWN_FONTS.some((f) => f.toLowerCase() === k.toLowerCase())) fams.set(k, (fams.get(k) || 0) + 1); }
  const pick = [...fams.entries()].filter(([n]) => !PLAIN.test(n) && KNOWN_FONTS.some((f) => f.toLowerCase() === n.toLowerCase())).sort((a, b) => b[1] - a[1])[0]?.[0];
  return pick ? KNOWN_FONTS.find((f) => f.toLowerCase() === pick.toLowerCase()) : undefined;
}

function logoIn(html: string, base: URL): string | undefined {
  const abs = (u: string) => { try { const x = new URL(u.replace(/&amp;/g, "&"), base); return x.protocol === "https:" || x.protocol === "http:" ? x.toString().replace(/^http:/, "https:") : undefined; } catch { return undefined; } };
  // An <img> whose class, id, alt or file name says "logo", preferring ones in the header.
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const logo = imgs.find((t) => /logo/i.test(t) && /\bsrc=["'][^"']+\.(png|webp|svg|jpe?g)/i.test(t)) || imgs.find((t) => /logo/i.test(t));
  const src = logo && (/\b(?:data-src|src)=["']([^"']+)["']/i.exec(logo)?.[1]);
  if (src && !src.startsWith("data:")) return abs(src);
  const icon = /<link[^>]+rel=["'](?:apple-touch-icon|icon)["'][^>]*href=["']([^"']+)["']/i.exec(html)?.[1] || /<link[^>]+href=["']([^"']+)["'][^>]*rel=["']apple-touch-icon["']/i.exec(html)?.[1];
  return icon && /\.(png|webp|svg)/i.test(icon) ? abs(icon) : undefined;
}

export async function brandFromSite(site: string): Promise<Brand | null> {
  let base: URL; try { base = new URL(/^https?:/i.test(site) ? site : `https://${site}`); } catch { return null; }
  if (/(facebook|instagram|tiktok|yelp|google|linktr\.ee|booksy|vagaro|square\.site|wixsite)\./i.test(base.hostname)) return null;
  const html = await get(base.toString()); if (!html) return null;
  const score = new Map<string, number>();
  const theme = /<meta[^>]+name=["']theme-color["'][^>]*content=["'](#[0-9a-f]{3,6})/i.exec(html)?.[1];
  if (theme) colorsIn(theme, 8, score);
  colorsIn(html.replace(/<script[\s\S]*?<\/script>/gi, ""), 1, score); // inline styles and <style> blocks
  // Up to 3 of the site's own stylesheets.
  const sheets = [...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi)].map((m) => /href=["']([^"']+)["']/i.exec(m[0])?.[1]).filter(Boolean) as string[];
  const own = sheets.map((h) => { try { return new URL(h.replace(/&amp;/g, "&"), base); } catch { return null; } })
    .filter((u): u is URL => !!u && u.hostname === base.hostname && !/wp-includes|plugins\/(?!elementor)|font-?awesome|bootstrap|jquery/i.test(u.pathname))
    .sort((a, b) => Number(/elementor|custom|theme|style|global/i.test(b.pathname)) - Number(/elementor|custom|theme|style|global/i.test(a.pathname))).slice(0, 3);
  const css = await Promise.all(own.map((u) => get(u.toString(), 3000)));
  css.forEach((c) => colorsIn(c, 1, score));
  const colors = topColors(score);
  const font = fontIn(html + css.join("\n").slice(0, 200_000));
  const logo = logoIn(html, base);
  if (!colors.length && !logo) return null;
  return { colors, logo, font, from: base.hostname };
}
