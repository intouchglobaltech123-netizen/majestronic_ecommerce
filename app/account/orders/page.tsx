import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { requireUser, userApi } from "@/lib/api";
import type { OrderSummary } from "@/lib/types";
import { rs } from "@/lib/money";
import { PAY_LABEL, STATUS_LABEL, STEPS, stepOf } from "@/lib/orderStatus";
import { BuyAgain, CancelOrder } from "@/components/account/Bits";

export const metadata: Metadata = { title: "Your orders", robots: { index: false } };

export default async function Orders() {
  await requireUser("/account/orders");
  const orders = await userApi<OrderSummary[]>("/orders");
  return (
    <div className="page light" data-page="orders">
      <div className="wrap pagepad">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/account">Your account</Link><span>/</span><b>Your orders</b></nav>
        <h1 className="ptitle">Your orders</h1>
        <div id="ordList">
          {orders.length ? orders.map((o) => {
            const si = stepOf(o.status);
            return (
              <div className="ord" key={o.orderNo}>
                <div className="oh">
                  <div><small>ORDER PLACED</small><b>{new Date(o.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</b></div>
                  <div><small>TOTAL</small><b>{rs(o.total)}</b></div>
                  <div><small>SHIP TO</small><b>{o.shipTo}</b></div>
                  <div className="r"><small>ORDER # {o.orderNo}</small><b>{PAY_LABEL[o.payMethod]}</b></div>
                </div>
                <div className="obody">
                  <div className="otrack">
                    {o.status === "CANCELLED" ? <span className="cx">Cancelled</span> : STEPS.map((s, i) => (
                      <Fragment key={s}>{i > 0 && <i></i>}<span className={i <= si ? "on" : ""}>{s}</span></Fragment>
                    ))}
                  </div>
                  {o.status !== "CANCELLED" && si === 0 && <p className="small" style={{ margin: "6px 0 10px" }}>{STATUS_LABEL[o.status]}</p>}
                  {o.items.map((x) => (
                    <div className="oitem" key={x.productId}>
                      {x.img && <img className="ph" src={x.img} alt={x.name} loading="lazy" />}
                      <div>
                        <Link href={x.href}>{x.name}</Link>
                        <small>Qty {x.qty} · {rs(x.price)}</small>
                        <BuyAgain id={x.productId} name={x.name} img={x.img ?? "/logo-mark.png"} price={x.price} />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="of">
                  <Link className="lnk" href={`/order/${o.orderNo}`}>{o.status === "PENDING_PAYMENT" ? "Pay now" : "Order details"}</Link>
                  {(o.status === "PLACED" || o.status === "PENDING_PAYMENT") && <CancelOrder orderNo={o.orderNo} />}
                </div>
              </div>
            );
          }) : (
            <div className="cempty"><b>You have no orders yet</b><p>When you place an order it will show up here.</p><Link className="abtn" href="/shop">Start shopping</Link></div>
          )}
        </div>
      </div>
    </div>
  );
}
