// Facts the help assistant uses. Keep in sync with the terms page.
export const POLICY = `Populace Atelier builds websites and AI receptionists for local businesses.
Plans: Monthly = $199 setup + $49/mo ($15 hosting + $34 updates & support, 1 free text edit a month). One-time = $449 + $15/mo hosting.
AI receptionist: $79/mo for 1 location, 1 number, up to 3 staff calendars; $10/mo per extra staff; extra locations 20% off. Answers incoming calls only, books into calendars, texts owner alerts, transfers to a person on request, never takes card numbers by voice (sends a secure text link).
Changes: text/price $5, swap photos $10, colours/fonts $10, add a section $15, switch to another of your designs $15, new page $19. Fixing wrong info from Google is free.
Cancel any time: service runs to end of paid period, then site paused 30 days. One-time owners can download their site. Monthly buyout $249.
Refunds: if something doesn't work and isn't fixed within 7 days of reporting, that charge is refunded; report within 30 days.
Domains: free link to start, or we buy one in the customer's name (they pay domain cost ~$10-20/yr), or connect one they own (2 DNS records).
Google listing: business.google.com > Edit profile > Contact > Website > paste link > Save.
Billing changes and card updates: through the billing link in the receipt email, or ask a person.
Human help: success@populaceatelier.com, reply within 1 business day.`;

const FAQ: { k: string[]; a: string }[] = [
  { k: ["wrong", "incorrect", "not right", "fix", "should be", "mistake"], a: "You can fix that yourself for free: in step 2 of your setup page, tap \"Something's wrong, fix it\", change the price or info, and Save. Your site updates right away. If you're not on that page, tap 'Talk to a person' and tell us what to fix." },
  { k: ["cancel", "stop", "quit"], a: "You can cancel any time. Your site stays live until the end of the period you paid for, then it's paused for 30 days. One-time owners can download their site. Monthly customers can buy their site out for $249." },
  { k: ["refund", "money back"], a: "If something we built doesn't work and we can't fix it within 7 days of you telling us, we refund that charge. Please report problems within 30 days." },
  { k: ["changes", "change", "edit", "update"], a: "Wrong info from your Google listing is fixed free. Other changes: text or price $5, swap photos $10, colours or fonts $10, add a section $15, switch design $15, new page $19. Tap 'Talk to a person' to send your change." },
  { k: ["price", "cost", "how much", "plan", "monthly", "one-time", "onetime"], a: "Monthly is $199 setup + $49/mo (hosting, updates and support). One-time is $449 + $15/mo hosting. The AI receptionist is $79/mo for up to 3 staff, +$10/mo per extra staff." },
  { k: ["domain", ".com", "web address", "url"], a: "You can use your free link right away, have us buy a domain in your name (you pay only the domain, about $10–20/yr), or connect one you own by copying 2 records we send you." },
  { k: ["google", "listing", "business profile"], a: "Open business.google.com, tap Edit profile, then Contact, paste your site link into Website, and Save. Google can take a few days to show it." },
  { k: ["phone", "open", "see my site", "qr"], a: "Open the link in step 1 of your setup page. On a computer, scan the QR code with your phone's camera, or tap 'Text me the link'." },
  { k: ["receptionist", "calls", "ai phone", "answer"], a: "The receptionist answers your incoming calls 24/7, books into your calendar, texts you after each call and transfers callers to a person when asked. It never takes card numbers by voice." },
  { k: ["card", "billing", "payment", "invoice", "receipt"], a: "Use the billing link in your receipt email to update your card or see invoices. Or tap 'Talk to a person' and we'll help." },
];

export function faqAnswer(q: string): string | null {
  const s = q.toLowerCase();
  let best: { a: string; n: number } | null = null;
  for (const f of FAQ) {
    const n = f.k.filter((k) => s.includes(k)).length;
    if (n && (!best || n > best.n)) best = { a: f.a, n };
  }
  return best?.a ?? null;
}
