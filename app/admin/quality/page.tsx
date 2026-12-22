import { isAdmin } from "@/lib/admin";
import QualityBoard from "./QualityBoard";

export const metadata = { title: "Quality checks · Admin", robots: { index: false } };
export default async function Quality() {
  if (!(await isAdmin())) return <main className="band"><div className="wrap"><h1>Quality checks</h1><p><a href="/admin">Sign in to admin first</a></p></div></main>;
  return <main className="band"><div className="wrap"><p className="small"><a href="/admin">← Admin</a></p><QualityBoard /></div></main>;
}
