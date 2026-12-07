"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Site-wide motion from the old store.js: 3D tilt on tiles, fade-in on scroll, coverflow on the home rail.
const TILT = ".cat2,.ctile,.sc-card,.st,.trust-grid>div,.p3steps li";
const REVEAL = '[data-page="home"] .trust-grid>div,[data-page="home"] .cat2,.cw,.lux-head,.featured .card2,.eco,.jb,.p3steps li';

export function Effects() {
  const pathname = usePathname();

  useEffect(() => {
    const RM = matchMedia("(prefers-reduced-motion: reduce)").matches, FINE = matchMedia("(pointer:fine)").matches;
    if (RM || !FINE) return;
    let cur: HTMLElement | null = null;
    const reset = () => { if (cur) { cur.style.transform = ""; cur.classList.remove("t3d"); cur = null; } };
    const move = (e: PointerEvent) => {
      const el = (e.target as Element).closest?.<HTMLElement>(TILT) ?? null;
      if (cur && cur !== el) reset();
      if (!el || el.closest('.page:not([data-page="home"]):not([data-page="print-3d"])')) return;
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const k = el.matches(".sc-card") ? 6 : el.matches(".card2,.ctile") ? 10 : 8;
      el.classList.add("t3d");
      el.style.setProperty("--gx", x * 100 + "%");
      el.style.setProperty("--gy", y * 100 + "%");
      el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * k}deg) rotateY(${(x - 0.5) * k}deg) translateZ(10px)`;
      cur = el;
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", reset);
    return () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", reset); };
  }, []);

  useEffect(() => {
    const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = new WeakSet<Element>(); // per run, so a re-run re-observes anything still hidden
    const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: 0.12 });
    const mark = () =>
      document.querySelectorAll<HTMLElement>(REVEAL).forEach((el, i) => {
        if (el.classList.contains("in") || seen.has(el)) return;
        seen.add(el);
        el.style.setProperty("--d", (i % 4) * 90 + "ms");
        if (!RM) el.classList.add("rv");
        io.observe(el);
      });
    mark();
    const mo = new MutationObserver(mark);
    mo.observe(document.body, { childList: true, subtree: true });

    // Coverflow on the home rail
    const tr = document.getElementById("railTrack");
    let mo2: MutationObserver | null = null;
    const flow = () => {
      if (!tr) return;
      const c = tr.getBoundingClientRect(), mid = c.left + c.width / 2;
      tr.querySelectorAll<HTMLElement>(".card2").forEach((k) => {
        const r = k.getBoundingClientRect(), d = Math.max(-1, Math.min(1, (r.left + r.width / 2 - mid) / (c.width / 2)));
        k.style.setProperty("--ry", (-d * 14).toFixed(2) + "deg");
        k.style.setProperty("--tz", (-Math.abs(d) * 40).toFixed(1) + "px");
      });
    };
    const onScroll = () => requestAnimationFrame(flow);
    if (tr && !RM) {
      tr.addEventListener("scroll", onScroll, { passive: true });
      addEventListener("resize", flow);
      mo2 = new MutationObserver(onScroll);
      mo2.observe(tr, { childList: true });
      setTimeout(flow, 300);
    }
    return () => {
      // Anything we hid but never revealed must not stay invisible.
      document.querySelectorAll(".rv:not(.in)").forEach((el) => el.classList.add("in"));
      io.disconnect(); mo.disconnect(); mo2?.disconnect();
      tr?.removeEventListener("scroll", onScroll);
      removeEventListener("resize", flow);
    };
  }, [pathname]);

  return null;
}
