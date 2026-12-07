import Link from "next/link";
import { userApi } from "@/lib/api";
import { rs } from "@/lib/money";
import { QuickEdit } from "@/components/admin/Forms";

export const dynamic = "force-dynamic";
type Row = { id: number; name: string; img: string | null; category: string; price: number; mrp: number | null; stock: number; isActive: boolean };

export default async function AdminProducts({ searchParams }: PageProps<"/admin/products">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const filter = typeof sp.f === "string" && ["low", "out", "hidden"].includes(sp.f) ? sp.f : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const api = new URLSearchParams({ page: String(page), f: filter });
  if (q) api.set("q", q);
  const { products: rows, total, per } = await userApi<{ products: Row[]; total: number; per: number }>(`/admin/products?${api}`);
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    Object.entries({ q: q || undefined, f: filter || undefined, ...patch }).forEach(([k, v]) => v && p.set(k, v));
    return "/admin/products" + (p.size ? "?" + p : "");
  };
  return (
    <>
      <h1>Products <Link className="b" href="/admin/products/new" style={{ fontSize: 14, marginLeft: 10 }}>+ New product</Link></h1>
      <form className="inline" style={{ marginBottom: 10 }}>
        <input name="q" defaultValue={q} placeholder="Name or product #" style={{ minWidth: 260 }} />
        <select name="f" defaultValue={filter}><option value="">All</option><option value="low">Low stock (1–3)</option><option value="out">Out of stock</option><option value="hidden">Hidden</option></select>
        <button className="b">Filter</button>
      </form>
      <p className="muted">Edit stock or price right in the table: type the new value and press Enter. Prices are in rupees.</p>
      <table>
        <thead><tr><th></th><th>#</th><th>Name</th><th>Category</th><th className="num">Price ₹</th><th className="num">Stock</th><th>Shown</th></tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>{p.img && <img className="thumb" src={p.img} alt="" loading="lazy" />}</td>
              <td>{p.id}</td>
              <td><Link href={`/admin/products/${p.id}`}>{p.name}</Link>{p.mrp && <div className="muted">MRP {rs(p.mrp)}</div>}</td>
              <td>{p.category}</td>
              <td className="num"><QuickEdit id={p.id} field="price" value={p.price / 100} /></td>
              <td className="num"><QuickEdit id={p.id} field="stock" value={p.stock} /></td>
              <td>{p.isActive ? "Yes" : "Hidden"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted" style={{ marginTop: 10 }}>
        {total} product{total === 1 ? "" : "s"} · page {page}
        {page > 1 && <> · <Link href={qs({ page: String(page - 1) })}>← Previous</Link></>}
        {page * per < total && <> · <Link href={qs({ page: String(page + 1) })}>Next →</Link></>}
      </p>
    </>
  );
}
