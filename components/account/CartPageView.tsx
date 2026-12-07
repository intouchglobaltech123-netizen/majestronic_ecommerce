"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "../store/StoreProvider";
import { onSale, rs } from "@/lib/money";
import { FREE_SHIP_MIN } from "@/lib/shipping";
import { Steps } from "../checkout/Steps";

export function CartPageView() {
  const { cart, setQty, wish, toggleWish, showToast, ready } = useStore();
  const router = useRouter();
  const n = cart.count, sub = cart.subtotal, left = Math.max(0, FREE_SHIP_MIN - sub);
  const blocked = cart.lines.some((l) => l.stock < l.qty);
  return (
    <div className="page light" data-page="cart">
      <div className="wrap pagepad">
        {cart.lines.length > 0 && <Steps at={0} />}
        <div className="cart-wrap">
          <section className="cart-main">
            <div className="cart-h"><h1>Shopping cart</h1><span id="cartN">{n ? `${n} item${n > 1 ? "s" : ""}` : ""}</span></div>
            <div id="cartRows">
              {cart.lines.length ? (
                <>
                  {cart.lines.map((l) => {
                    const sale = onSale(l);
                    const out = l.stock <= 0, short = !out && l.stock < l.qty;
                    return (
                      <div className="crow" key={l.productId}>
                        <Link className="cimg" href={l.href}><img className="ph" src={l.img} alt={l.name} loading="lazy" decoding="async" /></Link>
                        <div className="cinfo">
                          <Link href={l.href} className="cn">{l.name}</Link>
                          <p className={out || short ? "oos" : "ins"}>{out ? "Currently out of stock" : short ? `Only ${l.stock} in stock` : "In stock"}</p>
                          <p className="cat">{l.cat}</p>
                          <div className="cact">
                            <div className="cq">
                              <button aria-label="Decrease" onClick={() => setQty(l.productId, l.qty - 1)}>{l.qty > 1 ? "−" : "🗑"}</button>
                              <span>{l.qty}</span>
                              <button aria-label="Increase" onClick={() => setQty(l.productId, l.qty + 1)}>+</button>
                            </div>
                            <button className="lnk" onClick={() => setQty(l.productId, 0)}>Delete</button>
                            <button className="lnk" onClick={async () => { await setQty(l.productId, 0); if (!wish.has(l.productId)) toggleWish(l.productId); showToast("Moved to wishlist"); }}>Save for later</button>
                          </div>
                        </div>
                        <div className="cpr">
                          <b>{rs(l.price * l.qty)}</b>
                          {sale && <><s>{rs(l.mrp! * l.qty)}</s><em>{Math.round((1 - l.price / l.mrp!) * 100)}% off</em></>}
                          {l.qty > 1 && <small>{rs(l.price)} each</small>}
                        </div>
                      </div>
                    );
                  })}
                  <div className="pc-sub">Subtotal ({n} item{n > 1 ? "s" : ""}): <b>{rs(sub)}</b></div>
                </>
              ) : ready ? (
                <div className="cempty"><b>Your cart is empty</b><p>Browse 1000+ components, boards and kits.</p><Link className="abtn" href="/shop">Start shopping</Link></div>
              ) : null}
            </div>
          </section>
          <aside className="cart-side">
            <div className="sum-card">
              <div className="fs" id="cartFs">
                {sub > 0 && (left ? (
                  <><div className="bar"><i style={{ width: `${Math.min(100, (sub / FREE_SHIP_MIN) * 100)}%` }} /></div><span>Add <b>{rs(left)}</b> for free delivery in Tamil Nadu (prepaid).</span></>
                ) : (
                  <span className="ok">✓ Your order qualifies for free delivery in Tamil Nadu (prepaid).</span>
                ))}
              </div>
              <div className="sum-row big"><span id="sumLbl">Subtotal ({n} item{n === 1 ? "" : "s"})</span><b id="sumVal">{rs(sub)}</b></div>
              <button className="abtn" id="toBuy" disabled={!cart.lines.length || blocked} onClick={() => router.push("/checkout")}>Checkout →</button>
              <p className="small">{blocked ? "Some items are out of stock. Lower the quantity or remove them to continue." : "COD available across India · Dispatch in 24–48 h"}</p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
