import { createCipheriv, createDecipheriv, createHmac, randomBytes, createHash, timingSafeEqual } from "crypto";

const key = () => createHash("sha256").update(process.env.TOKEN_KEY || process.env.RETELL_WEBHOOK_TOKEN || "").digest();
export function encrypt(text: string) {
  const iv = randomBytes(12); const c = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}
export function decrypt(blob: string) {
  const [iv, tag, enc] = blob.split(".").map((s) => Buffer.from(s, "base64url"));
  const d = createDecipheriv("aes-256-gcm", key(), iv); d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}
// Signs a value so links and tool URLs can't be forged.
export const sign = (v: string) => createHmac("sha256", key()).update(v).digest("base64url").slice(0, 32);
export const verify = (v: string, sig: string) => { const a = Buffer.from(sign(v)); const b = Buffer.from(sig || ""); return a.length === b.length && timingSafeEqual(a, b); };
