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

// ---------- Backup bot (used until the AI key is added, or if the AI is down) ----------
// Each topic has example questions. A customer's message is compared word-by-word
// (with typo tolerance) against every example, and the best match wins.

const SLANG: [RegExp, string][] = [
  [/\bu\b/g, "you"], [/\bur\b/g, "your"], [/\br\b/g, "are"], [/\b(wat|wut|wht|whats)\b/g, "what"], [/\bhw\b/g, "how"],
  [/\b(pls|plz)\b/g, "please"], [/\bidk\b/g, "i dont know"], [/\b(website|webpage|web site|page)\b/g, "site"],
  [/\b(prize|pricing|prices|costs)\b/g, "price"], [/\bwanna\b/g, "want to"], [/\bgonna\b/g, "going to"],
  [/\b(num|fone)\b/g, "phone"], [/\bhrs\b/g, "hours"], [/\b(tis|dis|thiss)\b/g, "this"], [/\b(cuz|bc|bcuz)\b/g, "because"],
  [/\b(acc|acct)\b/g, "account"], [/\b(pics|pic|pix|pictures|picture|images|image)\b/g, "photo"], [/\b(ppl|peeps|folks)\b/g, "people"], [/\b(barbers|barber|stylists|stylist|workers|employees|techs)\b/g, "staff"], [/\b(addy|adress|addres)\b/g, "address"], [/\btmrw\b/g, "tomorrow"], [/\brn\b/g, "now"],
];
const STOP = new Set("a an the i me my we our you your it its is are was be been do does did to of in on for and or so can could would should will just please hey yo hi hello sup bro bruh ok okay like what how when where why who which that this there here with about get got have has".split(" "));
const words = (q: string) =>
  SLANG.reduce((s, [r, w]) => s.replace(r, w), " " + q.toLowerCase().replace(/[^a-z0-9$\s]/g, " ") + " ")
    .split(/\s+/).filter((w) => w && !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, ""));

