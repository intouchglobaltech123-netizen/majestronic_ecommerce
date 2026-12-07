// Shipping rules, shared by the cart page (estimate) and the server (final charge).
export const FREE_SHIP_MIN = 99900; // ₹999, Tamil Nadu prepaid only
export const SHIP_TN = 4900; // ₹49
export const SHIP_OTHER = 7900; // ₹79
export const MAX_QTY = 99;

export type PayMethodName = "PAYTM" | "UPI" | "BANK" | "COD";

export function shippingFor(subtotal: number, state: string | null | undefined, pay: PayMethodName) {
  const tn = state === "Tamil Nadu";
  if (tn && pay !== "COD" && subtotal >= FREE_SHIP_MIN) return 0;
  return tn ? SHIP_TN : SHIP_OTHER;
}

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;
