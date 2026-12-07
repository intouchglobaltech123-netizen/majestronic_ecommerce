import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { DocNav } from "@/components/info/DocNav";
import { WaForm } from "@/components/info/Bits";

export const metadata: Metadata = {
  title: "Contact Information",
  description: "Contact Majestronicz: phone, WhatsApp, email and store addresses in Erode, Coimbatore and Chennai.",
};

const BOXES: [string, string, React.ReactNode, string][] = [
  ["hl", "Phone and WhatsApp", <a key="p" href={BRAND.phoneHref}>{BRAND.phone}</a>, "Calls and WhatsApp messages for orders, COD confirmation and delivery status."],
  ["", "Email", <a key="e" href={`mailto:${BRAND.email}`}>{BRAND.email}</a>, "For damage claims, include photos and the unboxing video."],
  ["", "Business hours", "Monday to Saturday", "10:00 AM to 8:00 PM. Closed on Sundays."],
  ["", "Erode (head office)", "Majestronicz, Erode", BRAND.address],
  ["", "Coimbatore store", "Town Hall, Coimbatore", "2nd Floor, 703/1, Oppanakara St., Town Hall, Coimbatore 641001"],
  ["", "Chennai store", <a key="c" href="tel:+916374555100">+91 63745 55100</a>, "Shop FF-12, First Floor, Anjuman Shopping Arcade, 846 Mount Road, Chennai 600002"],
  ["", "Cash on Delivery", "Across India", "Every COD order is confirmed by phone before dispatch."],
  ["", "Free shipping", "Tamil Nadu, prepaid", "On prepaid orders of ₹999 or more."],
];

export default function Contact() {
  return (
    <div className="page light" data-page="contact">
      <div className="wrap pagepad">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><b>Contact Information</b></nav>
        <div className="doc">
          <DocNav cur="/contact" />
          <div>
            <h1 className="ptitle">Contact Information</h1>
            <p className="lead">Have your order number ready. Call or message for cancellations, Cash on Delivery confirmation and delivery status.</p>
            <div className="ctgrid" id="ctgrid">
              {BOXES.map(([c, k, b, p]) => <div key={k} className={"ctbox " + c}><span>{k}</span><b>{b}</b><p>{p}</p></div>)}
            </div>
            <WaForm />
          </div>
        </div>
      </div>
    </div>
  );
}
