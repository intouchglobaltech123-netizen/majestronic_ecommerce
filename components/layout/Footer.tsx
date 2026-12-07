import Link from "next/link";
import { BRAND, waLink } from "@/lib/brand";
import { IcWhatsApp } from "../icons";

export function Footer() {
  return (
    <footer className="foot card-foot">
      <div className="wrap">
        <div className="cf-card">
          <div className="cf-top">
            <Link className="cf-brand" href="/">
              <img src="/logo-mark.png" alt="" width={58} height={38} />
              <span><b>MAJESTRONICZ</b><i>Electronics · Robotics · STEM</i></span>
            </Link>
            <a className="cf-cta" href={BRAND.waChannel} target="_blank" rel="noopener">
              <span className="cf-ic"><IcWhatsApp /></span>Join WhatsApp channel
            </a>
          </div>
          <div className="cf-cols">
            <div>
              <h4>Shop</h4>
              <ul>
                <li><Link href="/shop">All products</Link></li>
                <li><Link href="/category/kids-diy-kits">Kids DIY Kits</Link></li>
                <li><Link href="/category/diy-robotic-kits">DIY Robotic Kits</Link></li>
                <li><Link href="/print-3d">3D Print</Link></li>
                <li><Link href="/search">Search</Link></li>
              </ul>
            </div>
            <div>
              <h4>Help</h4>
              <ul>
                <li><Link href="/contact">Contact information</Link></li>
                <li><Link href="/policies/shipping">Shipping policy</Link></li>
                <li><Link href="/policies/refund">Refund policy</Link></li>
                <li><Link href="/policies/privacy">Privacy policy</Link></li>
                <li><Link href="/policies/terms">Terms of service</Link></li>
              </ul>
            </div>
            <div className="cf-reach">
              <h4>Reach us</h4>
              <a href={waLink()} target="_blank" rel="noopener"><small>WhatsApp</small>{BRAND.phone}</a>
              <a href={`mailto:${BRAND.email}`}><small>Email</small>{BRAND.email}</a>
              <Link href="/contact"><small>Stores</small>Erode · Coimbatore · Chennai</Link>
            </div>
            <div className="cf-deal">
              <h4>Deals + Gifts</h4>
              <p>Get exclusive discounts, new-product updates and surprise gifts on our WhatsApp channel.</p>
            </div>
          </div>
        </div>
        <p className="cf-copy">© {new Date().getFullYear()} MAJESTRONICZ. All rights reserved.</p>
      </div>
    </footer>
  );
}

export function WhatsAppFloat() {
  return (
    <a className="wafloat" href={waLink("Hi Majestronicz, I have a question about a product.")} target="_blank" rel="noopener" aria-label="Chat with Majestronicz on WhatsApp">
      <span className="watip">Chat with us</span>
      <span className="wadot"><IcWhatsApp gold /></span>
    </a>
  );
}
