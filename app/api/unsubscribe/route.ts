import { cleanEmail, unsubOk, unsubscribe } from "@/lib/outreach";

export const dynamic = "force-dynamic";
const page = (title: string, body: string, status = 200) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F5F0E4;color:#141210;font:17px/1.5 system-ui,sans-serif}main{max-width:420px;padding:32px 24px;text-align:center}h1{font-size:26px;margin:0 0 10px}button{font:inherit;font-weight:700;background:#141210;color:#F2E9DA;border:0;border-radius:999px;padding:14px 26px;cursor:pointer}</style></head><body><main><h1>${title}</h1>${body}</main></body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8" } });
const read = (req: Request) => { const u = new URL(req.url); const e = cleanEmail(u.searchParams.get("e")); return { e, ok: unsubOk(e, u.searchParams.get("t") || "") }; };
const bad = () => page("This link didn't work", "<p>Email success@populaceatelier.com and we'll take you off our list.</p>", 400);

// Opening the link shows a button (email scanners open links, so a visit alone changes nothing).
export async function GET(req: Request) {
  if (!read(req).ok) return bad();
  return page("Stop emails from us?", `<form method="post"><button>Unsubscribe</button></form>`);
}
// The button, or your mail app's own one-click unsubscribe.
export async function POST(req: Request) {
  const { e, ok } = read(req); if (!ok) return bad();
  return (await unsubscribe(e)) ? page("You're unsubscribed", "<p>We won't email you again.</p>") : page("Something went wrong", "<p>Please try again, or email success@populaceatelier.com.</p>", 500);
}
