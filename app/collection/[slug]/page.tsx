import type { Metadata } from "next";
import { catalogPage, categoryTitle } from "@/components/catalog/catalogPage";

export async function generateMetadata({ params }: PageProps<"/collection/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const t = await categoryTitle("collection", slug);
  return t ? { title: t, alternates: { canonical: `/collection/${slug}` } } : { title: "Page not found" };
}

export default async function Collection({ params, searchParams }: PageProps<"/collection/[slug]">) {
  const { slug } = await params;
  return catalogPage({ kind: "collection", slug }, await searchParams);
}
