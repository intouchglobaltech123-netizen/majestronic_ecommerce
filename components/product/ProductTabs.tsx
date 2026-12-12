"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type Tab = { id: string; label: string; count?: number; body: ReactNode };

/** Side-by-side tabs. Every panel is in the HTML (hidden until chosen), so search engines see all of it.
    A link to #<tab id> opens that tab. */
export function ProductTabs({ tabs }: { tabs: Tab[] }) {
  const [cur, setCur] = useState(tabs[0].id);
  const bar = useRef<HTMLDivElement>(null);
  const ids = tabs.map((t) => t.id).join(",");

  useEffect(() => {
    const fromHash = () => {
      const id = location.hash.slice(1);
      if (!ids.split(",").includes(id)) return;
      setCur(id);
      bar.current?.scrollIntoView({ block: "start" });
    };
    fromHash();
    addEventListener("hashchange", fromHash);
    return () => removeEventListener("hashchange", fromHash);
  }, [ids]);

  const pick = (id: string) => {
    setCur(id);
    history.replaceState(history.state, "", location.pathname + location.search); // so the same #link works again
  };
  const onKey = (e: KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === cur), n = tabs.length;
    const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(tabs[to].id);
    document.getElementById("tab-" + tabs[to].id)?.focus();
  };

  return (
    <section className="px-info" aria-label="Product information">
      <div className="px-tabs" role="tablist" aria-label="Product information" ref={bar} onKeyDown={onKey}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" id={"tab-" + t.id} aria-controls={"panel-" + t.id} aria-selected={t.id === cur} tabIndex={t.id === cur ? 0 : -1} onClick={() => pick(t.id)}>
            {t.label}{!!t.count && <span>{t.count}</span>}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} className="px-panel" role="tabpanel" id={"panel-" + t.id} aria-labelledby={"tab-" + t.id} hidden={t.id !== cur} tabIndex={0}>
          {t.body}
        </div>
      ))}
    </section>
  );
}
