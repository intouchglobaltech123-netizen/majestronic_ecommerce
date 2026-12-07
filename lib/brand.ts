// Business details used across the site. Change them here only.
export const BRAND = {
  name: "MAJESTRONICZ",
  phone: "+91 63795 60289",
  phoneHref: "tel:+916379560289",
  whatsapp: "916379560289",
  email: "majestroniczonline@gmail.com",
  hours: "Monday to Saturday, 10:00 AM to 8:00 PM. Closed Sundays.",
  jurisdiction: "the courts located in Erode, Tamil Nadu",
  address: "10, Nachiappa 2nd St, Natchiyappa Colony, Kottai, Erode 638001, Tamil Nadu",
  waChannel: "https://www.whatsapp.com/channel/0029VbBJMVTHLHQgOnxjtY0G",
  site: process.env.NEXT_PUBLIC_SITE_URL ?? "https://majestronic-ecommerce.vercel.app",
} as const;

/** wa.me link, optionally with a pre-filled message. */
export const waLink = (text?: string) =>
  `https://wa.me/${BRAND.whatsapp}${text ? "?text=" + encodeURIComponent(text) : ""}`;
