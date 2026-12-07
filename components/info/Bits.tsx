"use client";
import { useState } from "react";
import { waLink } from "@/lib/brand";

export function ShippingEstimate() {
  const [zone, setZone] = useState<"tn" | "oth">("tn");
  const [pay, setPay] = useState<"pre" | "cod">("pre");
  const seg = <T extends string>(v: T, set: (x: T) => void, opts: [T, string][], label: string) => (
    <div className="seg" role="group" aria-label={label}>
      {opts.map(([k, l]) => <button key={k} aria-pressed={v === k} onClick={() => set(k)}>{l}</button>)}
    </div>
  );
  return (
    <div className="est2" id="est2">
      <b>Delivery estimate</b>
      {seg(zone, setZone, [["tn", "Tamil Nadu"], ["oth", "Other states"]], "Destination")}
      {seg(pay, setPay, [["pre", "Prepaid"], ["cod", "Cash on Delivery"]], "Payment")}
      <div><big id="eta">{pay === "cod" ? "10 to 15" : zone === "tn" ? "2 to 3" : "3 to 5"}</big> <span>working days</span></div>
      <small id="etaNote">{(pay === "cod" ? "COD orders are confirmed by phone before dispatch. " : "") + (zone === "tn" && pay === "pre" ? "Free shipping on orders of ₹999 or more." : "Shipping is calculated at checkout.")}</small>
    </div>
  );
}

export function Toc({ items }: { items: string[] }) {
  return (
    <nav className="toc" aria-label="On this page">
      {items.map((h, i) => (
        <a key={i} href={`#s${i}`} onClick={(e) => {
          e.preventDefault();
          document.getElementById("s" + i)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        }}>{h}</a>
      ))}
    </nav>
  );
}

export function WaForm() {
  return (
    <form className="waform" id="waForm" onSubmit={(e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const g = (n: string) => (f.elements.namedItem(n) as HTMLInputElement).value.trim();
      const m = `Hi Majestronicz, this is ${g("wfName")}.` + (g("wfOrder") ? ` Order: ${g("wfOrder")}.` : "") + `\n${g("wfMsg")}`;
      window.open(waLink(m), "_blank", "noopener");
    }}>
      <h2>Send us a message</h2>
      <p>This opens WhatsApp with your message filled in, ready to send to +91 63795 60289.</p>
      <div className="wf2"><label>Name<input id="wfName" name="wfName" required autoComplete="name" /></label><label>Order number (optional)<input id="wfOrder" name="wfOrder" /></label></div>
      <label>Message<textarea id="wfMsg" name="wfMsg" rows={4} required /></label>
      <button className="buybtn" type="submit">Continue on WhatsApp</button>
    </form>
  );
}
