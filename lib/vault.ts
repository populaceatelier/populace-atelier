// The Style Vault: every animation, 3D effect, palette and font idea we use or plan to use.
// Source of truth for the /admin/vault page. Notes for each entry live in /vault (Obsidian-friendly markdown).
export type VaultKind = "reveal" | "hero" | "3d" | "card" | "button" | "text" | "background" | "scroll" | "cursor";
export type VaultItem = { id: string; name: string; kind: VaultKind; status: "live" | "planned"; what: string; where: string; source?: string };

export const VAULT_KINDS: { id: VaultKind; label: string }[] = [
  { id: "reveal", label: "Scroll reveals" }, { id: "hero", label: "Hero layouts" }, { id: "3d", label: "3D & depth" },
  { id: "card", label: "Cards" }, { id: "button", label: "Buttons" }, { id: "text", label: "Type & text" },
  { id: "background", label: "Backgrounds" }, { id: "scroll", label: "Scrolling" }, { id: "cursor", label: "Cursor" },
];

export const VAULT: VaultItem[] = [
  { id: "reveal-blur", name: "Blur-in", kind: "reveal", status: "live", what: "Sections sharpen from a soft blur as they scroll in.", where: "Customer sites · Luxe" },
  { id: "reveal-wipe", name: "Wipe", kind: "reveal", status: "live", what: "A clean edge wipes each section into view.", where: "Customer sites · Minimal" },
  { id: "reveal-skew", name: "Skew-up", kind: "reveal", status: "live", what: "Content rises with a slight lean, then straightens.", where: "Customer sites · Bold" },
  { id: "reveal-drop", name: "Drop", kind: "reveal", status: "live", what: "Content drops gently into place.", where: "Customer sites · Warm" },
  { id: "reveal-mask", name: "Mask", kind: "reveal", status: "live", what: "Revealed through a growing mask, like a curtain.", where: "Customer sites · Heritage" },
  { id: "reveal-soft", name: "Soft fade", kind: "reveal", status: "live", what: "A slow, airy fade and lift.", where: "Customer sites · Calm" },
  { id: "reveal-letters", name: "Letter-by-letter", kind: "text", status: "live", what: "Headline letters rise in one at a time.", where: "Customer sites · Bold, Heritage", source: "Halcyon video" },

  { id: "hero-full", name: "Full photo", kind: "hero", status: "live", what: "Photo fills the screen, name on top.", where: "Customer sites" },
  { id: "hero-split", name: "Split", kind: "hero", status: "live", what: "Text one side, photo the other.", where: "Customer sites" },
  { id: "hero-editorial", name: "Editorial", kind: "hero", status: "live", what: "Magazine layout with big type and a framed photo.", where: "Customer sites" },
  { id: "hero-poster", name: "Poster", kind: "hero", status: "live", what: "Huge name, photo layered with parallax.", where: "Customer sites" },
  { id: "hero-collage", name: "Collage", kind: "hero", status: "live", what: "A mosaic of their Google photos.", where: "Customer sites" },
  { id: "hero-arch", name: "Arch", kind: "hero", status: "live", what: "Photo in an arch frame with a spinning badge.", where: "Customer sites" },
  { id: "hero-cinematic", name: "Cinematic scroll video", kind: "scroll", status: "live", what: "A short video plays forward and back as you scroll.", where: "Home page, between Examples and the receptionist demo", source: "Archer Jet, watch, camera videos" },

  { id: "3d-pushin", name: "Live 3D photo", kind: "3d", status: "live", what: "Hero photo slowly pushes in and shifts with the mouse in layers.", where: "All customer designs", source: "Casa Pietra / Living Room" },
  { id: "3d-tilt", name: "3D card tilt", kind: "3d", status: "live", what: "Cards tilt toward the cursor.", where: "Customer sites" },
  { id: "3d-devices", name: "Floating devices", kind: "3d", status: "live", what: "Laptop + phone with tilt, float and a glow ring.", where: "Home showcase" },
  { id: "3d-tunnel", name: "Gallery tunnel", kind: "3d", status: "live", what: "Site screenshots spin past in a tunnel.", where: "/styles page (spinning wall)", source: "Webild video" },

  { id: "card-border", name: "Moving light border", kind: "card", status: "live", what: "Glass card with a light streak circling its edge.", where: "Customer service cards" },
  { id: "card-spot", name: "Cursor spotlight", kind: "card", status: "live", what: "A soft light follows the mouse inside the card.", where: "Customer cards & reviews" },
  { id: "card-touch", name: "Touchable surface", kind: "card", status: "live", what: "Ripple + spotlight across the whole hero under the cursor.", where: "Customer heroes", source: "Touchable Surface video" },

  { id: "btn-magnetic", name: "Magnetic button", kind: "button", status: "live", what: "Leans toward the cursor, springs back.", where: "Whole site" },
  { id: "btn-shine", name: "Shine sweep", kind: "button", status: "live", what: "A light sweeps across the button.", where: "Main buttons" },
  { id: "btn-ping", name: "Pulse ring", kind: "button", status: "live", what: "A ring pulses out to draw the eye.", where: "See all 6 designs" },

  { id: "text-huge", name: "Name across the page", kind: "text", status: "live", what: "Business name huge, one letter per column, subject in front.", where: "Poster / Bold", source: "Halcyon video" },
  { id: "text-sheen", name: "Gold sheen text", kind: "text", status: "live", what: "Gradient light slides through a headline.", where: "Home showcase" },
  { id: "text-marquee", name: "Marquee strip", kind: "text", status: "live", what: "Services slide by in a thin band.", where: "Customer sites" },

  { id: "bg-orbs", name: "Drifting glow", kind: "background", status: "live", what: "Soft blurred lights drift behind content.", where: "Demo video, showcase" },
  { id: "bg-photo", name: "Colors from the photo", kind: "background", status: "live", what: "Background and accent sampled from their hero photo.", where: "All customer designs", source: "not-vibe-coded video" },

  { id: "scroll-smooth", name: "Smooth scrolling", kind: "scroll", status: "live", what: "Lenis smooth scroll.", where: "Whole site" },
  { id: "scroll-progress", name: "Progress line", kind: "scroll", status: "live", what: "Gold line fills as you scroll.", where: "Whole site" },
  { id: "scroll-shrink", name: "Sticky shrink sections", kind: "scroll", status: "live", what: "Sections pin, then shrink as the next slides over.", where: "Home sections", source: "10 animations video" },

  { id: "cursor-dot", name: "Custom cursor", kind: "cursor", status: "live", what: "Gold dot that grows into 'View' or 'Book'.", where: "Home", source: "10 animations video" },
];

