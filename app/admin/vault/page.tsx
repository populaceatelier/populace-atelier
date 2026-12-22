import { isAdmin } from "@/lib/admin";
import VaultBoard from "./VaultBoard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Style Vault · Admin", robots: { index: false } };

export default async function Vault() {
  if (!(await isAdmin())) return <main className="band"><div className="wrap"><h1>Style Vault</h1><p><a href="/admin">Sign in to admin first →</a></p></div></main>;
  return (
    <main className="adm">
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600&family=Syne:wght@700&family=Bricolage+Grotesque:wght@700&family=Playfair+Display:wght@700&family=Oswald:wght@600&family=DM+Serif+Display&family=Cormorant+Garamond:wght@600&family=Hanken+Grotesk:wght@600&display=swap" />
      <section className="adm-top"><div className="wrap">
        <div className="an-head"><div><p className="adm-k">POPULACE ATELIER · ADMIN</p><h1>Style Vault</h1></div><a className="btn ghost" href="/admin">← Admin</a></div>
        <p className="small" style={{ maxWidth: 780 }}>Every animation, 3D effect, palette and font we use or plan to use, playing live. Hover or tap a card to see it move. Star the ones you love; tell Claude &ldquo;build the starred ones&rdquo; or &ldquo;use the Live 3D photo on Bold&rdquo;. Notes for each live in the <code>vault/</code> folder (opens in Obsidian).</p>
      </div></section>
      <div className="wrap adm-body"><VaultBoard /></div>
    </main>
  );
}
