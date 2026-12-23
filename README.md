# Populace Atelier

Sales site + personal proposal pages + Stripe checkout.

- `/` homepage
- `/p/<slug>` a business's personal proposal (6 designs, receptionist demo, value calculator, plan picker). `/p/sample` works with no setup.
- `/api/checkout` creates the Stripe Checkout (Monthly = $199 + $49/mo, One-time = $449 + $15/mo, receptionist $599 once + $99/$149/$199 a month with a free website, + $10/mo per staff over 3; discount codes like PUZZLE10 are entered at checkout)
- `/welcome` onboarding after payment, shows the unlocked design
- `/terms`, `/privacy` drafts (have a lawyer review)

## Deploy (about 10 minutes)
1. Supabase → SQL Editor → paste `supabase/schema.sql` → Run.
2. Stripe (test mode) → copy each product's **Price ID** (starts `price_`).
3. Push this folder to GitHub, then Vercel → Add New Project → import the repo.
4. Vercel → Settings → Environment Variables → add every name in `.env.example` with your values.
5. Vercel → Domains → add `populaceatelier.com`, then add the DNS records it shows in Cloudflare (DNS only / grey cloud).
6. In Stripe, turn on Promotion codes and create the code `PUZZLE10`, applied to the setup / one-time products only.

## Run locally
npm install
npm run dev   → http://localhost:3000/p/sample
