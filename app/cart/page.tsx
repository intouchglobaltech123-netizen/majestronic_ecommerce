import type { Metadata } from "next";
import { CartPageView } from "@/components/account/CartPageView";

export const metadata: Metadata = { title: "Shopping cart", robots: { index: false } };

export default function Cart() {
  return <CartPageView />;
}
