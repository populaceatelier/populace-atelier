import type { MetadataRoute } from "next";
const SITE = process.env.SITE_URL || "https://populaceatelier.com";
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/account", "/login", "/welcome", "/staff", "/my-receptionist", "/p/"] }], sitemap: `${SITE}/sitemap.xml` };
}
