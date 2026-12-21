import type { MetadataRoute } from "next";

// Makes the owner app installable ("Add to Home Screen" on iPhone, "Install app" on Android).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Populace Atelier: your AI receptionist",
    short_name: "Receptionist",
    description: "Calls, bookings, orders and payments from your AI receptionist.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#0F0D0B",
    theme_color: "#0F0D0B",
    orientation: "portrait",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
