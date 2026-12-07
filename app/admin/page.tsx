import Link from "next/link";
import { userApi } from "@/lib/api";
import { rs } from "@/lib/money";

export const dynamic = "force-dynamic";
type Dash = {
  review: number; cod: number; toShip: number; waiting: number; todayTotal: number; todayCount: number; low: { id: number; name: string; stock: number }[];
  attention: { id: string; amount: number; adminNote: string | null; gatewayOrderId: string | null; order: { id: string; orderNo: string } }[];
};

export default async function Dashboard() {
  const d = await userApi<Dash>("/admin/dashboard");
  const tiles: [string, number, string, boolean][] = [
    ["Payments to verify", d.review, "/admin/orders?status=PAYMENT_REVIEW", d.review > 0],
    ["COD orders to confirm", d.cod, "/admin/orders?status=PLACED", d.cod > 0],
    ["Ready to ship", d.toShip, "/admin/orders?status=CONFIRMED", d.toShip > 0],
    ["Waiting for customer payment", d.waiting, "/admin/orders?status=PENDING_PAYMENT", false],
  ];
  return (
    <>
      <h1>Dashboard</h1>
      <div className="adm-cards">
        {tiles.map(([l, n, h, hot]) => <Link key={l} href={h} className={"adm-card" + (hot ? " hot" : "")}><b>{n}</b>{l}</Link>)}
        <div className="adm-card"><b>{rs(d.todayTotal)}</b>Today · {d.todayCount} order{d.todayCount === 1 ? "" : "s"}</div>
      </div>
      {d.attention.length > 0 && (
        <>
          <h2>⚠ Needs attention</h2>
          <table><tbody>{d.attention.map((p) => (
            <tr key={p.id}><td><Link href={`/admin/orders/${p.order.id}`}><b>{p.order.orderNo}</b></Link><div className="muted">{p.gatewayOrderId}</div></td><td>{p.adminNote}</td><td className="num">{rs(p.amount)}</td></tr>
          ))}</tbody></table>
        </>
      )}
      <h2>Low stock (3 or fewer left)</h2>
      {d.low.length ? (
        <table><tbody>{d.low.map((p) => <tr key={p.id}><td><Link href={`/admin/products/${p.id}`}>{p.name}</Link></td><td className="num">{p.stock}</td></tr>)}</tbody></table>
      ) : <p className="muted">Nothing is running low.</p>}
    </>
  );
}
