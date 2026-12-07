import Link from "next/link";
import { orNotFound, userApi } from "@/lib/api";
import type { AddressSnapshot } from "@/lib/types";
import { rs } from "@/lib/money";
import { PAY_LABEL, STATUS_LABEL } from "@/lib/orderStatus";
import { Advance, CancelForm, PaymentReview } from "@/components/admin/Forms";

export const dynamic = "force-dynamic";
type AdminOrder = {
  id: string; orderNo: string; status: string; payMethod: string; subtotal: number; shipping: number; total: number; address: AddressSnapshot;
  payBy: string | null; createdAt: string; courier: string | null; trackingNo: string | null;
  user: { name: string; phone: string; email: string | null };
  items: { id: number; productId: number; name: string; qty: number; price: number; stock: number; href: string }[];
  payments: { id: string; method: string; status: string; utr: string | null; amount: number; adminNote: string | null; verifiedAt: string | null; updatedAt: string; gatewayOrderId: string | null; gatewayTxnId: string | null; gatewayStatus: string | null }[];
  events: { id: number; createdAt: string; message: string; byAdmin: boolean }[];
};

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  const o = await orNotFound(userApi<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}`));
  const a = o.address;
  const addr = `${a.name}\n${a.line1}, ${a.line2}\n${a.city}, ${a.state} ${a.pin}\nPhone: ${a.phone}`;
  const pending = o.payments.find((p) => p.status === "SUBMITTED");
  const dt = (d: string) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return (
    <>
      <p><Link href="/admin/orders">← Orders</Link></p>
      <h1>{o.orderNo} <span className={"pill " + o.status}>{STATUS_LABEL[o.status]}</span></h1>
      <p className="muted">Placed {dt(o.createdAt)} · {PAY_LABEL[o.payMethod]}{o.payBy && o.status === "PENDING_PAYMENT" ? ` · auto-cancels ${dt(o.payBy)} if unpaid` : ""}</p>

      {pending && (
        <div className="adm-box" style={{ borderColor: "#E58A62" }}>
          <h2 style={{ marginTop: 0 }}>Check this payment</h2>
          <p>UTR / reference: <span className="big">{pending.utr}</span> · Amount expected: <span className="big">{rs(pending.amount)}</span> · submitted {dt(pending.updatedAt)}</p>
          <PaymentReview paymentId={pending.id} amount={rs(pending.amount)} />
        </div>
      )}

      <div className="row">
        <div className="adm-box">
          <h2 style={{ marginTop: 0 }}>Items</h2>
          <table>
            <thead><tr><th>Product</th><th className="num">Qty</th><th className="num">Price</th><th className="num">Total</th></tr></thead>
            <tbody>
              {o.items.map((x) => (
                <tr key={x.id}>
                  <td><Link href={x.href} target="_blank">{x.name}</Link><div className="muted">#{x.productId} · {x.stock} left in stock</div></td>
                  <td className="num">{x.qty}</td><td className="num">{rs(x.price)}</td><td className="num">{rs(x.price * x.qty)}</td>
                </tr>
              ))}
              <tr><td colSpan={3}>Items</td><td className="num">{rs(o.subtotal)}</td></tr>
              <tr><td colSpan={3}>Delivery</td><td className="num">{o.shipping ? rs(o.shipping) : "FREE"}</td></tr>
              <tr><td colSpan={3}><b>Total</b></td><td className="num"><b>{rs(o.total)}</b></td></tr>
            </tbody>
          </table>
        </div>
        <div className="adm-box">
          <h2 style={{ marginTop: 0 }}>Ship to</h2>
          <pre style={{ whiteSpace: "pre-wrap", font: "inherit", margin: 0 }}>{addr}</pre>
          <p className="muted">Account: {o.user.name} · {o.user.phone}{o.user.email ? " · " + o.user.email : ""}</p>
          <p><a href={`tel:+91${a.phone}`}>Call {a.phone}</a> · <a href={`https://wa.me/91${a.phone}?text=` + encodeURIComponent(`Hi ${a.name}, this is Majestronicz about your order ${o.orderNo}.`)} target="_blank" rel="noopener">WhatsApp customer</a></p>
          {o.trackingNo && <p>Tracking: <b>{o.courier}</b> {o.trackingNo}</p>}
        </div>
      </div>

      <div className="adm-box">
        <h2 style={{ marginTop: 0 }}>Next step</h2>
        <Advance orderId={o.id} status={o.status} />
        {o.status === "PENDING_PAYMENT" && <p className="muted">Waiting for the customer to pay and submit their UTR.</p>}
        {["PLACED", "PENDING_PAYMENT", "PAYMENT_REVIEW", "CONFIRMED"].includes(o.status) && <div style={{ marginTop: 12 }}><CancelForm orderId={o.id} /></div>}
      </div>

      <div className="row">
        <div className="adm-box">
          <h2 style={{ marginTop: 0 }}>Payments</h2>
          <table>
            <thead><tr><th>Method</th><th>Status</th><th>Reference</th><th className="num">Amount</th><th>Note</th></tr></thead>
            <tbody>{o.payments.map((p) => <tr key={p.id}><td>{PAY_LABEL[p.method]}</td><td>{p.status}</td><td>{p.gatewayOrderId ? <>{p.gatewayOrderId}<div className="muted">{p.gatewayTxnId ? `Paytm txn ${p.gatewayTxnId}` : p.gatewayStatus}</div></> : p.utr ?? "—"}</td><td className="num">{rs(p.amount)}</td><td>{p.adminNote}{p.verifiedAt && <div className="muted">{dt(p.verifiedAt)}</div>}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="adm-box">
          <h2 style={{ marginTop: 0 }}>Timeline</h2>
          <ul>{o.events.map((e) => <li key={e.id}><span className="muted">{dt(e.createdAt)}</span> – {e.message}{e.byAdmin ? " (admin)" : ""}</li>)}</ul>
        </div>
      </div>
    </>
  );
}
