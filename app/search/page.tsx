import type { Metadata } from "next";
import { catalogPage } from "@/components/catalog/catalogPage";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function Search({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  return catalogPage({ kind: "search", q: String(typeof sp.q === "string" ? sp.q : "").slice(0, 80) }, sp);
}
