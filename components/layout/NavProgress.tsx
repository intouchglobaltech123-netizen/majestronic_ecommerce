"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** Thin bar at the top that starts the moment a link is clicked, so the site never feels stuck. */
export function startProgress() {
  window.dispatchEvent(new Event("mz:nav-start"));
}

export function NavProgress() {
  const pathname = usePathname();
  const params = useSearchParams();
  const [w, setW] = useState(0);
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const safety = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const start = () => {
      clearInterval(timer.current);
      clearTimeout(safety.current);
      setOn(true);
      setW(12);
      timer.current = setInterval(() => setW((x) => (x < 85 ? x + (85 - x) * 0.12 : x)), 180);
      safety.current = setTimeout(() => { clearInterval(timer.current); setOn(false); setW(0); }, 12000);
    };
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      start();
    };
    document.addEventListener("click", click, true);
    window.addEventListener("mz:nav-start", start);
    return () => { document.removeEventListener("click", click, true); window.removeEventListener("mz:nav-start", start); };
  }, []);

  // New page arrived: finish the bar.
  useEffect(() => {
    clearInterval(timer.current);
    clearTimeout(safety.current);
    setW(100);
    const t = setTimeout(() => { setOn(false); setW(0); }, 280);
    return () => clearTimeout(t);
  }, [pathname, params]);

  return <div className="mz-progress" aria-hidden="true" style={{ width: `${w}%`, opacity: on ? 1 : 0 }} />;
}
