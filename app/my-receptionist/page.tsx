import ReceptionistSetup from "@/components/ReceptionistSetup";
import HelpChat from "@/components/HelpChat";

export const metadata = { title: "My receptionist · Populace Atelier", robots: { index: false } };

export default function MyReceptionist({ searchParams }: { searchParams: { session_id?: string } }) {
  const session = searchParams.session_id || "";
  return (
    <main>
      <section className="band hero-band"><div className="wrap">
        <p className="eyebrow">My receptionist</p>
        <h1>Update what your receptionist says</h1>
        <p className="lead">Promotions, holiday hours and announcements. Save, and it uses them from the next call. Free, any time.</p>
      </div></section>
      <section className="band"><div className="wrap ob">
        {session ? <ReceptionistSetup session={session} mode="live" /> : <p className="note">Open this page from the link in your receipt or setup page.</p>}
      </div></section>
      <HelpChat />
    </main>
  );
}
