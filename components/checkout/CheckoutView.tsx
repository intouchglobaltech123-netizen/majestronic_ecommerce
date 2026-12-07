"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { useSubmit } from "../account/useSubmit";
import { Steps } from "./Steps";
import { AddressModal, addrLines, type Addr } from "../account/AddressModal";
import { useStore } from "../store/StoreProvider";
import { rs } from "@/lib/money";
import { shippingFor, type PayMethodName } from "@/lib/shipping";

const PAYS: { v: PayMethodName; title: string; note: string }[] = [
  { v: "PAYTM", title: "UPI – Google Pay, PhonePe, Paytm, BHIM", note: "Pay in seconds with any UPI app. Confirmed instantly. Prepaid orders in Tamil Nadu over ₹999 ship free." },
  { v: "UPI", title: "UPI (GPay, PhonePe, Paytm, BHIM)", note: "Pay instantly by scanning a QR or tapping your UPI app. Prepaid orders in Tamil Nadu over ₹999 ship free." },
  { v: "BANK", title: "Bank transfer (NEFT / IMPS)", note: "We show our bank details after you place the order." },
  { v: "COD", title: "Cash on Delivery", note: "Pay when the parcel arrives. We confirm COD orders by phone." },
];

export function CheckoutView({ addresses, me }: { addresses: Addr[]; me: { name: string; phone: string } }) {
  const { cart, ready, refresh } = useStore();
  const router = useRouter();
  const [addr, setAddr] = useState<string>(addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? "");
  const [methods, setMethods] = useState<PayMethodName[] | null>(null);
  const [pay, setPay] = useState<PayMethodName>("PAYTM");
  useEffect(() => {
    api<{ methods: PayMethodName[] }>("/payments/methods").then((r) => { setMethods(r.methods); setPay(r.methods[0]); }).catch(() => setMethods(["COD"]));
  }, []);
  const [edit, setEdit] = useState<Partial<Addr> | null>(null);
  const { pending, error, run } = useSubmit();
  const [placed, setPlaced] = useState(false);

  useEffect(() => { if (ready && !cart.lines.length && !pending && !placed) router.replace("/cart"); }, [ready, cart.lines.length, pending, placed, router]);
  useEffect(() => { if (!addresses.some((a) => a.id === addr) && addresses[0]) setAddr(addresses.find((a) => a.isDefault)?.id ?? addresses[0].id); }, [addresses, addr]);

  const a = addresses.find((x) => x.id === addr);
  const sub = cart.subtotal;
  const ship = useMemo(() => (a ? shippingFor(sub, a.state, pay) : 0), [a, sub, pay]);

  return (
    <div className="page light" data-page="checkout">
      <div className="wrap pagepad">
        <Steps at={2} />
        <h1 className="ptitle">Checkout</h1>
        <form className="cart-wrap" onSubmit={async (e) => {
          e.preventDefault();
          let no = "";
          const ok = await run(async () => {
            no = (await api<{ orderNo: string }>("/orders", { body: { addressId: addr, pay } })).orderNo;
          });
          if (ok) {
            setPlaced(true);
            router.push(`/order/${no}${pay === "PAYTM" ? "?pay=1" : ""}`);
            refresh();
          }
        }}>
          <section className="cart-main">
            <div className="cstep">
              <div className="csh"><span>1</span><b>Delivery address</b></div>
              <div id="coAddr">
                {addresses.length ? (
                  <>
                    <div className="addr-pick">
                      {addresses.map((x) => (
                        <label key={x.id} className={"apk " + (x.id === addr ? "on" : "")}>
                          <input type="radio" name="ad" checked={x.id === addr} onChange={() => setAddr(x.id)} />
                          <span>{addrLines(x)}</span>
                          <button type="button" className="lnk" onClick={() => setEdit(x)}>Edit</button>
                        </label>
                      ))}
                    </div>
                    <button type="button" className="lnk" onClick={() => setEdit({ name: me.name, phone: me.phone })}>+ Add a new address</button>
                  </>
                ) : (
                  <button type="button" className="obtn" onClick={() => setEdit({ name: me.name, phone: me.phone })}>+ Add a delivery address</button>
                )}
              </div>
            </div>
            <div className="cstep">
              <div className="csh"><span>2</span><b>Payment method</b></div>
              {PAYS.filter((p) => methods?.includes(p.v)).map((p) => (
                <label className="cpay" key={p.v}>
                  <input type="radio" name="pay" value={p.v} checked={pay === p.v} onChange={() => setPay(p.v)} />
                  <span><b>{p.title}</b><small>{p.note}</small></span>
                </label>
              ))}
            </div>
            <div className="cstep">
              <div className="csh"><span>3</span><b>Review items</b></div>
              <div id="coItems">
                {cart.lines.map((l) => (
                  <div className="ci" key={l.productId}>
                    <img className="ph" src={l.img} alt={l.name} loading="lazy" />
                    <span>{l.name}<small>Qty {l.qty}{l.stock < l.qty ? ` · only ${l.stock} in stock` : ""}</small></span>
                    <b>{rs(l.price * l.qty)}</b>
                  </div>
                ))}
                <p className="small"><Link href="/cart">Change quantities in your cart</Link></p>
              </div>
            </div>
          </section>
          <aside className="cart-side">
            <div className="sum-card">
              <button className="abtn" id="placeOrder" disabled={!a || pending || !cart.lines.length || !methods}>
                {pending ? "Placing order…" : pay === "COD" ? "Place your order" : "Place order and pay"}
              </button>
              {error && <p className="aerr" role="alert">{error}</p>}
              <div className="sum-row"><span>Items</span><b id="coSub">{rs(sub)}</b></div>
              <div className="sum-row"><span>Delivery</span><b id="coShip">{a ? (ship ? rs(ship) : "FREE") : "—"}</b></div>
              <div className="sum-row big"><span>Order total</span><b id="coTot">{rs(sub + (a ? ship : 0))}</b></div>
              <p className="small" id="coNote">
                {!a ? "Add a delivery address to continue." : pay === "COD" ? "COD orders are confirmed by phone before dispatch." : "Free delivery in Tamil Nadu on prepaid orders of ₹999+. You will pay on the next screen."}
              </p>
            </div>
          </aside>
        </form>
      </div>
      <AddressModal open={!!edit} edit={edit} onClose={() => setEdit(null)} onSaved={(id) => { setAddr(id); router.refresh(); }} />
    </div>
  );
}
