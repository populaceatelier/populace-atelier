import LegalFooter from "@/components/LegalFooter";
export const metadata = { title: "Privacy · Populace Atelier" };
export default function Privacy() {
  return (
    <main><div className="band"><div className="wrap prose">
      <h1>Privacy policy</h1>
      <p className="small">Draft. Have a lawyer review before launch.</p>
      <h2>What we collect</h2>
      <p>Public business details (name, address, phone, hours, photos, reviews) from Google to build your designs; your contact and billing details when you buy; and, for the receptionist, call recordings, transcripts and booking details.</p>
      <h2>How we use it</h2>
      <p>To build and run your website and receptionist, send you alerts and receipts, and provide support. We don&apos;t sell your data.</p>
      <h2>Accounts</h2>
      <p>If you make an account, we keep your email address so you can sign in with a one-time code or with Google, and to show you your saved designs and purchases. With Google sign-in we only receive your email address.</p>
      <h2>Google user data (Google Calendar)</h2>
      <p>If a business connects its Google Calendar, we ask for permission to see when the calendar is busy and to create, change and delete events. We use this only to: check open times before offering them to customers, add bookings made by the AI receptionist or the website booking page, move or cancel those bookings when asked, and check once a day for clashes with existing bookings.</p>
      <p>We don&apos;t read event titles, descriptions or attendees for any other purpose, and we don&apos;t use Google user data for advertising, sell it, or use it to train AI models. We don&apos;t share it with anyone except as needed to provide this booking feature, to comply with the law, or with the business&apos;s permission. A human reads it only with the business&apos;s permission, for security, or as required by law.</p>
      <p>We keep an encrypted access token so bookings keep working. You can disconnect anytime at <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>, or ask us to delete the token and your booking records at success@populaceatelier.com. Our use of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
      <h2>Payments</h2>
      <p>Card payments are handled by Stripe. We never see or store full card numbers.</p>
      <h2>Emails</h2>
      <p>Every email we send has an unsubscribe link. We stop emailing within 10 business days of a request, usually the same day.</p>
      <h2>Your choices</h2>
      <p>Ask us to see, correct or delete your data at success@populaceatelier.com.</p>
    </div></div><LegalFooter /></main>
  );
}
