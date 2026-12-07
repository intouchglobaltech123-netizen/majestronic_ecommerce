import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, waLink } from "@/lib/brand";

export const metadata: Metadata = {
  title: "3D Print",
  description: "Custom 3D printing on request from Majestronicz. Send your model file and get a quote on WhatsApp.",
};

export default function Print3D() {
  return (
    <div className="page light" data-page="print-3d">
      <section className="p3hero"><div className="wrap p3grid">
        <div>
          <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><b>3D Print</b></nav>
          <p className="kicker">Made to order</p>
          <h1 className="ptitle">Your idea,<br /><em>printed in layers.</em></h1>
          <p className="lead">Custom 3D prints on request. Send your model file with the size and quantity you need, and the team will reply with a quote.</p>
          <div className="p3btns">
            <a className="jb-btn" href={waLink("Hi Majestronicz, I need a quote for a 3D print.")} target="_blank" rel="noopener">Quote on WhatsApp</a>
            <a className="ghostbtn" href={`mailto:${BRAND.email}?subject=3D%20print%20quote`}>Email your file</a>
          </div>
        </div>
        <div className="p3art" aria-hidden="true"><div className="p3cube"><i></i><i></i><i></i><i></i><i></i><i></i></div><div className="p3bed"></div></div>
      </div></section>
      <section className="wrap p3steps">
        <p className="kicker">How it works</p>
        <ol>
          <li><span>01</span><b>Share your file</b><p>Send the model file on WhatsApp or email, with dimensions and quantity.</p></li>
          <li><span>02</span><b>Get a quote</b><p>The team confirms what can be printed and the price.</p></li>
          <li><span>03</span><b>Confirm and receive</b><p>Prints ship under the normal <Link href="/policies/shipping">shipping policy</Link>.</p></li>
        </ol>
      </section>
    </div>
  );
}
