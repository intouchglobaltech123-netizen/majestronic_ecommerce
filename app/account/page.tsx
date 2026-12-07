import type { Metadata } from "next";
import Link from "next/link";
import { requireUser, userApi } from "@/lib/api";
import { waLink } from "@/lib/brand";
import { CartWishCounts, SignOut } from "@/components/account/Bits";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default async function Account() {
  const u = await requireUser("/account");
  const [orders, addresses] = await Promise.all([userApi<unknown[]>("/orders").then((x) => x.length), userApi<unknown[]>("/addresses").then((x) => x.length)]);
  return (
    <div className="page light" data-page="account">
      <div className="wrap pagepad">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><b>Your account</b></nav>
        <div className="acc-head">
          <div><p className="kicker">Your account</p><h1 id="accHello">Hello, {u.name.split(" ")[0]}</h1><p id="accMeta" className="sub">{[u.phone, u.email].filter(Boolean).join(" · ")}</p></div>
          <SignOut />
        </div>
        <div className="acc-grid">
          <Link className="acc-tile" href="/account/orders"><i>📦</i><b>Your orders</b><span id="accOrders">{orders ? `${orders} order${orders > 1 ? "s" : ""} · track or buy again` : "No orders yet"}</span></Link>
          <Link className="acc-tile" href="/account/addresses"><i>📍</i><b>Your addresses</b><span id="accAddr">{addresses ? `${addresses} saved` : "Add an address for delivery"}</span></Link>
          <Link className="acc-tile" href="/cart"><i>🛒</i><b>Your cart</b><span id="acCart2"><CartWishCounts which="cart" /></span></Link>
          <Link className="acc-tile" href="/wishlist"><i>♡</i><b>Your wishlist</b><span id="acWish"><CartWishCounts which="wish" /></span></Link>
          <Link className="acc-tile" href="/account/profile"><i>👤</i><b>Login &amp; security</b><span>Edit name, mobile, email and password</span></Link>
          <a className="acc-tile" href={waLink()} target="_blank" rel="noopener"><i>💬</i><b>Customer service</b><span>Chat with us on WhatsApp</span></a>
          {u.role === "ADMIN" && <Link className="acc-tile" href="/admin"><i>🛠</i><b>Admin panel</b><span>Orders, payments, products and stock</span></Link>}
        </div>
      </div>
    </div>
  );
}
