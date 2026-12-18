// The 6 website designs every proposal shows. Each one is filled with the
// business's own name, photos, services, hours and reviews.
export type Template = {
  id: string;
  name: string;
  bg: string;
  ink: string;
  accent: string;
  accentInk: string;
  font: string; // CSS font-family for headings
  heroStyle: "photo-top" | "photo-full" | "split";
};

export const TEMPLATES: Template[] = [
  { id: "classic", name: "Classic", bg: "#141210", ink: "#F2E9DA", accent: "#C8A24A", accentInk: "#141210", font: "'Playfair Display', Georgia, serif", heroStyle: "photo-full" },
  { id: "clean", name: "Clean", bg: "#FFFFFF", ink: "#111111", accent: "#111111", accentInk: "#FFFFFF", font: "'Hanken Grotesk', Arial, sans-serif", heroStyle: "photo-top" },
  { id: "bold", name: "Bold", bg: "#FFE600", ink: "#111111", accent: "#111111", accentInk: "#FFE600", font: "'Oswald', Arial, sans-serif", heroStyle: "split" },
  { id: "vintage", name: "Vintage", bg: "#F3E6D0", ink: "#3B2414", accent: "#9C2F1F", accentInk: "#F3E6D0", font: "'DM Serif Display', Georgia, serif", heroStyle: "photo-top" },
  { id: "street", name: "Street", bg: "#1D2B4F", ink: "#FFFFFF", accent: "#FF5A36", accentInk: "#FFFFFF", font: "'Oswald', Arial, sans-serif", heroStyle: "photo-full" },
  { id: "calm", name: "Calm", bg: "#E7EFE9", ink: "#1F3A2C", accent: "#1F3A2C", accentInk: "#E7EFE9", font: "'Hanken Grotesk', Arial, sans-serif", heroStyle: "split" },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
