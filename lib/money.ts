// All amounts are integers in paise (₹1 = 100 paise).
const fmt = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 99900 -> "₹999.00" */
export const rs = (paise: number) => "₹" + fmt.format(paise / 100);

/** 99900 -> "999" (for WhatsApp / UPI messages) */
export const rupees = (paise: number) => (paise / 100).toFixed(paise % 100 ? 2 : 0);

export const onSale = (p: { price: number; mrp: number | null }) =>
  !!(p.mrp && p.mrp > p.price && Math.round((1 - p.price / p.mrp) * 100) >= 1);

export const pctOff = (p: { price: number; mrp: number | null }) =>
  p.mrp ? Math.round((1 - p.price / p.mrp) * 100) : 0;