export const FONT_PAIRS = [
  { display: "Playfair Display", body: "Manrope", feel: "Luxe, classic", status: "live" },
  { display: "Oswald", body: "Manrope", feel: "Bold, sporty", status: "live" },
  { display: "DM Serif Display", body: "Manrope", feel: "Warm, friendly", status: "live" },
  { display: "Cormorant Garamond", body: "Manrope", feel: "Heritage, elegant", status: "live" },
  { display: "Hanken Grotesk", body: "Hanken Grotesk", feel: "Calm, modern", status: "live" },
  { display: "Fraunces", body: "Manrope", feel: "Warm design", status: "live" },
  { display: "Syne", body: "Inter", feel: "Minimal design", status: "live" },
  { display: "Bricolage Grotesque", body: "Hanken Grotesk", feel: "Calm design", status: "live" },
];

// Big-brand looks we borrow ideas from (getdesign.md). Never logos, names or copy.
export const REFERENCES = [
  { brand: "Saint Laurent", borrow: "Small uppercase type, square black buttons, hairline inputs, photos lead", ours: "Heritage", swatch: ["#000000", "#FFFFFF", "#EDEAE6"] },
  { brand: "Apple", borrow: "One action color, gallery calm, no UI shadows, tight headline spacing", ours: "Luxe · Minimal", swatch: ["#FFFFFF", "#1D1D1F", "#0066CC"] },
  { brand: "Nike", borrow: "Huge uppercase over full-bleed photos, monochrome UI, color only from photos", ours: "Bold", swatch: ["#111111", "#FFFFFF", "#F5F5F5"] },
  { brand: "Starbucks", borrow: "Warm cream canvas, 50px pill buttons, floating round call-to-action", ours: "Warm", swatch: ["#F2F0EB", "#00704A", "#1E3932"] },
  { brand: "Airbnb", borrow: "One accent on white, modest weights, 14px cards, pill buttons", ours: "Calm · Minimal", swatch: ["#FFFFFF", "#222222", "#FF385C"] },
  { brand: "Stripe", borrow: "Gradient mesh up top, thin display weight, tabular numbers for money", ours: "Our own site · price lists", swatch: ["#0A2540", "#635BFF", "#F6F9FC"] },
];
