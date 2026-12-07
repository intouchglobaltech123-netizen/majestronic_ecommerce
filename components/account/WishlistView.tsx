"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { useStore } from "../store/StoreProvider";
import { ProductCard, type CardData } from "../product/ProductCard";

export function WishlistView() {
  const { wish } = useStore();
  const [items, setItems] = useState<CardData[] | null>(null);
  const key = [...wish].join(",");
  useEffect(() => {
    if (!wish.size) { setItems([]); return; }
    api<CardData[]>(`/catalog/by-ids?ids=${[...wish].join(",")}`).then(setItems).catch(() => setItems([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const list = (items ?? []).filter((p) => wish.has(p.id));
  return (
    <div className="page light" data-page="wishlist">
      <div className="wrap pagepad">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><b>Wishlist</b></nav>
        <div className="cat-head"><h1>Wishlist</h1><span className="ccount" id="wlCount">{list.length ? `${list.length} saved ${list.length === 1 ? "item" : "items"}` : ""}</span></div>
        <div className="cgrid4" id="wlGrid">{list.map((p, i) => <ProductCard key={p.id} p={p} i={i} />)}</div>
        <div className="empty" id="wlEmpty" hidden={items === null || list.length > 0}>
          <h3>Your wishlist is empty</h3>
          <p>Tap the heart on any product to save it here.</p>
          <Link className="addbtn inline" href="/shop">Continue shopping</Link>
        </div>
      </div>
    </div>
  );
}
