// Shapes returned by the backend API (backend/src). Money is in paise.
export type CardData = { id: number; href: string; name: string; cat: string; price: number; mrp: number | null; out: boolean; img: string; img2: string | null };
export type CartLine = { productId: number; qty: number; name: string; href: string; img: string; cat: string; price: number; mrp: number | null; stock: number };
export type CartView = { cartId?: string | null; lines: CartLine[]; count: number; subtotal: number };
export type CartChange = { ok: boolean; error: string | null; added: number; cart: CartView };
export type Me = { id: string; name: string; phone: string; email: string | null; role: "CUSTOMER" | "ADMIN" };
export type Address = { id: string; name: string; phone: string; line1: string; line2: string; city: string; state: string; pin: string; isDefault: boolean };
export type AddressSnapshot = Omit<Address, "id" | "isDefault">;
export type ProductDetails = { intro: string; specs?: [string, string][]; features?: string[]; contents: string[]; learn?: string[] };
export type Product = {
  id: number; slug: string; href: string; name: string; displayName: string | null; summary: string; description: string;
  details: ProductDetails | null; brand: string | null; price: number; mrp: number | null; stock: number; out: boolean;
  images: string[]; videos: string[]; documents: { title: string; url: string }[]; category: { name: string; slug: string }; related: CardData[];
};
export type Listing = {
  title: string; q: string; sort: string; inS: boolean; outS: boolean; from: number | null; to: number | null; total: number;
  baseCount: number; nIn: number; nOut: number; maxPrice: number; page: number; pages: number; items: CardData[];
};
export type CatalogMeta = {
  total: number;
  categories: { name: string; slug: string; count: number }[];
  collections: { title: string; slug: string; image: string | null; count: number }[];
  sorts: [string, string][];
};
export type OrderSummary = {
  orderNo: string; status: string; payMethod: string; total: number; createdAt: string; shipTo: string;
  items: { productId: number; name: string; qty: number; price: number; img: string | null; href: string }[];
};
export type OrderDetail = {
  orderNo: string; status: string; payMethod: string; subtotal: number; shipping: number; total: number; address: AddressSnapshot;
  payBy: string | null; createdAt: string; courier: string | null; trackingNo: string | null;
  items: { id: number; productId: number; name: string; qty: number; price: number; img: string | null }[];
  submittedUtr: string | null; lastRejection: string | null; events: { id: number; at: string; message: string }[];
  paytmFailed?: boolean; paidVia?: string | null;
  pay: null | { kind: "PAYTM" } | { kind: "UPI"; upiId: string | null; link?: string; qrSvg?: string } | { kind: "BANK"; name: string; account: string; ifsc: string; bankName: string };
};
