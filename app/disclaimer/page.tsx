import LegalFooter from "@/components/LegalFooter";
export const metadata = { title: "Disclaimer · Populace Atelier" };

export default function Disclaimer() {
  return (
    <main>
      <div className="band"><div className="wrap prose">
        <h1>Disclaimer</h1>
        <p className="small">Draft. Have a lawyer review before launch. Our full <a href="/terms">Terms of service</a> also apply.</p>

        <h2>The AI receptionist is software</h2>
        <p>Your receptionist is an AI. It can mishear, misunderstand or give a wrong answer, and phone lines, internet and outside services (like Google Calendar and phone carriers) can go down. It doesn&apos;t replace staff for anything urgent. Check your bookings and call alerts, and keep a working front desk line or cell on file so callers can reach a person.</p>

        <h2>Not for emergencies</h2>
        <p>The receptionist is not an emergency service. It won&apos;t call 911 or emergency services. Anyone with an emergency should hang up and call 911.</p>

        <h2>Your information, your responsibility</h2>
        <p>The receptionist and your website use the hours, prices, services, staff and policies you give us or that are on your Google listing. Please keep them up to date. We&apos;re not responsible for wrong information you gave us or didn&apos;t update.</p>

        <h2>Bookings and calendars</h2>
        <p>We check for double bookings when a booking is made and once a day after. If your Google Calendar gets disconnected, bookings still save with us and we email you a link to reconnect. You are responsible for confirming appointments with your customers and for bookings you add or change outside our system.</p>

        <h2>Call forwarding and pausing</h2>
        <p>You turn call forwarding on and off on your own phone line. If your plan ends or payment stops, we pause your receptionist and pass calls to the front desk line or cell on file, and we email you how to turn forwarding off. It&apos;s your responsibility to turn it off. After 30 days paused, we may release the receptionist&apos;s number, and calls still forwarded to it will no longer connect.</p>

        <h2>Calls, recordings and texts</h2>
        <p>Calls may be recorded and transcribed so we can send you call summaries and improve your receptionist. You are responsible for any notice or consent your state requires for recorded calls. The receptionist only answers incoming calls; it never makes sales calls or sends marketing texts, and it never takes card numbers by voice.</p>

        <h2>Results</h2>
        <p>Numbers we show, like &ldquo;time saved&rdquo; or &ldquo;value of bookings,&rdquo; are estimates based on your prices and typical call lengths. They aren&apos;t a promise of income or savings.</p>

        <h2>Limit of liability</h2>
        <p>To the extent the law allows, we aren&apos;t liable for missed calls, missed or double bookings, lost business or other indirect losses. Our total liability is limited to what you paid us in the 3 months before the problem. Nothing here limits rights you have under the law that can&apos;t be limited.</p>

        <h2>Questions</h2>
        <p>Email success@populaceatelier.com. We reply within 1 business day.</p>
      </div></div>
      <LegalFooter />
    </main>
  );
}
