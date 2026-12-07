import type { Metadata } from "next";
import { catalogPage } from "@/components/catalog/catalogPage";

export const metadata: Metadata = {
  title: "Shop all products",
  description: "Shop 1000+ electronic components, sensors, boards, tools and kits from Majestronicz, Erode.",
  alternates: { canonical: "/shop" },
};

export default async function Shop({ searchParams }: PageProps<"/shop">) {
  return catalogPage({ kind: "all" }, await searchParams);
}
