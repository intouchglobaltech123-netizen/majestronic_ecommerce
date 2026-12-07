"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export type HeroChip = { k: string; img: string; name: string; href: string; price: string };

const FACTS = [
  "Free shipping in Tamil Nadu on prepaid orders of ₹999 or more", "Cash on Delivery across India", "Dispatch in 24 to 48 hours",
  "Order before 5 PM for same-day processing", "Pan-India shipping", "Tracking on WhatsApp",
];

/** Circuit-board hero: LCD offer, robot car, product chips and animated copper traces (ported from the old site). */
export function PcbHero({ chips, carHref }: { chips: HeroChip[]; carHref: string }) {
  const root = useRef<HTMLElement>(null);
  const router = useRouter();
  const cap = chips[0];

  // LCD typing effect
  useEffect(() => {
    const ls = [...(root.current?.querySelectorAll<HTMLElement>(".lcd-l") ?? [])];
    if (!ls.length) return;
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (f: () => void, ms: number) => timers.push(setTimeout(() => alive && f(), ms));
    const run = () => {
      ls.forEach((l) => { l.textContent = ""; l.classList.remove("cur"); });
      let i = 0;
      const next = () => {
        if (i >= ls.length) { ls[ls.length - 1].classList.add("cur"); later(run, 6000); return; }
        const l = ls[i], t = l.dataset.t ?? "";
        let j = 0;
        l.classList.add("cur");
        const tick = () => {
          l.textContent = t.slice(0, ++j);
          if (j < t.length) later(tick, 55);
          else { l.classList.remove("cur"); i++; later(next, 220); }
        };
        tick();
      };
      next();
    };
    later(run, 1600);
    return () => { alive = false; timers.forEach(clearTimeout); };
  }, []);

  // Copper traces from the LCD / chip strip to the pads around the car (desktop only)
  useEffect(() => {
    const el = root.current!;
    const svg = el.querySelector<SVGSVGElement>("#pcSvg")!;
    const NS = "http://www.w3.org/2000/svg";
    let first = true;
    const draw = () => {
      if (innerWidth <= 1000) { svg.innerHTML = ""; return; }
      const R = el.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${R.width} ${R.height}`);
      svg.innerHTML = "";
      const pads: Record<string, [number, number]> = {};
      el.querySelectorAll<HTMLElement>(".pad").forEach((p) => {
        const r = p.getBoundingClientRect();
        pads[p.dataset.a!] = [r.left + r.width / 2 - R.left, r.top + r.height / 2 - R.top];
      });
      const cs = [el.querySelector<HTMLElement>(".chip.lcdonly"), el.querySelector<HTMLElement>(".pc-mq"), el.querySelector<HTMLElement>(".pc-mq")];
      const map: [number, string][] = [[0, "l1"], [1, "r1"], [2, "r2"]];
      map.forEach(([ci, pa], k) => {
        const c = cs[ci];
        if (!c || !pads[pa]) return;
        const r = c.getBoundingClientRect();
        const left = c.dataset.pin === "r";
        const x1 = left ? r.right - R.left : r.left - R.left;
        const y1 = r.top + r.height * (c.classList.contains("pc-mq") ? (k === 1 ? 0.3 : 0.7) : 0.5) - R.top;
        const [x2, y2] = pads[pa];
        const mid = x1 + (x2 - x1) * 0.45, dy = y2 - y1;
        const dx = Math.sign(x2 - x1) * Math.min(Math.abs(dy), Math.abs(x2 - mid) * 0.8);
        const d = `M${x1} ${y1}H${mid}L${mid + dx} ${y1 + Math.sign(dy) * Math.abs(dx)}V${y2}H${x2}`;
        const path = document.createElementNS(NS, "path");
        path.setAttribute("d", d);
        path.setAttribute("class", "tr" + (first ? " draw" : ""));
        path.id = "pct" + k;
        svg.append(path);
        path.style.setProperty("--l", String(path.getTotalLength()));
        if (first) path.style.animationDelay = 0.5 + k * 0.12 + "s";
        const v = document.createElementNS(NS, "circle");
        v.setAttribute("cx", String(x1)); v.setAttribute("cy", String(y1)); v.setAttribute("r", "5"); v.setAttribute("class", "via");
        svg.append(v);
        const pu = document.createElementNS(NS, "circle");
        pu.setAttribute("r", "4"); pu.setAttribute("class", "pulse");
        pu.innerHTML = `<animateMotion dur="${2 + k * 0.35}s" begin="${first ? 2.2 + k * 0.1 : 0}s" repeatCount="indefinite" keyPoints="${left ? "0;1" : "1;0"}" keyTimes="0;1" calcMode="linear"><mpath href="#pct${k}"/></animateMotion>`;
        svg.append(pu);
      });
      first = false;
    };
    const run = () => requestAnimationFrame(draw);
    const t0 = setTimeout(run, 2300);
    let rt: ReturnType<typeof setTimeout>;
    const onResize = () => { clearTimeout(rt); rt = setTimeout(run, 150); };
    addEventListener("resize", onResize);
    const img = el.querySelector<HTMLImageElement>(".pc-car img")!;
    if (!img.complete) img.addEventListener("load", run, { once: true });
    return () => { clearTimeout(t0); clearTimeout(rt); removeEventListener("resize", onResize); };
  }, []);

  const chip = (c: HeroChip, dup: boolean) => (
    <Link key={c.k + dup} className={"chip prod mq" + (dup ? " dup" : "")} data-k={c.k} href={c.href} title={c.name}
      aria-label={dup ? undefined : "View " + c.name} aria-hidden={dup || undefined} tabIndex={dup ? -1 : undefined}>
      <i className="led"></i>
      <div className="pi"><img src={c.img} alt={c.name} /></div>
      <span className="mqi"><b>{c.name}</b><em>{c.price}</em></span>
    </Link>
  );

  return (
    <section className="pc" id="pcb" aria-label="Majestronicz offer" ref={root}>
      <div className="pc-tex" aria-hidden="true"></div>
      <div className="pc-silk" aria-hidden="true">
        <span style={{ left: "3%", top: "16%" }}>U1 · MAJESTRONICZ</span>
        <span style={{ right: "3%", top: "16%" }}>REV 2.6 · ERODE TN</span>
        <span style={{ left: "41%", bottom: "6%" }}>J1 · 4WD-DRIVE</span>
        <span style={{ left: "3%", bottom: "4%" }}>C12 ⏚</span>
        <span style={{ right: "3%", bottom: "4%" }}>+5V ▸ GND</span>
      </div>
      <svg className="pc-svg" id="pcSvg" aria-hidden="true"></svg>
      <div className="pc-grid">
        <div className="pc-col">
          <Link className="chip big lcdm lcdonly" data-pin="r" href="/shop" aria-label="Free shipping across Tamil Nadu on prepaid orders of ₹999 or more — shop now">
            <div className="lcd"><div className="lcd-scr">
              <span className="lcd-tg">TAMIL NADU PREPAID OFFER</span>
              <p className="lcd-l" data-t="FREE SHIPPING"></p>
              <p className="lcd-l y" data-t="ACROSS TAMIL NADU"></p>
              <p className="lcd-l s" data-t="ON PREPAID ORDERS OF ₹999 OR MORE"></p>
              <span className="lcd-btn">SHOP NOW →</span>
              <small className="lcd-tc">Prepaid orders only. Terms apply.</small>
            </div></div>
          </Link>
        </div>
        <div className="pc-car">
          <div className="pc-cbox">
            <div className="pc-plate"></div>
            <div className="pc-tags" id="pcTags" aria-hidden="true"></div>
            <img className="pc-carimg" id="pcHero" src="/rc-car.webp" alt="4WD Arduino Robot Car Kit" title="4WD Arduino Robot Car Kit"
              fetchPriority="high" style={{ cursor: "pointer" }} onClick={() => router.push(carHref)} />
            <i className="pad" data-a="l2" style={{ left: "12%", top: "80%" }}></i>
            <i className="pad" data-a="l1" style={{ left: "10%", top: "36%" }}></i>
            <i className="pad" data-a="r1" style={{ left: "84%", top: "32%" }}></i>
            <i className="pad" data-a="r2" style={{ left: "80%", top: "80%" }}></i>
          </div>
          {cap && <Link className="pc-cap" id="pcCap" href={cap.href}><b>{cap.name}</b><span>{cap.price}</span><i>View →</i></Link>}
        </div>
        <div className="pc-col">
          <div className="pc-mq" data-pin="l"><div className="pc-mqt">{chips.map((c) => chip(c, false))}{chips.map((c) => chip(c, true))}</div></div>
        </div>
      </div>
      <div className="marq" aria-hidden="true"><div id="marq">{[...FACTS, ...FACTS].map((f, i) => <span key={i}>{f}</span>)}</div></div>
    </section>
  );
}
