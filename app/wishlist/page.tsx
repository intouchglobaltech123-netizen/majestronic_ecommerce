import type { Metadata } from "next";
import { WishlistView } from "@/components/account/WishlistView";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function Wishlist() {
  return <WishlistView />;
}
