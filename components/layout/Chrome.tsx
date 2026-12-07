"use client";
import Link from "next/link";
import { createContext, Suspense, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "../store/StoreProvider";
import { SearchBox } from "./SearchBox";
import { IcBag, IcHeart, IcSearch, IcUser } from "../icons";
import { rs } from "@/lib/money";

// Header, mobile menu, utility bar and page-level body classes.
// Markup and class names match the old site so the existing CSS applies unchanged.

export const isCatalogPath = (p: string) => p === "/shop" || p === "/search" || p.startsWith("/category/") || p.startsWith("/collection/");

const Menu = createContext<{ open: boolean; setOpen: (v: boolean) => void }>({ open: false, setOpen: () => {} });

export function ChromeProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  return <Menu.Provider value={{ open, setOpen }}>{children}</Menu.Provider>;
}

const LINKS: [string, string, string][] = [
  ["/", "home", "Home"],
  ["/shop", "shop", "Shop"],
  ["/print-3d", "print-3d", "3D Print"],
  ["/account/orders", "orders", "Track Order"],
  ["/contact", "contact", "Contact"],
];
const DROP: [string, string, string][] = [
  ...LINKS.slice(0, 4),
  ["/cart", "cart", "Cart"],
  ["/wishlist", "wishlist", "Wishlist"],
  ["/contact", "contact", "Contact"],
];

function activeKey(p: string) {
  if (p === "/") return "home";
  if (isCatalogPath(p) || p.startsWith("/product/")) return "shop";
  if (p.startsWith("/account/orders") || p.startsWith("/order/")) return "orders";
  return p.split("/")[1];
}

