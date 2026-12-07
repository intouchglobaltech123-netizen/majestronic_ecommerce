import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";
import { publicApi } from "@/lib/api";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const c = await publicApi<{ products: string[]; categories: string[]; collections: string[] }>("/catalog/sitemap", 3600);
  const u = (p: string) => `${BRAND.site}${p}`;
  return [
    { url: u("/"), changeFrequency: "weekly", priority: 1 },
    { url: u("/shop"), changeFrequency: "daily", priority: 0.9 },
    ...c.categories.map((s) => ({ url: u(`/category/${s}`), changeFrequency: "weekly" as const, priority: 0.8 })),
    ...c.collections.map((s) => ({ url: u(`/collection/${s}`), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...c.products.map((h) => ({ url: u(h), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...["/print-3d", "/contact", "/policies/shipping", "/policies/refund", "/policies/privacy", "/policies/terms"].map((p) => ({
      url: u(p), changeFrequency: "monthly" as const, priority: 0.4,
    })),
  ];
}
