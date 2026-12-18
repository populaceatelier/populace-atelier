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
  { k: ["check info", "check my info", "check the info", "info", "information", "my details", "is it right", "correct"], a: "Open step 2, 'Check your info', on your setup page. It shows your services, prices, hours, phone and address. If it's all right, tap 'Looks right'. If not, tap 'Something's wrong, fix it', change it and Save. Your site updates right away." },
  { k: ["hours", "open time", "closing"], a: "To change your hours, go to step 2 on your setup page, tap 'Something's wrong, fix it', edit Hours and Save." },
  { k: ["booking", "bookings", "appointment", "alerts", "notification"], a: "In step 3 of your setup page, choose email or text and enter where booking requests should go, then Save." },
  { k: ["setup", "set up", "get started", "next step", "what do i do", "how does this work", "steps"], a: "Your setup page has 5 steps: 1) see your site, 2) check your info, 3) choose where bookings go, 4) pick your web address, 5) add the site to Google. About 10 minutes total." },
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

// Turns slang and typos into plain words before matching.
const SLANG: [RegExp, string][] = [
  [/\bu\b/g, "you"], [/\bur\b/g, "your"], [/\br\b/g, "are"], [/\bwat\b|\bwut\b|\bwhat's\b/g, "what"], [/\bhw\b/g, "how"],
  [/\bpls\b|\bplz\b/g, "please"], [/\bidk\b/g, "i don't know"], [/\bwebsite\b|\bweb site\b|\bpage\b/g, "site"],
  [/\bprize\b|\bpricing\b|\bcharge\b|\bpay\b/g, "price"], [/\bwanna\b/g, "want to"], [/\bgonna\b/g, "going to"],
  [/\bmoney back\b/g, "refund"], [/\bnum\b|\bnumber\b/g, "phone"], [/\bhrs\b/g, "hours"], [/\bfone\b/g, "phone"],
];
const clean = (q: string) => SLANG.reduce((s, [r, w]) => s.replace(r, w), " " + q.toLowerCase().replace(/[^a-z0-9$'\s.]/g, " ") + " ");

const SMALL: { k: RegExp; a: string }[] = [
  { k: /^\s*(hi|hey|hello|yo|sup|wassup|whats up|hola|good (morning|afternoon|evening)|hiya)( there)?[\s!.?]*$/, a: "Hey! 👋 What can I help with? Seeing your site, fixing your info, prices, your domain, Google, or billing?" },
  { k: /\b(thanks|thank you|thx|ty|appreciate)\b/, a: "Anytime! Anything else you need?" },
  { k: /^\s*(bruh|bro|lol|lmao|ok|okay|k|hm+|huh|what|\?+)\s*$/, a: "Haha, no worries. Tell me what you're stuck on and I'll help. Or tap a topic: seeing your site, fixing prices or hours, your web address, Google, or billing." },
  { k: /\b(who are you|are you (a )?(bot|real|human|ai)|what are you)\b/, a: "I'm the Populace Atelier help assistant, an AI. I can answer most setup and billing questions. For anything I can't do, tap 'Talk to a person'." },
  { k: /\b(what is this|what do you (guys )?do|what is populace)\b/, a: "Populace Atelier builds websites for local businesses from their own Google photos and reviews, plus an AI receptionist that answers calls and books appointments." },
];

export function faqAnswer(q: string): string | null {
  const raw = q.toLowerCase();
  for (const m of SMALL) if (m.k.test(raw)) return m.a;
  const s = clean(q);
  let best: { a: string; n: number } | null = null;
  for (const f of FAQ) {
    const n = f.k.filter((k) => s.includes(k)).length;
    if (n && (!best || n > best.n)) best = { a: f.a, n };
  }
  return best?.a ?? null;
}
