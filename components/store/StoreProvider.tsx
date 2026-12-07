"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/lib/client";
import { rs } from "@/lib/money";
import type { CartChange, CartView, Me } from "@/lib/types";

type User = Me | null;
type Toast = { id: number; msg: string; label?: string; href?: string } | null;
export type AddItem = { id: number; name: string; img: string; price: number };
type Added = { item: AddItem; qty: number; error?: string } | null;

type Store = {
  ready: boolean;
  user: User;
  cart: CartView;
  wish: Set<number>;
  toast: Toast;
  added: Added;
  drawer: boolean;
  bump: number;
  setDrawer: (open: boolean) => void;
  showToast: (msg: string, label?: string, href?: string) => void;
  hideToast: () => void;
  closeAdded: () => void;
  add: (item: AddItem, qty: number) => Promise<number>;
  setQty: (productId: number, qty: number) => Promise<void>;
  inCart: (productId: number) => number;
  toggleWish: (productId: number) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const EMPTY: CartView = { lines: [], count: 0, subtotal: 0 };
const Ctx = createContext<Store | null>(null);
const WISH_KEY = "mz-wish"; // same key as the old site, so saved items carry over
const OLD_CART_KEY = "majestronicz-cart"; // old site's cart: moved into the server cart once

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User>(null);
  const [cart, setCart] = useState<CartView>(EMPTY);
  const [wish, setWish] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<Toast>(null);
  const [added, setAdded] = useState<Added>(null);
  const [drawer, setDrawer] = useState(false);
  const [bump, setBump] = useState(0);
  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const addedT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pathname = usePathname();
  const router = useRouter();

  const refresh = useCallback(async () => {
    try {
      const [me, c] = await Promise.all([api<{ user: Me | null }>("/auth/me"), api<CartView>("/cart")]);
      setUser(me.user);
      setCart(c);
    } finally {
      setReady(true);
    }
  }, []);

  // First load: session, cart, wishlist, and any cart left over from the old site.
  useEffect(() => {
    try {
      setWish(new Set((JSON.parse(localStorage.getItem(WISH_KEY) || "[]") as unknown[]).filter((x): x is number => Number.isInteger(x))));
    } catch {}
    (async () => {
      let old: Record<string, number> = {};
      try {
        old = JSON.parse(localStorage.getItem(OLD_CART_KEY) || "{}");
      } catch {}
      const ids = Object.entries(old).filter(([k, v]) => /^\d+$/.test(k) && Number(v) >= 1);
      if (ids.length) {
        localStorage.removeItem(OLD_CART_KEY);
        for (const [k, v] of ids) await api("/cart/items", { body: { productId: Number(k), delta: Math.min(99, Math.floor(Number(v))) } }).catch(() => {});
      }
      await refresh().catch(() => {});
    })();
  }, [refresh]);

  // Close overlays when the page changes.
  useEffect(() => {
    setDrawer(false);
    setAdded(null);
  }, [pathname]);

  const hideToast = useCallback(() => setToast(null), []);
  const showToast = useCallback((msg: string, label?: string, href?: string) => {
    clearTimeout(toastT.current);
    setToast({ id: Date.now(), msg, label, href });
    toastT.current = setTimeout(() => setToast(null), 3200);
  }, []);
  const closeAdded = useCallback(() => setAdded(null), []);

  const inCart = useCallback((id: number) => cart.lines.find((l) => l.productId === id)?.qty ?? 0, [cart]);

  /** Adds to the cart. The badge updates immediately; the server then confirms (or corrects) it. */
  const add = useCallback(async (item: AddItem, qty: number) => {
    setCart((c) => ({ ...c, count: c.count + qty, subtotal: c.subtotal + qty * item.price }));
    setBump((b) => b + 1);
    clearTimeout(addedT.current);
    let r: CartChange;
    try {
      r = await api<CartChange>("/cart/items", { body: { productId: item.id, delta: qty } });
    } catch (e) {
      await refresh().catch(() => {});
      setAdded({ item, qty: 0, error: e instanceof Error ? e.message : "Could not add to cart." });
      addedT.current = setTimeout(() => setAdded(null), 5000);
      return 0;
    }
    setCart(r.cart);
    setAdded(r.ok ? { item, qty: r.added } : { item, qty: r.added, error: r.error ?? "Could not add to cart." });
    addedT.current = setTimeout(() => setAdded(null), r.ok ? 4500 : 6000);
    return r.added;
  }, [refresh]);

  const setQty = useCallback(async (productId: number, qty: number) => {
    // optimistic
    setCart((c) => {
      const lines = c.lines.flatMap((l) => (l.productId !== productId ? [l] : qty > 0 ? [{ ...l, qty: Math.min(qty, l.stock || qty) }] : []));
      return { ...c, lines, count: lines.reduce((s, l) => s + l.qty, 0), subtotal: lines.reduce((s, l) => s + l.qty * l.price, 0) };
    });
    try {
      const r = await api<CartChange>("/cart/items", { body: { productId, qty } });
      setCart(r.cart);
      if (!r.ok && r.error) showToast(r.error);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not update the cart.");
      refresh().catch(() => {});
    }
  }, [showToast, refresh]);

  const toggleWish = useCallback((id: number) => {
    setWish((prev) => {
      const next = new Set(prev);
      const on = !next.has(id);
      if (on) next.add(id);
      else next.delete(id);
      try {
        localStorage.setItem(WISH_KEY, JSON.stringify([...next]));
      } catch {}
      showToast(on ? "Saved to wishlist" : "Removed from wishlist", on ? "View wishlist" : undefined, on ? "/wishlist" : undefined);
      return next;
    });
  }, [showToast]);

  const signOut = useCallback(async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    await refresh().catch(() => {});
    showToast("You are signed out");
    router.push("/");
    router.refresh();
  }, [refresh, router, showToast]);

  const value = useMemo(
    () => ({ ready, user, cart, wish, toast, added, drawer, bump, setDrawer, showToast, hideToast, closeAdded, add, setQty, inCart, toggleWish, refresh, signOut }),
    [ready, user, cart, wish, toast, added, drawer, bump, showToast, hideToast, closeAdded, add, setQty, inCart, toggleWish, refresh, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
}

/** Short messages (wishlist, sign-out, errors). */
export function ToastView() {
  const { toast, hideToast } = useStore();
  const router = useRouter();
  return (
    <div className={"toast" + (toast ? " on" : "")} id="toast" role="status" aria-live="polite">
      {toast && (
        <>
          <span>{toast.msg}</span>
          {toast.label && toast.href && (
            <button onClick={() => { hideToast(); router.push(toast.href!); }}>{toast.label}</button>
          )}
        </>
      )}
    </div>
  );
}

/** "Added to cart" panel: what was added, cart total, and the two next steps. */
export function AddedPanel() {
  const { added, closeAdded, cart, setDrawer } = useStore();
  if (!added) return null;
  const { item, qty, error } = added;
  return (
    <div className="mz-added" role="status" aria-live="polite">
      <div className="hd">
        {error ? <span className="err">{qty > 0 ? `Added ${qty}. ${error}` : error}</span> : <span>✓ Added to your cart</span>}
        <button aria-label="Close" onClick={closeAdded}>×</button>
      </div>
      <div className="it">
        <img src={item.img} alt="" />
        <div><p>{item.name}</p><small>{qty > 0 ? `${qty} × ${rs(item.price)}` : "Not added"}</small></div>
      </div>
      <div className="sum"><span>Cart: {cart.count} item{cart.count === 1 ? "" : "s"}</span><b>{rs(cart.subtotal)}</b></div>
      <div className="bt">
        <button className="v" onClick={() => { closeAdded(); setDrawer(true); }}>View cart</button>
        <Link className="c" href="/checkout" onClick={closeAdded}>Checkout →</Link>
      </div>
    </div>
  );
}
