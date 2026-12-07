import type { Metadata } from "next";
import Link from "next/link";
import { requireUser, userApi } from "@/lib/api";
import type { Address } from "@/lib/types";
import { AddressBook } from "@/components/account/AddressBook";

export const metadata: Metadata = { title: "Your addresses", robots: { index: false } };

export default async function Addresses() {
  const u = await requireUser("/account/addresses");
  const list = await userApi<Address[]>("/addresses");
  return (
    <div className="page light" data-page="addresses">
      <div className="wrap pagepad">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/account">Your account</Link><span>/</span><b>Your addresses</b></nav>
        <h1 className="ptitle">Your addresses</h1>
        <AddressBook list={list} me={{ name: u.name, phone: u.phone }} />
      </div>
    </div>
  );
}
