# Premium, not "vibe coded"

1. Delete AI extras: no generic badges, emoji bullets, stock gradients.
2. Let the photo fill the screen.
3. Pull background/accent from the photo's colors.
4. One special font + one plain font.
5. Make the name huge.
6. Layer the subject in front of the name where possible.
7. One light sweep / signature motion, not ten.
8. Real content: their reviews, their services, their prices.
9. Everything must work on a phone first.

## From Emil Kowalski's animation standards (applied Dec 2026)
- Strong ease-out `cubic-bezier(.23,1,.32,1)` for anything entering; never ease-in on UI.
- UI motion under 300 ms; button press = scale .97 over 160 ms.
- Never scale from 0; start at .9-.97 with opacity 0.
- Stagger 30-80 ms between items.
- Set transforms directly on each moving element, not through a CSS variable on the parent.
- Reduced motion: keep fades, drop movement.

## From taste-skill (applied Dec 2026)
- No model-written tells: no slop words (seamless, elevate, unlock…), no typed arrows after every link, no emoji bullets, no em dashes, max one "X. Y." heading per page.
- Never invent facts: FAQs and copy only use the business's real services, prices, hours and address.
- Hero fills the first screen with its main button; no section more than half empty; tap targets 44 px+; nothing scrolls sideways at 320 px.
