"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "../store/StoreProvider";
import { QtyInput, qn } from "./CardActions";
import { IcHeart } from "../icons";
import { startProgress } from "../layout/NavProgress";

/** Quantity, Add to cart, Buy it now and wishlist on the product page. */
export function ProductBuy({ id, name, out, img, price }: { id: number; name: string; out: boolean; img: string; price: number }) {
  const { add, wish, toggleWish, inCart, setDrawer } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("1");
  const [busy, setBusy] = useState<"" | "add" | "buy">("");
  const on = wish.has(id);
  const n = inCart(id);
  const run = async (buy: boolean) => {
    const want = qn(q);
    setBusy(buy ? "buy" : "add");
    const added = await add({ id, name, img, price }, want);
    setBusy("");
    setQ("1");
    if (buy && (added > 0 || n > 0)) {
      startProgress();
      router.push("/checkout");
    }
  };
  return (
    <>
      <div className="pdqty"><span>Quantity</span><div id="pdQty" style={{ display: "contents" }}><QtyInput value={q} onChange={setQ} label="Quantity" /></div></div>
      <div className="pdbtns">
        <button className="addbtn" id="pdAdd" disabled={out || !!busy} onClick={() => run(false)}>
          {out ? "Sold out" : busy === "add" ? <><span className="mz-spin" /> Adding…</> : "Add to cart"}
        </button>
        <button className="buybtn" id="pdBuy" disabled={out || !!busy} onClick={() => run(true)}>
          {busy === "buy" ? <><span className="mz-spin" /> Please wait…</> : "Buy it now"}
        </button>
        <button className="wishbtn" id="pdWish" aria-pressed={on} onClick={() => toggleWish(id)}>
          <IcHeart size={19} /><span>{on ? "Saved to wishlist" : "Add to wishlist"}</span>
        </button>
      </div>
      {n > 0 && !out && (
        <p className="mz-note" style={{ marginTop: 12 }}>
          ✓ {n} in your cart.{" "}
          <a href="#" onClick={(e) => { e.preventDefault(); setDrawer(true); }}>View cart</a>
          {" · "}
          <a href="/checkout" onClick={(e) => { e.preventDefault(); startProgress(); router.push("/checkout"); }}>Checkout</a>
        </p>
      )}
    </>
  );
}

export function Gallery({ images, name, badge }: { images: string[]; name: string; badge: React.ReactNode }) {
  const [cur, setCur] = useState(0);
  return (
    <div className="pdgal">
      <div className="pdimg" id="pdImg">
        <img className="ph" src={images[cur]} alt={name} decoding="async" fetchPriority="high" />
        {badge}
      </div>
      <div className="pdthumbs" id="pdThumbs">
        {images.length > 1 &&
          images.map((u, k) => (
            <button key={u} type="button" className={"pdt" + (k === cur ? " on" : "")} aria-label={`Photo ${k + 1}`} onClick={() => setCur(k)}>
              <img src={u} alt="" />
            </button>
          ))}
      </div>
    </div>
  );
}
