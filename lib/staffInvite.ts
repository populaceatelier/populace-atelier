import { encrypt, decrypt } from "@/lib/secret";
// A private link for one staff member. It's encrypted, so it never shows the owner's order or setup link.
export const makeStaffToken = (session: string, name: string) => encrypt(JSON.stringify({ s: session, n: name, t: Date.now() }));
export function readStaffToken(t: string): { session: string; name: string } | null {
  try { const j = JSON.parse(decrypt(t)); if (Date.now() - j.t > 30 * 86400_000) return null; return typeof j.s === "string" && typeof j.n === "string" ? { session: j.s, name: j.n } : null; } catch { return null; }
}
