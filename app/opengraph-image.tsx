import { ImageResponse } from "next/og";
export const alt = "Populace Atelier: websites and AI receptionists for local businesses";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function OG() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "radial-gradient(circle at 85% 10%, #3a2c16 0%, #141210 55%)", color: "#F7F0E4", fontFamily: "sans-serif" }}>
      <div style={{ fontSize: 34, color: "#D4AE62", letterSpacing: 6 }}>POPULACE ATELIER</div>
      <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, marginTop: 24 }}>Your website, built from your Google photos.</div>
      <div style={{ fontSize: 36, color: "#B9B0A0", marginTop: 28 }}>Six designs · online booking · an AI receptionist that answers 24/7</div>
    </div>, size);
}
