import Link from "next/link";
import { userApi } from "@/lib/api";
import { rs } from "@/lib/money";
import { PAY_LABEL, STATUS_LABEL } from "@/lib/orderStatus";

export const dynamic = "force-dynamic";
const STATUSES = ["PAYMENT_REVIEW", "PLACED", "CONFIRMED", "SHIPPED", "PENDING_PAYMENT", "DELIVERED", "CANCELLED"] as const;
type Row = { id: string; orderNo: string; createdAt: string; customer: string; phone: string; items: number; total: number; payMethod: string; utr: string | null; status: string };

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 40) : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const api = new URLSearchParams({ page: String(page) });
  if (status) api.set("status", status);
  if (q) api.set("q", q);
  const { orders, total, per } = await userApi<{ orders: Row[]; total: number; per: number }>(`/admin/orders?${api}`);
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    Object.entries({ status, q: q || undefined, ...patch }).forEach(([k, v]) => v && p.set(k, v));
    return "/admin/orders" + (p.size ? "?" + p : "");
  };
  return (
    <>
      <h1>Orders</h1>
      <div className="adm-nav">
        <Link href={qs({ status: undefined, page: undefined })} className={!status ? "on" : ""}>All</Link>
        {STATUSES.map((s) => <Link key={s} href={qs({ status: s, page: undefined })} className={status === s ? "on" : ""}>{STATUS_LABEL[s].split(" – ")[0]}</Link>)}
      </div>
      <form className="inline" style={{ marginBottom: 12 }}>
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} placeholder="Order no., phone, name or UTR" style={{ minWidth: 280 }} />
        <button className="b">Search</button>
      </form>
      <table>
        <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th className="num">Total</th><th>Payment</th><th>Status</th></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td><Link href={`/admin/orders/${o.id}`}><b>{o.orderNo}</b></Link></td>
              <td>{new Date(o.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</td>
              <td>{o.customer}<div className="muted">{o.phone}</div></td>
              <td>{o.items}</td>
              <td className="num">{rs(o.total)}</td>
              <td>{PAY_LABEL[o.payMethod]}{o.utr && <div className="muted">UTR {o.utr}</div>}</td>
              <td><span className={"pill " + o.status}>{STATUS_LABEL[o.status].split(" – ")[0]}</span></td>
            </tr>
          ))}
          {!orders.length && <tr><td colSpan={7} className="muted">No orders.</td></tr>}
        </tbody>
      </table>
      <p className="muted" style={{ marginTop: 10 }}>
        {total} order{total === 1 ? "" : "s"}
        {page > 1 && <> · <Link href={qs({ page: String(page - 1) })}>← Newer</Link></>}
        {page * per < total && <> · <Link href={qs({ page: String(page + 1) })}>Older →</Link></>}
      </p>
    </>
  );
}
