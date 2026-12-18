import Link from "next/link";
export const metadata = { title: "What it does · Populace Atelier", description: "Everything your website and AI receptionist do for your shop." };

const SITE = [
  ["🎨", "Six designs, made before you pay", "We build your site from your own Google photos, reviews, services and hours. You just pick the one you like."],
  ["📅", "Online booking", "A Book online button shows only your real open times and drops each booking into your Google Calendar."],
  ["👥", "Book with a specific person", "Customers pick their barber, stylist or tech, and only see the days that person works."],
  ["🍽", "Table reservations", "Restaurants get party sizes, table limits and realistic seating times (about 90 minutes)."],
  ["✏️", "Fix your info yourself", "Change prices, hours or services in a minute. Your site updates right away."],
  ["🌐", "Your own web address", "Use our free link, or we buy and connect yourshop.com for you."],
];
const REC = [
  ["📞", "Answers every call, 24/7", "Never miss a customer again, including after hours, weekends and when you're with a client."],
  ["🗓", "Books, moves and cancels", "Booking, rescheduling and cancelling by phone, in the same calendar as your website."],
  ["🔁", "Hands off to a person", "Asks what it's about first, then transfers to your front desk line (or your cell as a last resort) only when needed."],
  ["🛌", "Knows who's off", "Mark someone sick or on vacation in one tap. It stops booking them and lists who needs a new time."],
  ["📣", "Promos and holiday hours", "Type this week's deal or special hours, and it starts mentioning them on the next call."],
  ["🔔", "Alerts after every call", "A quick text or email with who called and what they wanted."],
  ["🛡", "Double-booking protection", "Every slot is checked twice, and we watch your calendar daily for clashes."],
  ["📊", "See your results", "Calls answered, after-hours calls caught, bookings made and time saved, every month."],
];
const SETUP = [
  ["⚡", "Set up in minutes", "We fill everything in from your shop's info. You check one screen and tap Looks good."],
  ["📋", "Paste your menu or snap a photo", "Got prices somewhere else? Paste them or take a picture of your price board, and we fill in your services."],
  ["⏱", "Smart appointment lengths", "Haircut 30 min, fade 45, color 2 hours… filled in for you. Change any of them."],
  ["📲", "Staff set their own hours", "Text each team member a private link. They pick their own days and hours. No chasing schedules."],
  ["✅", "We check your call forwarding", "Tap Check it for me, call your shop, and we confirm the receptionist picked up."],
  ["🤝", "Or we do it all with you", "Add a 30–60 minute done-for-you setup call for $69."],
];
const Grid = ({ items }: { items: string[][] }) => <div className="feat">{items.map(([i, t, d]) => <div key={t} className="card"><span className="ico">{i}</span><h3>{t}</h3><p>{d}</p></div>)}</div>;

export default function Features() {
  return (
    <main>
      <section className="band hero-band"><div className="wrap">
        <p className="eyebrow">What it does</p>
        <h1>Everything your front desk does, without the front desk.</h1>
        <p className="lead">A website that looks like your shop, online booking, and an AI receptionist that answers every call, all sharing one calendar.</p>
        <p><Link className="btn" href="/how-it-works" style={{ background: "#A9843C" }}>See how setup works</Link></p>
      </div></section>
      <section className="band"><div className="wrap"><h2>Your website</h2><Grid items={SITE} /></div></section>
      <section className="band alt"><div className="wrap"><h2>Your AI receptionist</h2><Grid items={REC} />
        <p className="small">Already have a website? You can get only the receptionist, with no setup fee.</p></div></section>
      <section className="band"><div className="wrap"><h2>Setup that does itself</h2><Grid items={SETUP} /></div></section>
      <footer className="band foot"><div className="wrap small">Populace Atelier · success@populaceatelier.com · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></div></footer>
    </main>
  );
}
