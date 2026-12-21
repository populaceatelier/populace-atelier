import type { MetadataRoute } from "next";
const SITE = process.env.SITE_URL || "https://populaceatelier.com";
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return ["", "/styles", "/features", "/how-it-works", "/start", "/puzzle", "/terms", "/privacy", "/disclaimer"].map((p) => ({ url: `${SITE}${p}`, lastModified: now, changeFrequency: p ? "monthly" : "weekly", priority: p ? 0.6 : 1 }));
}
