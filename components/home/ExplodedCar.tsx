"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

// Exploded view: each part is a cut-out placed in a 1500x837 space (b = x, y, w, h).
// o: the point the part scales around. dx/dy/sc: where it sits inside the assembled car, so parts start
// exactly where they are in the closed car and lift out from there. lift: extra spacing when fully open.
const PARTS = [
  { f: "/rc-p0.webp", b: [627.9, 32.2, 115.6, 87.2], o: [685.7, 75.8], dx: -96.5, dy: 551.5, sc: 1, lift: 24, st: 0.1, lx: 763, ly: 76, t: "HC-SR04 ultrasonic sensor", href: "/category/sensors", tip: "Sensors" },
  { f: "/rc-p1.webp", b: [623.5, 86.6, 235.5, 179.3], o: [741.2, 176.2], dx: -8.7, dy: 377.1, sc: 1, lift: 16, st: 0.13, lx: 872, ly: 218, t: "Sensor shield + jumper wires", href: "/category/modules", tip: "Modules" },
  { f: "/rc-p2.webp", b: [624.1, 256.7, 235.5, 113.3], o: [741.9, 313.3], dx: -8.7, dy: 301.3, sc: 1, lift: 9, st: 0.16, lx: 872, ly: 316, t: "Arduino", href: "/category/dev-boards", tip: "Dev boards" },
  { f: "/rc-p3.webp", b: [516.2, 331.9, 458.4, 210.3], o: [745.4, 437.0], dx: -3.3, dy: 176.6, sc: 1, lift: 4, st: 0.19, lx: 987, ly: 427, t: "Acrylic deck + battery box", href: "/category/diy-robotic-kits", tip: "Robot kits" },
  { f: "/rc-p4.webp", b: [472.6, 510.6, 556.0, 300.3], o: [750.6, 660.8], dx: 0.0, dy: 0.0, sc: 1, lift: 0, st: 0, lx: 1047, ly: 654, t: "4WD chassis, gear motors, wheels", href: "/category/motors-and-wheels", tip: "Motors and wheels" },
];
const IW = 1500, IH = 837;
const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const out = (t: number) => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const curve = (f: number) => (f < 0.06 ? 0 : f < 0.4 ? ease((f - 0.06) / 0.34) : f < 0.56 ? 1 : f < 0.9 ? 1 - ease((f - 0.56) / 0.34) : 0);

/** Robot car that comes apart as you scroll (ported unchanged from the old site). */
export function ExplodedCar() {
  const trackRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const track = trackRef.current!;
    const stage = track.querySelector<HTMLElement>("#stage")!;
    const rig = track.querySelector<HTMLElement>("#rig")!;
    const outer = track.querySelector<HTMLElement>("#outer")!;
    const scan = track.querySelector<HTMLElement>("#scan")!;
    const partEls = PARTS.map((_, i) => track.querySelector<HTMLElement>(`.part[data-i="${i}"]`)!);
    const coEls = [...track.querySelectorAll<HTMLElement>(".co")];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let p = 0, rx = 0, trx = 0, raf = 0;
    const t0 = performance.now();
    const scrollF = () => { const r = track.getBoundingClientRect(); return clamp(-r.top / (track.offsetHeight - innerHeight)); };

    const frame = (now: number) => {
      const t = (now - t0) / 1000;
      const target = reduce ? 1 : curve(scrollF());
      p += (target - p) * (reduce ? 1 : 0.16);
      trx = Math.sin(t * 0.8) * 2;
      rx += (trx - rx) * 0.12;
      stage.style.setProperty("--p", p.toFixed(4));
      stage.style.setProperty("--rx", rx.toFixed(2));
      const W = rig.offsetWidth, Hs = rig.offsetHeight, k = W / IW;
      const tx = innerWidth <= 860 ? 0 : Math.round(((1 - p) * 0.21 - p * 0.05) * W);
      const ty = Math.round(innerWidth <= 860 ? 0.22 * Hs : (p * 0.04 - 0.02) * Hs);
      const zr = 1 + 0.18 * (1 - ease(clamp(p / 0.45)));
      rig.style.transform = `translate(${tx}px,${ty}px) scale(${zr.toFixed(4)})`;
      const c = ease(p / 0.1);
      outer.style.opacity = (1 - c).toFixed(3);
      const show = Math.min(1, c * 2.2).toFixed(3);
      PARTS.forEach((q, i) => {
        const s = i === 4 ? 1 : out((p - q.st) / 0.6);
        const x = Math.round(q.dx * k * (1 - s)), y = Math.round(q.dy * k * (1 - s) - q.lift * k * s), z = q.sc + (1 - q.sc) * s;
        partEls[i].style.transform = `translate(${x}px,${y}px)` + (z < 0.999 ? ` scale(${z.toFixed(4)})` : "");
        partEls[i].style.opacity = show;
        coEls[i]?.classList.toggle("on", p > 0.8 + i * 0.02);
      });
      scan.style.opacity = (Math.sin(clamp(p / 0.6) * Math.PI) * 0.9).toFixed(3);
      scan.style.transform = `scaleX(${(1 + p * 2).toFixed(2)})`;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="track" id="track" style={{ height: "260vh" }} ref={trackRef}>
      <div className="stage" id="stage" style={{ ["--p" as string]: ".2", ["--rx" as string]: 0, ["--rz" as string]: 0 }}>
        <div className="scene" id="scene">
          <div className="shot" id="rig" role="img" aria-label="A 4WD Arduino robot car that comes apart as you scroll: the ultrasonic sensor, sensor shield, Arduino UNO and upper deck lift off the chassis, then settle back together.">
            <div className="halo" aria-hidden="true"></div>
            <div className="floor" aria-hidden="true"></div>
            <div id="parts">
              {PARTS.map((q, i) => (
                <img key={i} className="part" data-i={i} src={q.f} alt="" draggable={false} decoding="async"
                  style={{
                    left: `${(q.b[0] / IW) * 100}%`, top: `${(q.b[1] / IH) * 100}%`, width: `${(q.b[2] / IW) * 100}%`, height: `${(q.b[3] / IH) * 100}%`,
                    transformOrigin: `${((q.o[0] - q.b[0]) / q.b[2]) * 100}% ${((q.o[1] - q.b[1]) / q.b[3]) * 100}%`, zIndex: 10 - i,
                  }} />
              )).reverse()}
            </div>
            <img className="outer" id="outer" src="/rc-car.webp" alt="" draggable={false} fetchPriority="high"
              style={{ left: "31.580%", top: "55.795%", width: "36.847%", height: "40.956%" }} />
            <div className="callouts" id="callouts">
              {PARTS.map((q, i) => (
                <div key={i} className="co" data-i={i} style={{ left: `${(q.lx / IW) * 100}%`, top: `${((q.ly - q.lift) / IH) * 100}%` }}>
                  <i></i>
                  <button aria-label={"Shop " + q.tip} onClick={() => router.push(q.href)}>
                    <b>{i + 1}</b><span>{q.t}</span><small>SHOP →</small>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="scan" id="scan"></div>
        <div className="promo" id="promo">
          <p className="eyebrow">Tamil Nadu prepaid offer</p>
          <h1>Free shipping</h1>
          <p className="sub">Across Tamil Nadu</p>
          <p className="cond">On prepaid orders of ₹999 or more</p>
          <Link className="shopnow" href="/shop">Shop now</Link>
          <p className="fine">Prepaid orders only. Terms apply.</p>
        </div>
        <div className="scrollhint" aria-hidden="true"><i></i>Scroll</div>
      </div>
    </div>
  );
}
