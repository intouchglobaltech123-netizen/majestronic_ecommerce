"use client";
import { useRef, useState } from "react";
import { ProductCard, type CardData } from "../product/ProductCard";

/** "Curated for makers": tabbed horizontal product rail. */
export function Rail({ tabs }: { tabs: { name: string; items: CardData[] }[] }) {
  const [i, setI] = useState(0);
  const tr = useRef<HTMLDivElement>(null);
  const by = (dir: number) => tr.current?.scrollBy({ left: dir * tr.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section className="rail lux" aria-labelledby="railT">
      <div className="wrap">
        <div className="lux-head">
          <div><p className="kicker">The collection</p><h2 id="railT">Curated for makers</h2></div>
          <div className="railtabs" role="tablist" id="railTabs">
            {tabs.map((t, j) => (
              <button key={t.name} role="tab" aria-selected={i === j} onClick={() => { setI(j); if (tr.current) tr.current.scrollLeft = 0; }}>
                {t.name}
              </button>
            ))}
          </div>
        </div>
        <div className="railwrap">
          <button className="railbtn prev" aria-label="Scroll left" onClick={() => by(-1)}>‹</button>
          <div className="railtrack" id="railTrack" ref={tr}>
            {tabs[i].items.map((p, k) => <ProductCard key={p.id} p={p} i={k} />)}
          </div>
          <button className="railbtn next" aria-label="Scroll right" onClick={() => by(1)}>›</button>
        </div>
      </div>
    </section>
  );
}
