import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { orNotFound, requireUser, userApi } from "@/lib/api";
import type { OrderDetail } from "@/lib/types";
import { rs, rupees } from "@/lib/money";
import { waLink } from "@/lib/brand";
import { PAY_LABEL, STATUS_LABEL, STEPS, stepOf } from "@/lib/orderStatus";
import { CopyText, PayCountdown, UtrForm } from "@/components/checkout/PayForm";
import { CancelOrder } from "@/components/account/Bits";
import { Steps } from "@/components/checkout/Steps";
import { PaytmPay } from "@/components/checkout/PaytmPay";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

export default async function OrderPage({ params, searchParams }: PageProps<"/order/[orderNo]">) {
  const { orderNo } = await params;
  const autoPay = (await searchParams).pay === "1";
  await requireUser(`/order/${orderNo}`);
  const o = await orNotFound(userApi<OrderDetail>(`/orders/${encodeURIComponent(orderNo)}`));
  const a = o.address;
  const waiting = o.status === "PENDING_PAYMENT";
  const createdAt = new Date(o.createdAt);
  const waMsg =
    `Hi Majestronicz, my order ${o.orderNo}\n` +
    o.items.map((x) => `${x.qty} × ${x.name} – ₹${rupees(x.price * x.qty)}`).join("\n") +
    `\nTotal ₹${rupees(o.total)} (${PAY_LABEL[o.payMethod]})`;
  const si = stepOf(o.status);
  const fresh = Date.now() - createdAt.getTime() < 10 * 60e3;

  return (
    <div className="page light" data-page="placed">
      <div className="wrap pagepad narrow">
        {fresh && o.status !== "CANCELLED" && <Steps at={waiting || o.status === "PAYMENT_REVIEW" ? 3 : 4} />}
        <div className="placed card">
          <div className="tick" style={o.status === "CANCELLED" ? { background: "#2B2B2B" } : undefined}>{o.status === "CANCELLED" ? "×" : "✓"}</div>
          <h1>{o.status === "CANCELLED" ? "Order cancelled" : waiting ? (fresh ? "Order placed – now complete your payment" : "Waiting for your payment") : fresh ? "Order placed, thank you!" : `Order ${o.orderNo}`}</h1>
          <p id="plMsg">
            Order <b>{o.orderNo}</b> · {o.items.length} item{o.items.length > 1 ? "s" : ""} · <b>{rs(o.total)}</b><br />
            Delivering to {a.name}, {a.city} {a.pin}. · {STATUS_LABEL[o.status]}
          </p>

          {o.pay?.kind === "PAYTM" && (
            <>
              {o.paytmFailed && <p className="aerr">Your last payment did not go through. No money was taken, or it will be returned by your bank automatically. Please try again.</p>}
              <PaytmPay orderNo={o.orderNo} amountText={rs(o.total)} autoStart={autoPay && !o.paytmFailed} />
              {o.payBy && <PayCountdown until={o.payBy} />}
            </>
          )}

          {o.pay?.kind === "UPI" && (
            <div className="sum-card" style={{ textAlign: "left", margin: "18px 0" }}>
              <h2 style={{ fontSize: 20, marginBottom: 6 }}>Pay {rs(o.total)} by UPI</h2>
              {o.pay.upiId ? (
                <>
                  <div style={{ display: "flex", gap: 18, flexWrap: "wrap", alignItems: "center" }}>
                    {o.pay.qrSvg && <div aria-label="UPI QR code" style={{ width: 200, height: 200, background: "#fff", padding: 6, borderRadius: 12 }} dangerouslySetInnerHTML={{ __html: o.pay.qrSvg }} />}
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <p>Scan with any UPI app, or on your phone tap:</p>
                      <a className="abtn" href={o.pay.link} style={{ display: "inline-flex", margin: "8px 0" }}>Open UPI app</a>
                      <p className="small">UPI ID: <b>{o.pay.upiId}</b> <CopyText text={o.pay.upiId} /><br />Amount: <b>₹{(o.total / 100).toFixed(2)}</b> · Note: <b>{o.orderNo}</b></p>
                    </div>
                  </div>
                </>
              ) : (
                <p>UPI payments are not set up yet. Please message us on WhatsApp to pay.</p>
              )}
              {o.payBy && <PayCountdown until={o.payBy} />}
              {o.lastRejection && <p className="aerr">We could not confirm your last payment reference: {o.lastRejection}</p>}
              <UtrForm orderNo={o.orderNo} />
            </div>
          )}

          {o.pay?.kind === "BANK" && (
            <div className="sum-card" style={{ textAlign: "left", margin: "18px 0" }}>
              <h2 style={{ fontSize: 20, marginBottom: 6 }}>Pay {rs(o.total)} by bank transfer</h2>
              {o.pay.account ? (
                <p>
                  Account name: <b>{o.pay.name}</b><br />
                  Account number: <b>{o.pay.account}</b> <CopyText text={o.pay.account} /><br />
                  IFSC: <b>{o.pay.ifsc}</b> <CopyText text={o.pay.ifsc} /><br />
                  Bank: {o.pay.bankName}<br />
                  Remarks / reference: <b>{o.orderNo}</b>
                </p>
              ) : (
                <p>Bank details are not set up yet. Please message us on WhatsApp to pay.</p>
              )}
              {o.payBy && <PayCountdown until={o.payBy} />}
              {o.lastRejection && <p className="aerr">We could not confirm your last payment reference: {o.lastRejection}</p>}
              <UtrForm orderNo={o.orderNo} />
            </div>
          )}

          {o.status === "PAYMENT_REVIEW" && o.submittedUtr && (
            <p className="callout" style={{ margin: "14px 0" }}>Thanks! We received your payment reference <b>{o.submittedUtr}</b> and are matching it with our bank account. You will see the order as Confirmed once it is checked (usually within a few hours, Mon–Sat).</p>
          )}
          {o.status === "PLACED" && <p className="small">We will call {a.phone} to confirm your Cash on Delivery order before dispatch.</p>}

          <div className="pl-btns">
            <a className="abtn" target="_blank" rel="noopener" href={waLink(waMsg)}>Message us on WhatsApp</a>
            <Link className="obtn" href="/account/orders">View your orders</Link>
          </div>
        </div>

        <div className="ord" style={{ marginTop: 22 }}>
          <div className="oh">
            <div><small>ORDER PLACED</small><b>{createdAt.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</b></div>
            <div><small>TOTAL</small><b>{rs(o.total)}</b></div>
            <div><small>SHIP TO</small><b>{a.name}</b></div>
            <div className="r"><small>ORDER # {o.orderNo}</small><b>{PAY_LABEL[o.payMethod]}</b></div>
          </div>
          <div className="obody">
            {o.status !== "CANCELLED" && (
              <div className="otrack">{STEPS.map((s, i) => (<span key={s} className={i <= si ? "on" : ""}>{s}</span>))}</div>
            )}
            {o.items.map((x) => (
              <div className="ci" key={x.id}><img className="ph" src={x.img ?? "/logo-mark.png"} alt={x.name} loading="lazy" /><span>{x.name}<small>Qty {x.qty} · {rs(x.price)} each</small></span><b>{rs(x.price * x.qty)}</b></div>
            ))}
            <div className="sum-row"><span>Items</span><b>{rs(o.subtotal)}</b></div>
            <div className="sum-row"><span>Delivery</span><b>{o.shipping ? rs(o.shipping) : "FREE"}</b></div>
            <div className="sum-row big"><span>Order total</span><b>{rs(o.total)}</b></div>
            <p className="small">Deliver to: {a.name}, {a.line1}, {a.line2}, {a.city}, {a.state} {a.pin}. Phone {a.phone}</p>
            {o.trackingNo && <p>Tracking: <b>{o.courier}</b> {o.trackingNo}</p>}
            <h3 style={{ marginTop: 16 }}>Timeline</h3>
            <ul>
              {o.events.map((e) => (
                <li key={e.id}><small>{new Date(e.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</small> – {e.message}</li>
              ))}
            </ul>
          </div>
          <div className="of">
            <a className="lnk" target="_blank" rel="noopener" href={waLink(`Hi Majestronicz, status of my order ${o.orderNo}?`)}>Track on WhatsApp</a>
            {(o.status === "PLACED" || o.status === "PENDING_PAYMENT") && <CancelOrder orderNo={o.orderNo} />}
          </div>
        </div>
      </div>
    </div>
  );
}
