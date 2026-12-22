import { isAdmin } from "@/lib/admin";
import ProspectsPanel from "./ProspectsPanel";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prospects · Admin", robots: { index: false } };

export default async function Prospects() {
  if (!(await isAdmin())) return <main className="band"><div className="wrap"><h1>Prospects</h1><p><a href="/admin">Sign in to admin first →</a></p></div></main>;
  return (
    <main className="adm">
      <section className="adm-top"><div className="wrap">
        <div className="an-head"><div><p className="adm-k">POPULACE ATELIER · ADMIN</p><h1>Prospects</h1></div><a className="btn ghost" href="/admin">← Admin</a></div>
        <p className="small" style={{ maxWidth: 760 }}>Finds local businesses for you. No website? It builds their six designs. Takes appointments? It finds their email for the receptionist. Then it drafts a first email for each one. Nothing is ever sent by itself: you review and send.</p>
      </div></section>
      <div className="wrap adm-body"><ProspectsPanel /></div>
    </main>
  );
}
