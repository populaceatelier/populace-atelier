import ReceptionistSetup from "@/components/ReceptionistSetup";
import HelpChat from "@/components/HelpChat";
import TimeOff from "@/components/TimeOff";
import OwnerResults from "@/components/OwnerResults";
import { supabase } from "@/lib/data";
import { paidReceptionist, type RecConfig } from "@/lib/receptionist";

export const dynamic = "force-dynamic";

export const metadata = { title: "My receptionist · Populace Atelier", robots: { index: false } };

export default async function MyReceptionist(props: { searchParams: Promise<{ session_id?: string }> }) {
  const searchParams = await props.searchParams;
  const session = searchParams.session_id || "";
  let staff: string[] = [], ok = false;
  if (session && (await paidReceptionist(session))) {
    ok = true;
    const { data } = (await supabase()?.from("receptionists").select("config").eq("session_id", session).maybeSingle()) || { data: null };
    staff = ((data?.config as RecConfig | undefined)?.staff || []).map((s) => s.name);
  }
  return (
    <main>
      <section className="band hero-band"><div className="wrap">
        <p className="eyebrow">My receptionist</p>
        <h1>Your receptionist</h1>
        <p className="lead">Mark who&apos;s off, see bookings, and update promotions or hours. Changes work from the next call.</p>
      </div></section>
      <section className="band"><div className="wrap ob">
        {session && ok ? (<>
          <OwnerResults session={session} />
          <h2 style={{ marginTop: 40 }}>Time off and bookings</h2>
          <TimeOff session={session} staff={staff} />
          <h2 style={{ marginTop: 40 }}>What your receptionist says</h2>
          <ReceptionistSetup session={session} mode="live" />
        </>) : <p className="note">Open this page from your setup page or email, or <a href="/login?next=/account">sign in</a> to find it.</p>}
      </div></section>
      <HelpChat />
    </main>
  );
}
