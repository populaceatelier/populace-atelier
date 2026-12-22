// Turns a plain-text outreach draft into a branded email (for pasting into Gmail or Outlook).
// Light on purpose: text wordmark instead of images (often blocked), one gold button, a clean signature,
// so it looks designed but still reads like a personal email and lands in the inbox.
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const linkify = (s: string) => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#8A6420">$1</a>');

export function styledEmail(body: string, kind: "website" | "receptionist" | string) {
  const parts = body.replace(/\r/g, "").split(/\n{2,}/);
  const signAt = parts.findIndex((p) => /^Best,\n/.test(p));
  const main = signAt >= 0 ? parts.slice(0, signAt) : parts;
  const sign = signAt >= 0 ? parts.slice(signAt) : [];
  const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
  const p = (h: string) => `<p style="margin:0 0 16px;${font};font-size:15px;line-height:1.6;color:#1E1A15">${h}</p>`;
  const rows = main.map((para) => {
    const lines = para.split("\n");
    const url = lines.find((l) => /^https?:\/\/\S+$/.test(l.trim()));
    if (url) { // "You can look through all six here:\n<link>" -> intro line + gold button
      const intro = lines.filter((l) => l !== url).join("<br>");
      const label = kind === "website" ? "See your 6 website designs" : "Try your AI receptionist";
      return (intro ? p(esc(intro)) : "") +
        `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 20px"><tr><td style="border-radius:999px;background:#C9973F;background-image:linear-gradient(135deg,#F3D592,#B8872F)">` +
        `<a href="${esc(url.trim())}" style="display:inline-block;padding:13px 24px;${font};font-size:15px;font-weight:700;color:#141210;text-decoration:none;border-radius:999px">${label} &rarr;</a></td></tr></table>`;
    }
    return p(lines.map(linkify).join("<br>"));
  }).join("");
  const [best, ...rest] = sign;
  const sigLines = (best || "").split("\n").slice(1); // ["Populace Atelier", "populaceatelier.com", "<address>"]
  const signature = sign.length ? `<p style="margin:24px 0 4px;${font};font-size:15px;color:#1E1A15">Best,</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 0;border-top:1px solid #ECE4D4;padding-top:14px"><tr><td style="${font}">
<div style="font-size:17px;font-weight:800;color:#141210;letter-spacing:-.01em">Populace <span style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-weight:600;color:#B8872F">Atelier</span></div>
<div style="font-size:13px;color:#7A7166;margin-top:3px">Websites and AI receptionists for local businesses</div>
<div style="font-size:13px;margin-top:6px"><a href="https://populaceatelier.com" style="color:#8A6420;text-decoration:none">populaceatelier.com</a>${sigLines[2] ? `<span style="color:#B9B0A0"> &middot; </span><span style="color:#7A7166">${esc(sigLines[2])}</span>` : ""}</div>
</td></tr></table>` : "";
  const optout = rest.map((r) => `<p style="margin:22px 0 0;${font};font-size:12px;line-height:1.5;color:#A39A8C">${linkify(r)}</p>`).join("");
  return `<div style="max-width:580px;${font}">${rows}${signature}${optout}</div>`;
}
