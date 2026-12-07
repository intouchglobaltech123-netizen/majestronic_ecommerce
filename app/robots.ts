import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/checkout", "/order/", "/api/", "/cart", "/login"] }],
    sitemap: `${BRAND.site}/sitemap.xml`,
  };
}
