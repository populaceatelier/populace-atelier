# Animations

## Scroll reveals #live
Each customer design has its own reveal (set in `components/CustomerSite.tsx`, `REVEAL`):
| Design | Reveal | Feel |
|---|---|---|
| Luxe | blur | sharpens from soft focus |
| Minimal | wipe | clean edge wipe |
| Bold | skew | rises with a lean |
| Warm | drop | drops in gently |
| Heritage | mask | curtain-style mask |
| Calm | soft | slow airy fade |
Rule: hide with opacity before `.in`, animate only once `.in` is added (clip/mask on hidden elements breaks the observer).

## Buttons #live
- Magnetic: leans toward the cursor (`components/SiteFeel.tsx`).
- Shine sweep: light passes across main buttons (`xs-shine2`). Keep the sweep inside the button (animate background-position, not transform).
- Pulse ring: one hero call to action only.

## Cards #live
- Moving light border: conic gradient on `::before` rotating via `@property --sa`.
- Cursor spotlight: radial gradient at `--mx/--my`.
- 3D tilt on hover.

## Text
- Gold sheen headline #live
- Marquee service strip #live
- Letter-by-letter headline #planned
- Name across the page, one letter per column, subject in front #planned

## Rules
- One loud animation per screen. Everything else quiet.
- Always respect `prefers-reduced-motion`.
- Turn effects off inside preview iframes.
