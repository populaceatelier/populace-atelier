import type { Template } from "./templates";

// Color schemes owners can put on any design. The design keeps its layout and fonts; only colors change.
export type Palette = { id: string; name: string; bg: string; ink: string; accent: string; accentInk: string };
export const PALETTES: Palette[] = [
  { id: "midnight", name: "Midnight gold", bg: "#0F0E0C", ink: "#F3EDE3", accent: "#C9A86A", accentInk: "#0F0E0C" },
  { id: "ember", name: "Charcoal ember", bg: "#151517", ink: "#F5F5F2", accent: "#FF7A45", accentInk: "#151517" },
  { id: "forest", name: "Forest brass", bg: "#13251E", ink: "#F1EADB", accent: "#C8A15A", accentInk: "#13251E" },
  { id: "navy", name: "Navy & brass", bg: "#0E1A2B", ink: "#EEF2F7", accent: "#E0B15C", accentInk: "#0E1A2B" },
  { id: "espresso", name: "Espresso", bg: "#2A1E17", ink: "#F3E9DD", accent: "#D9A066", accentInk: "#2A1E17" },
  { id: "merlot", name: "Merlot", bg: "#2A0F17", ink: "#F6E9EC", accent: "#E7A1B0", accentInk: "#2A0F17" },
  { id: "ivory", name: "Ivory & ink", bg: "#FAFAF7", ink: "#151515", accent: "#151515", accentInk: "#FAFAF7" },
  { id: "terracotta", name: "Terracotta", bg: "#F4EEE5", ink: "#2B2420", accent: "#B4532A", accentInk: "#FFF8F0" },
  { id: "sage", name: "Sage", bg: "#EEF1EC", ink: "#1E2B24", accent: "#4F6F5A", accentInk: "#F4F7F2" },
  { id: "blush", name: "Blush", bg: "#FBF1EF", ink: "#3A2328", accent: "#B85A70", accentInk: "#FFFFFF" },
  { id: "coastal", name: "Coastal", bg: "#EEF4F6", ink: "#12303A", accent: "#1F7A8C", accentInk: "#FFFFFF" },
  { id: "citrus", name: "Citrus", bg: "#FFF6EC", ink: "#2B1D12", accent: "#D96A1E", accentInk: "#FFFFFF" },
];
export const paletteById = (id?: string | null) => PALETTES.find((p) => p.id === id);
export function withPalette(t: Template, id?: string | null): Template {
  const p = paletteById(id); if (!p) return t;
  return { ...t, bg: p.bg, ink: p.ink, accent: p.accent, accentInk: p.accentInk };
}
// A saved design can carry a color scheme: "classic~navy".
export function parseDesign(s: string | null | undefined) { const [id, c] = String(s || "").split("~"); return { id, palette: paletteById(c)?.id || "" }; }
