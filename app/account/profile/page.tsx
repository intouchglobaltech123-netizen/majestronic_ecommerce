import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/api";
import { ProfileForm } from "@/components/account/Bits";

export const metadata: Metadata = { title: "Login & security", robots: { index: false } };

export default async function Profile() {
  const u = await requireUser("/account/profile");
  return (
    <div className="page light" data-page="profile">
      <div className="wrap pagepad narrow">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/account">Your account</Link><span>/</span><b>Login &amp; security</b></nav>
        <h1 className="ptitle">Login &amp; security</h1>
        <ProfileForm me={{ name: u.name, phone: u.phone, email: u.email }} />
      </div>
    </div>
  );
}
