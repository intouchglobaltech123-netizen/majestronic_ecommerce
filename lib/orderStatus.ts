// Customer-facing wording for order states (shared by account pages, order page and admin).
export const STEPS = ["Placed", "Confirmed", "Shipped", "Delivered"] as const;

export const STATUS_LABEL: Record<string, string> = {
  PLACED: "Placed – we will call to confirm",
  PENDING_PAYMENT: "Waiting for payment",
  PAYMENT_REVIEW: "Payment being checked",
  CONFIRMED: "Confirmed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

/** Index into STEPS for the progress tracker. */
export const stepOf = (s: string) => ({ CONFIRMED: 1, SHIPPED: 2, DELIVERED: 3 })[s] ?? 0;

export const PAY_LABEL: Record<string, string> = { PAYTM: "UPI (Paytm)", UPI: "UPI", BANK: "Bank transfer", COD: "Cash on Delivery" };
