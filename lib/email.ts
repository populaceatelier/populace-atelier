// Sends email through Resend (resend.com). Without RESEND_API_KEY it logs instead, so nothing breaks.
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
export const siteUrl = () => process.env.SITE_URL || "https://populaceatelier.com";

export async function sendEmail(to: string, subject: string, lines: (string | { link: string; label: string })[]) {
  const key = process.env.RESEND_API_KEY;
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return false;
  const text = lines.map((l) => (typeof l === "string" ? l : `${l.label}: ${l.link}`)).join("\n\n");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#141210;max-width:560px">` +
    lines.map((l) => typeof l === "string" ? `<p>${esc(l)}</p>`
      : `<p><a href="${esc(l.link)}" style="display:inline-block;background:#141210;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">${esc(l.label)}</a></p>`).join("") +
    `<p style="color:#777;font-size:12px">Populace Atelier · success@populaceatelier.com</p></div>`;
  if (!key) { console.log("[email not sent: no RESEND_API_KEY]", to, subject); return false; }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || "Populace Atelier <success@populaceatelier.com>", to: [to], subject, html, text, reply_to: "success@populaceatelier.com" }),
  }).catch((e) => { console.error("email failed", e); return null; });
  if (!r?.ok) console.error("email failed", r?.status, await r?.text().catch(() => ""));
  return !!r?.ok;
}
