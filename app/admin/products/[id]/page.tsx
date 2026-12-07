import Link from "next/link";
import { notFound } from "next/navigation";
import { orNotFound, userApi } from "@/lib/api";
import { ProductForm, type AdminProduct } from "@/components/admin/Forms";

export const dynamic = "force-dynamic";

export default async function AdminProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  const categories = await userApi<{ id: number; name: string }[]>("/admin/categories");
  if (id === "new") return (<><p><Link href="/admin/products">← Products</Link></p><h1>New product</h1><ProductForm p={null} categories={categories} /></>);
  if (!/^\d+$/.test(id)) notFound();
  const p = await orNotFound(userApi<AdminProduct & { id: number; href: string }>(`/admin/products/${id}`));
  const saved = (await searchParams).saved;
  return (
    <>
      <p><Link href="/admin/products">← Products</Link> · <Link href={p.href} target="_blank">View in store ↗</Link></p>
      <h1>#{p.id} {p.name}</h1>
      {saved && <p className="msg">Product created.</p>}
      <ProductForm p={p} categories={categories} />
    </>
  );
}
