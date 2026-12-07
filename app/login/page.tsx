import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/api";
import { AuthForms } from "@/components/account/AuthForms";
import { Steps } from "@/components/checkout/Steps";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function Login({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const raw = typeof sp.next === "string" ? sp.next : "/account";
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/account";
  if (await getMe()) redirect(next);
  return (
    <div className="page light" data-page="login">
      <div className="wrap pagepad">
        {next === "/checkout" && (
          <>
            <Steps at={1} />
            <p className="mz-note">🛒 Your cart is saved. Sign in, or create an account in 30 seconds, to choose your delivery address and pay.</p>
          </>
        )}
        <div className="auth">
        <aside className="auth-side">
          <Link className="as-brand" href="/"><img src="/logo-mark.png" alt="" width={52} height={34} /><b>MAJESTRONICZ</b></Link>
          <h2>Build smarter.<br /><em>Shop faster.</em></h2>
          <ul>
            <li><i>📦</i><div><b>Track every order</b><span>From placed to delivered.</span></div></li>
            <li><i>📍</i><div><b>Saved addresses</b><span>Check out in a few taps.</span></div></li>
            <li><i>♡</i><div><b>Wishlist &amp; cart</b><span>Ready when you come back.</span></div></li>
          </ul>
          <div className="as-pics"><img src="/hd/hd-48.webp" alt="" /><img src="/hd/hd-31.webp" alt="" /><img src="/hd/hd-04.webp" alt="" /></div>
        </aside>
        <AuthForms next={next} initial={sp.tab === "up" ? "up" : "in"} />
      </div></div>
    </div>
  );
}
