"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const L: [string, string][] = [["/admin", "Dashboard"], ["/admin/orders", "Orders"], ["/admin/products", "Products"], ["/admin/customers", "Customers"]];

export function AdminNav() {
  const p = usePathname();
  return (
    <nav className="adm-nav">
      {L.map(([h, l]) => <Link key={h} href={h} className={(h === "/admin" ? p === h : p.startsWith(h)) ? "on" : ""}>{l}</Link>)}
      <Link href="/">← Store</Link>
    </nav>
  );
}