function close(a: string, b: string) {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

type Topic = { q: string[]; a: string };
const TOPICS: Topic[] = [
  { q: ["how long does this take", "how long is the process", "how long until my site is live", "when will my site be ready", "how fast", "timeline", "how many days"],
    a: "Your site is live right away at the link in step 1. The setup steps take about 10 minutes. A custom domain is usually connected within 1 business day, and Google can take a few days to show your website button." },
  { q: ["what happens next", "what now", "im done what next", "next step", "what do i do now", "finished setup"],
    a: "Once your 5 setup steps are done, you're live! We'll email you when your domain is connected. If you added the receptionist, we'll send a short form within 1 business day to set it up." },
  { q: ["how do i set up", "how does setup work", "steps", "get started", "how does this work", "what do i do"],
    a: "Your setup page has 5 steps: 1) see your site, 2) check your info, 3) choose where bookings go, 4) pick your web address, 5) add the site to Google. About 10 minutes total." },
  { q: ["see my site", "open my site", "view site on phone", "where is my site", "link to my site", "qr code", "cant find my site"],
    a: "Step 1 on your setup page has your site link. Tap 'Open my site', scan the QR code with your phone camera, or tap 'Text me the link'." },
  { q: ["check info", "check my info properly", "is my info right", "my details", "verify info", "review information"],
    a: "Open step 2, 'Check your info'. If everything's right, tap 'Looks right'. If not, tap 'Something's wrong, fix it', change it and Save. Your site updates right away." },
  { q: ["price is wrong", "wrong price", "info is wrong", "fix my price", "change my price", "hours are wrong", "wrong phone", "wrong address", "mistake on site", "incorrect"],
    a: "You can fix that yourself for free: step 2 on your setup page, tap 'Something's wrong, fix it', change it and Save. Your site updates right away." },
  { q: ["change my hours", "update hours", "edit hours", "different hours"],
    a: "Go to step 2, tap 'Something's wrong, fix it', edit Hours and Save." },
  { q: ["add a service", "remove a service", "new service", "delete service"],
    a: "In step 2, tap 'Something's wrong, fix it'. Use '+ Add a service' to add one, or the ✕ next to a service to remove it. Then Save." },
  { q: ["change my photo", "new photo", "swap photo", "change photos", "new pictures", "different colors", "change fonts", "add a section", "new page", "redesign", "make changes", "how much are changes", "change design"],
    a: "Other changes are cheap: text or price $5, swap photos $10, colours or fonts $10, add a section $15, switch design $15, new page $19. Send what you want from the box under step 2, and we'll confirm the price first." },
  { q: ["where do bookings go", "booking alerts", "get notified", "appointment requests", "notifications", "text me bookings"],
    a: "In step 3, choose email or text and enter where booking requests should go, then Save." },
  { q: ["domain", "web address", "my own .com", "custom url", "buy a domain", "connect my domain", "godaddy", "namecheap"],
    a: "Step 4: keep the free link for now, have us buy a domain in your name (you pay only the domain, about $10–20/yr), or connect one you own and we'll email you 2 records to copy." },
  { q: ["add site to google", "google listing", "google business profile", "google maps", "website button on google"],
    a: "Step 5 walks you through it: Google Business Profile → Edit profile → Contact → Website → paste your link → Save. It can take a few days to show." },
  { q: ["no google account", "dont have google", "cant get into google", "claim my business", "someone else made my listing", "not on google"],
    a: "No problem. In step 5, pick the option that fits you. It links to make a free Google account and to claim or add your shop. Or tap 'Help me with Google' and we'll walk you through it." },
  { q: ["how much", "price", "cost", "plans", "monthly plan", "one time plan", "what do i pay"],
    a: "Monthly is $199 setup + $49/mo (hosting, updates and support). One-time is $449 + $15/mo hosting. The AI receptionist is $79/mo for up to 3 staff, +$10/mo per extra staff." },
  { q: ["why monthly", "what does 49 cover", "what am i paying for", "hosting fee", "what is the 15"],
    a: "The monthly fee covers hosting (keeping your site online, $15) and on the Monthly plan also updates & support ($34), including 1 free text edit a month." },
  { q: ["cancel", "stop my plan", "end subscription", "quit", "dont want it anymore"],
    a: "You can cancel any time. Your site stays live until the end of the period you paid for, then it's paused for 30 days. One-time owners can download their site. Monthly customers can buy it out for $249." },
  { q: ["refund", "money back", "charged wrong", "didnt work want refund"],
    a: "If something we built doesn't work and we can't fix it within 7 days of you telling us, we refund that charge. Report problems within 30 days. Tap 'Talk to a person' to start." },
  { q: ["update card", "change card", "billing", "invoice", "receipt", "payment method", "charged"],
    a: "Use the billing link in your receipt email to update your card or see invoices. Or tap 'Talk to a person' and we'll help." },
  { q: ["own my site", "buyout", "keep my site", "download site"],
    a: "One-time plan owners own their site and can download it. Monthly customers can buy their site out for $249." },
  { q: ["receptionist", "ai phone", "answer calls", "how does the receptionist work", "phone bot"],
    a: "The AI receptionist answers your incoming calls 24/7, books into your calendar, texts you after each call and transfers callers to you when they ask. It never takes card numbers by voice." },
  { q: ["set up receptionist", "receptionist setup", "when is receptionist ready", "receptionist next"],
    a: "We email you a short form within 1 business day (services, hours, staff, calendar, who gets alerts). Then we set up your number and do 3 test calls with you." },
  { q: ["calendar", "google calendar", "square", "booksy", "vagaro", "multiple staff", "book for my staff", "how many staff", "staff"],
    a: "The receptionist can book into each staff member's calendar (Google Calendar and popular booking apps). Up to 3 staff are included; each extra is $10/mo." },
  { q: ["does it make calls", "does it call people", "call people", "outbound calls", "call my customers", "spam call"],
    a: "No. The receptionist only answers incoming calls. It never makes sales calls." },
  { q: ["is my info safe", "privacy", "data", "card safe"],
    a: "Payments go through Stripe, so we never see your full card number. We don't sell your data. See our privacy page for details." },
  { q: ["talk to a person", "human", "real person", "call me", "contact you", "email you", "support"],
    a: "Tap 'Talk to a person' below and leave your email or phone. A person replies within 1 business day." },
];
const TOPIC_WORDS = TOPICS.map((t) => t.q.map(words));

const SMALL: { k: RegExp; a: string }[] = [
  { k: /^\s*(hi|hey|hello|yo|sup|wassup|whats up|hola|good (morning|afternoon|evening)|hiya)( there)?[\s!.?]*$/, a: "Hey! 👋 What can I help with? Seeing your site, fixing your info, prices, your domain, Google, or billing?" },
  { k: /^\s*(thanks|thank you|thx|ty|appreciate it|cool|ok cool|okay cool|bet|got it|perfect)[\s!.?]*$/, a: "Anytime! Anything else you need?" },
  { k: /^\s*(bruh|bro|lol|lmao|ok|okay|k|hm+|huh|what|\?+|idk)\s*$/, a: "No worries! Tell me what you're stuck on and I'll help. For example: seeing your site, fixing prices or hours, your web address, Google, or billing." },
  { k: /\b(who are you|are you (a )?(bot|real|human|ai)|what are you)\b/, a: "I'm the Populace Atelier help assistant, a bot. I can answer most setup and billing questions. For anything else, tap 'Talk to a person'." },
  { k: /\b(what is this|what do you (guys )?do|what is populace)\b/, a: "Populace Atelier builds websites for local businesses from their own Google photos and reviews, plus an AI receptionist that answers calls and books appointments." },
];

export function faqAnswer(q: string): string | null {
  const raw = q.toLowerCase();
  for (const m of SMALL) if (m.k.test(raw)) return m.a;
  const w = words(q);
  if (!w.length) return null;
  let best = { score: 0, a: "" };
  TOPIC_WORDS.forEach((examples, i) => {
    for (const ex of examples) {
      const hits = ex.filter((e) => w.some((x) => close(x, e))).length;
      const score = hits / Math.max(ex.length, 1) + hits * 0.15;
      if (score > best.score) best = { score, a: TOPICS[i].a };
    }
  });
  return best.score >= 0.5 ? best.a : null;
}
