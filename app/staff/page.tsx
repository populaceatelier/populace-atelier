import StaffHours from "./StaffHours";
export const metadata = { title: "Set your hours · Populace Atelier", robots: { index: false } };
export default function Staff({ searchParams }: { searchParams: { t?: string } }) {
  return <main className="band"><div className="wrap ob" style={{ maxWidth: 560 }}>{searchParams.t ? <StaffHours t={searchParams.t} /> : <p className="note">Open this page from the link the owner sent you.</p>}</div></main>;
}
