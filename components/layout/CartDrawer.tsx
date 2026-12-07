"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "../store/StoreProvider";
import { rs } from "@/lib/money";
import { FREE_SHIP_MIN } from "@/lib/shipping";

/** Slide-out cart + the dark scrim behind drawers and the mobile filter panel. */
export function CartDrawer() {
  const { drawer, setDrawer, cart, setQty } = useStore();
  const router = useRouter();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [setDrawer]);

  const sub = cart.subtotal, left = Math.max(0, FREE_SHIP_MIN - sub);
  return (
    <>
      <div className={"scrim" + (drawer ? " open" : "")} id="scrim" onClick={() => setDrawer(false)} />
      <aside className={"drawer" + (drawer ? " open" : "")} id="drawer" aria-label="Cart" aria-hidden={!drawer}>
        <div className="dh">
          <h3>Your cart</h3>
          <button className="x" style={{ position: "static" }} id="closeCart" aria-label="Close cart" onClick={() => setDrawer(false)}>×</button>
        </div>
        <div className="items" id="items">
          {cart.lines.length ? (
            cart.lines.map((l) => (
              <div className="row" key={l.productId}>
                <Link className="th" href={l.href} onClick={() => setDrawer(false)}>
                  <img className="ph" src={l.img} alt={l.name} loading="lazy" decoding="async" />
                </Link>
                <div>
                  <h4>{l.name}</h4>
                  <div className="qty">
                    <button aria-label="Remove one" onClick={() => setQty(l.productId, l.qty - 1)}>−</button>
                    <span>{l.qty}</span>
                    <button aria-label="Add one" onClick={() => setQty(l.productId, l.qty + 1)}>+</button>
                    <button className="mz-rm" onClick={() => setQty(l.productId, 0)}>Remove</button>
                  </div>
                </div>
                <b className="mono">{rs(l.qty * l.price)}</b>
              </div>
            ))
          ) : (
            <div style={{ padding: "30px 0", textAlign: "center" }}>
              <p className="notice">Your cart is empty.</p>
              <Link className="abtn" href="/shop" onClick={() => setDrawer(false)} style={{ display: "inline-flex", marginTop: 12, padding: "0 22px" }}>Browse products</Link>
            </div>
          )}
        </div>
        <div className="df">
          <div>
            <div className="meterbar"><i id="fsBar" style={{ width: Math.min(100, (sub / FREE_SHIP_MIN) * 100) + "%" }} /></div>
            <p className="notice" id="fsText" style={{ marginTop: 8 }}>
              {sub === 0
                ? "Tamil Nadu prepaid orders of ₹999 or more ship free."
                : left > 0
                  ? `Add ${rs(left)} more for free shipping on Tamil Nadu prepaid orders.`
                  : "Free shipping unlocked for Tamil Nadu prepaid orders."}
            </p>
          </div>
          <div className="total"><span>Subtotal</span><span id="subtotal">{rs(sub)}</span></div>
          <div className="dbtns">
            <Link className="obtn" href="/cart" id="viewCart" onClick={() => setDrawer(false)}>View cart</Link>
            <button
              className="abtn"
              id="checkout"
              disabled={!cart.lines.length}
              style={{ opacity: cart.lines.length ? 1 : 0.5 }}
              onClick={() => { setDrawer(false); router.push("/checkout"); }}
            >
              Checkout →
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
