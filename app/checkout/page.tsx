import type { Metadata } from "next";
import { requireUser, userApi } from "@/lib/api";
import type { Address } from "@/lib/types";
import { CheckoutView } from "@/components/checkout/CheckoutView";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function Checkout() {
  const u = await requireUser("/checkout");
  const addresses = await userApi<Address[]>("/addresses");
  return <CheckoutView addresses={addresses} me={{ name: u.name, phone: u.phone }} />;
}
