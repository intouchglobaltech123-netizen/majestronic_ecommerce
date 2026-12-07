import type { Metadata } from "next";
import { catalogPage, categoryTitle } from "@/components/catalog/catalogPage";

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const t = await categoryTitle("category", slug);
  return t
    ? { title: t, description: `Shop ${t.toLowerCase()} at Majestronicz: genuine parts for makers, students and labs. Cash on Delivery across India.`, alternates: { canonical: `/category/${slug}` } }
    : { title: "Page not found" };
}

export default async function Category({ params, searchParams }: PageProps<"/category/[slug]">) {
  const { slug } = await params;
  return catalogPage({ kind: "category", slug }, await searchParams);
}