export function Header() {
  const pathname = usePathname();
  const { open, setOpen } = useContext(Menu);
  const { user, signOut } = useStore();
  const [solid, setSolid] = useState(false);
  const key = activeKey(pathname);

  useEffect(() => {
    const on = () => setSolid(scrollY > 40);
    on();
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);

  return (
    <header className={"nav" + (solid ? " solid" : "") + (open ? " open" : "")} id="nav">
      <div className="toprow">
        <Link className="brand bx stk" href="/" aria-label="Majestronicz home">
          <img src="/logo-mark.png" alt="" width={58} height={38} />
          <b>MAJESTRONICZ</b>
        </Link>
        <div className="navwrap">
          <span className="plate t t1"></span><span className="plate t t2"></span><span className="plate t t3"></span><span className="plate t t4"></span>
          <span className="plate b b1"></span><span className="plate b b2"></span><span className="plate b b3"></span>
          <nav className="bar" aria-label="Main">
            {LINKS.map(([href, k, label]) => (
              <Link key={k} className={"cell link" + (key === k ? " on" : "")} href={href} data-r={k} aria-current={key === k ? "page" : undefined}>
                {label}
              </Link>
            ))}
            <button className="cell menucell" id="menuBtn" aria-expanded={open} aria-controls="navDrop" aria-label="Menu" onClick={() => setOpen(!open)}>
              <span className="mb-ic" aria-hidden="true"><i></i><i></i><i></i></span>
              <span className="sr">Menu</span>
            </button>
          </nav>
          <div className="drop" id="navDrop">
            {DROP.map(([href, k, label], i) => (
              <Link key={i} href={href} data-r={k} className={key === k ? "on" : undefined}>{label}</Link>
            ))}
            <div className="mz-drop-who">{user ? `Signed in as ${user.name}` : "Your account"}</div>
            {user ? (
              <>
                <Link data-r="acc" href="/account/orders">My orders</Link>
                <Link data-r="acc" href="/account/addresses">My addresses</Link>
                <Link data-r="acc" href="/account/profile">Profile &amp; password</Link>
                {user.role === "ADMIN" && <Link data-r="acc" href="/admin">Admin panel</Link>}
                <a data-r="acc" href="#" onClick={(e) => { e.preventDefault(); signOut(); }}>Sign out</a>
              </>
            ) : (
              <>
                <Link data-r="acc" href={`/login?next=${encodeURIComponent(pathname)}`}>Sign in</Link>
                <Link data-r="acc" href={`/login?tab=up&next=${encodeURIComponent(pathname)}`}>Create account</Link>
              </>
            )}
          </div>
        </div>
        <HeaderActions />
      </div>
    </header>
  );
}

/** Search, account, wishlist and cart: the same controls in the same place on every page. */
function HeaderActions() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, ready, cart, wish, setDrawer, bump, signOut } = useStore();
  const [acc, setAcc] = useState(false);
  const [pop, setPop] = useState(false);
  const accRef = useRef<HTMLDivElement>(null);

  useEffect(() => setAcc(false), [pathname]);
  useEffect(() => {
    if (!acc) return;
    const close = (e: MouseEvent) => { if (!accRef.current?.contains(e.target as Node)) setAcc(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAcc(false);
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", esc); };
  }, [acc]);
  useEffect(() => {
    if (!bump) return;
    setPop(true);
    const t = setTimeout(() => setPop(false), 460);
    return () => clearTimeout(t);
  }, [bump]);

  const focusSearch = () => {
    const i = document.getElementById("hq");
    if (i && i.offsetParent !== null) {
      i.scrollIntoView({ block: "center" });
      i.focus();
      return;
    }
    router.push("/search");
    setTimeout(() => document.getElementById("hq")?.focus(), 400);
  };

  return (
    <div className="mz-act">
      <button className="mz-ic" aria-label="Search products" title="Search" onClick={focusSearch}><IcSearch size={19} /></button>
      <div className={"mz-acc mz-hide-sm" + (acc ? " open" : "")} ref={accRef}>
        <button className="mz-acc-btn" aria-haspopup="menu" aria-expanded={acc} onClick={(e) => { e.stopPropagation(); setAcc(!acc); }} title={user ? "Your account" : "Sign in"}>
          <IcUser size={19} />
          <span className="lbl">{!ready ? "Account" : user ? "Hi, " + user.name.split(" ")[0] : "Sign in"}</span>
        </button>
        {acc && (
          <div className="mz-menu" role="menu">
            {user ? (
              <>
                <div className="who"><b>{user.name}</b>{user.phone}</div>
                <Link href="/account" role="menuitem">👤 My account</Link>
                <Link href="/account/orders" role="menuitem">📦 My orders</Link>
                <Link href="/account/addresses" role="menuitem">📍 My addresses</Link>
                <Link href="/account/profile" role="menuitem">🔒 Profile &amp; password</Link>
                {user.role === "ADMIN" && <Link href="/admin" role="menuitem">🛠 Admin panel</Link>}
                <div className="sep" />
                <button role="menuitem" onClick={() => signOut()}>↩ Sign out</button>
              </>
            ) : (
              <>
                <div className="who"><b>Welcome!</b>Sign in to track orders and check out faster.</div>
                <Link className="primary" href={`/login?next=${encodeURIComponent(pathname)}`} role="menuitem">Sign in</Link>
                <Link href={`/login?tab=up&next=${encodeURIComponent(pathname)}`} role="menuitem">New here? Create an account</Link>
                <div className="sep" />
                <Link href="/account/orders" role="menuitem">📦 Track an order</Link>
              </>
            )}
          </div>
        )}
      </div>
      <Link className="mz-ic mz-hide-sm" href="/wishlist" aria-label={`Wishlist, ${wish.size} saved`} title="Wishlist">
        <IcHeart size={19} />
        {wish.size > 0 && <span className="mz-badge">{wish.size}</span>}
      </Link>
      <button className="mz-cart" aria-label={`Cart, ${cart.count} items`} title="Cart" onClick={() => setDrawer(true)}>
        <IcBag size={19} />
        <span className="mz-cart-t mz-hide-sm">Cart<b>{rs(cart.subtotal)}</b></span>
        {cart.count > 0 && <span className={"mz-badge" + (pop ? " bump" : "")} id="cartCount">{cart.count}</span>}
      </button>
    </div>
  );
}

/** Bar under the header holding the search box (catalog pages show it in the filter bar instead). */
export function Utilbar() {
  const pathname = usePathname();
  const { open } = useContext(Menu);
  return (
    <div className={"utilbar" + (open ? " open" : "")} id="utilbar">
      <div className="wrap ub">
        {!isCatalogPath(pathname) && (
          <Suspense>
            <SearchBox />
          </Suspense>
        )}
      </div>
    </div>
  );
}

/** Keeps body classes and the --navh CSS variable in sync with the current page, as the old router did. */
export function BodyState() {
  const pathname = usePathname();
  useEffect(() => {
    const b = document.body.classList;
    const cat = isCatalogPath(pathname);
    b.toggle("is-home", pathname === "/");
    b.toggle("is-cat", cat);
    b.toggle("show-ic", cat);
    const setNavH = () => {
      const nav = document.getElementById("nav");
      if (nav) document.documentElement.style.setProperty("--navh", nav.offsetHeight + "px");
    };
    setNavH();
    addEventListener("resize", setNavH);
    const foot = document.querySelector("footer.card-foot");
    const io = foot ? new IntersectionObserver((es) => es.forEach((e) => b.toggle("at-foot", e.isIntersecting)), { threshold: 0 }) : null;
    if (foot) io!.observe(foot);
    return () => {
      removeEventListener("resize", setNavH);
      io?.disconnect();
    };
  }, [pathname]);
  return null;
}

/** Old links used #hash routes (/#product-12, /#cart, /#cat-sensors...). Send them to the new pages. */
export function LegacyHashRedirect() {
  const router = useRouter();
  useEffect(() => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (!h) return;
    const simple: Record<string, string> = {
      home: "/", shop: "/shop", wishlist: "/wishlist", account: "/account", login: "/login", orders: "/account/orders",
      addresses: "/account/addresses", profile: "/account/profile", cart: "/cart", checkout: "/checkout",
      "print-3d": "/print-3d", contact: "/contact", terms: "/policies/terms", privacy: "/policies/privacy",
      refund: "/policies/refund", shipping: "/policies/shipping", "kids-diy-kits": "/category/kids-diy-kits",
      "diy-robotic-kit": "/category/diy-robotic-kits",
    };
    let to: string | null = simple[h] ?? null;
    let m: RegExpMatchArray | null;
    if (!to && (m = h.match(/^product-(\d+)$/))) to = `/product/${m[1]}`;
    else if (!to && (m = h.match(/^cat-(.+)$/))) to = `/category/${m[1]}`;
    else if (!to && (m = h.match(/^c-(.+)$/))) to = `/collection/${m[1]}`;
    else if (!to && (m = h.match(/^search(?:\?q=(.*))?$/))) to = `/search${m[1] ? "?q=" + encodeURIComponent(m[1]) : ""}`;
    if (to && pathnameIsRoot()) router.replace(to);
  }, [router]);
  return null;
}
const pathnameIsRoot = () => location.pathname === "/";
