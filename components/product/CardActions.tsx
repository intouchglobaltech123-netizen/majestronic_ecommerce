"use client";
import { useRef, useState } from "react";
import { useStore } from "../store/StoreProvider";
import { IcAdd, IcCheck, IcHeart } from "../icons";
import { MAX_QTY } from "@/lib/shipping";

/** Clean a typed quantity: whole number 1–99. */
export const qn = (v: string | number) => {
  const n = Math.floor(Number(String(v).trim()));
  return Number.isFinite(n) && n >= 1 ? Math.min(MAX_QTY, n) : 1;
};

export function WishHeart({ id, className = "heart" }: { id: number; className?: string }) {
  const { wish, toggleWish } = useStore();
  const [pop, setPop] = useState(0);
  const on = wish.has(id);
  return (
    <button
      key={pop}
      className={className + (pop ? " pop" : "")}
      aria-pressed={on}
      aria-label={(on ? "Remove from" : "Add to") + " wishlist"}
      onClick={(e) => { e.preventDefault(); toggleWish(id); setPop((n) => n + 1); }}
    >
      <IcHeart size={18} />
    </button>
  );
}

/** − qty + and the Add button. */
export function QtyInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="qty2">
      <button type="button" aria-label="Decrease quantity" onClick={() => onChange(String(Math.max(1, qn(value) - 1)))}>−</button>
      <input
        type="number"
        min={1}
        max={MAX_QTY}
        value={value}
        aria-label={label}
        onChange={(e) => {
          let c = e.target.value.split(/[.,]/)[0].replace(/[^0-9]/g, "").slice(0, 3);
          if (c !== "" && +c > MAX_QTY) c = String(MAX_QTY);
          onChange(c);
        }}
        onBlur={() => onChange(String(qn(value)))}
      />
      <button type="button" aria-label="Increase quantity" onClick={() => onChange(String(Math.min(MAX_QTY, qn(value) + 1)))}>+</button>
    </div>
  );
}

export function CardBuy({ id, name, out, img, price }: { id: number; name: string; out: boolean; img: string; price: number }) {
  const { add, inCart } = useStore();
  const [q, setQ] = useState("1");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const n = inCart(id);
  return (
    <div className="pc-buy">
      <QtyInput value={q} onChange={setQ} label={`Quantity for ${name}`} />
      <button
        className={"addbtn" + (state === "done" ? " done" : "")}
        disabled={out || state === "busy"}
        aria-label={out ? "Sold out" : `Add ${name} to cart${n ? ` (${n} already in cart)` : ""}`}
        onClick={async () => {
          const want = qn(q);
          setQ("1");
          setState("busy");
          const added = await add({ id, name, img, price }, want);
          setState(added > 0 ? "done" : "idle");
          clearTimeout(t.current);
          t.current = setTimeout(() => setState("idle"), 1400);
        }}
      >
        {out ? "Sold out" : state === "busy" ? <><span className="mz-spin" />Adding</> : state === "done" ? <><IcCheck />Added</> : <><IcAdd />Add</>}
        {!out && n > 0 && state === "idle" && <span className="mz-incart" title={`${n} in your cart`}>{n}</span>}
      </button>
    </div>
  );
}
