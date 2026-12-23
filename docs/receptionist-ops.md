# Receptionist operations notes (saved Dec 18, 2026)

Source material for the downloadable "New customer setup guide" (slides + PDF), to be made once the demo setup is final.

## Demo line
- Retell agent: Crown & Blade demo (single prompt). Number +1 (252) 516-6095 (Twilio, Standard $2/mo).
- Greeting names Populace Atelier as a demo. No transfers (says it's a demo line). No prices unless asked.
- Settings: max call 4 min, end on 30s silence, outbound disabled, US callers only, no fallback number, Concurrency Burst off.
- Website: NEXT_PUBLIC_DEMO_NUMBER and RETELL_API_KEY in Vercel.

## Per new customer (receptionist)
1. Buy a local Standard number in Retell (Twilio tab, their area code, $2/mo).
2. Create their agent from their step-6 answers (to be automated): their shop name in the greeting, never mention Populace Atelier.
3. Transfers go to the owner's cell, never the shop line (avoids loops if all calls are forwarded).
4. Calendar: Cal.com event types per staff member, Retell check_availability / book_appointment functions, their timezone.
5. Shop keeps its own number and turns on call forwarding to the Retell number: no-answer (default), busy/after-hours, or all calls. Carrier codes vary (*72, **61*number#), app setting for RingCentral / Google Voice / Ooma / Grasshopper.
6. Test call together; confirm booking lands in their calendar.

## Add-ons in Retell: do NOT enable per number
- SMS ($20/mo per number): use ONE shared Twilio texting number owned by Populace Atelier for all customers instead (~$1-5/mo total + A2P 10DLC registration ~$15-20 one-time, 1-3 weeks approval; may need per-shop brand registration later).
- Verified Phone Number ($10/mo) and Branded Call: outbound only, not needed.

## Plan limits ("limiter")
Plans: $599 once (receptionist + owner app + free website), then Small $99/mo 250 min; Busy $149 450 min; Big $199 750 min; 30+ calls/day custom. Extra minutes $0.21. Extra staff $10/mo. (Source of truth: lib/plans.ts. Starter/Receptionist/Plus/Pro are retired.)
To build:
- Retell call-ended webhook -> Supabase call log (shop, duration, cost).
- Minutes used per shop per billing month on the owner dashboard (cost vs revenue).
- At 80%: text/email owner with usage and the next plan up.
- At 100%: keep answering and bill extra minutes at $0.21 (Stripe usage price), OR owner can choose "hard cap" where calls fall back to the shop's own phone.
- Per-call max duration on every customer agent (e.g. 8-10 min) as a safety net.
