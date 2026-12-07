"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { IcSearch } from "../icons";
import { rs } from "@/lib/money";

type Hit = { href: string; name: string; img: string; price: number };
const PH = 'Search "Arduino Uno", "Sensors"...';

/** Header search with live suggestions and the typing placeholder from the old site. */
export function SearchBox({ inputRef }: { inputRef?: React.RefObject<HTMLInputElement | null> }) {
  const router = useRouter();
  const params = useSearchParams();
  const own = useRef<HTMLInputElement>(null);
  const input = inputRef ?? own;
  const [q, setQ] = useState(params.get("q") ?? "");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [open, setOpen] = useState(false);
  const [ph, setPh] = useState(PH);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => setQ(params.get("q") ?? ""), [params]);

  // Typing placeholder (skipped for reduced motion)
  const startType = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setPh(PH);
    clearTimeout(typing.current);
    let i = 0, dir = 1;
    const step = () => {
      i += dir;
      setPh(PH.slice(0, Math.max(0, i)) || " ");
      let d = dir > 0 ? 55 : 22;
      if (i >= PH.length) { dir = -1; d = 2200; } else if (i <= 7 && dir < 0) { dir = 1; d = 500; }
      typing.current = setTimeout(step, d);
    };
    step();
  };
  const stopType = () => { clearTimeout(typing.current); setPh(PH); };
  useEffect(() => { startType(); return () => clearTimeout(typing.current); }, []);

  // Debounced suggestions
  useEffect(() => {
    const term = q.trim();
    if (!term) { setHits(null); return; }
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/catalog/suggest?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => r.json())
        .then((d: { hits: Hit[] }) => setHits(d.hits))
        .catch(() => {});
    }, 120);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  const run = () => {
    const term = q.trim().toLowerCase();
    setOpen(false);
    input.current?.blur();
    router.push(term ? `/search?q=${encodeURIComponent(term)}` : "/search");
  };

  return (
    <form className="search" id="searchForm" role="search" autoComplete="off" onSubmit={(e) => { e.preventDefault(); run(); }}>
      <label htmlFor="hq" className="sr">Search products</label>
      <IcSearch size={18} className="sic" />
      <input
        id="hq"
        ref={input}
        type="search"
        placeholder={ph}
        value={q}
        maxLength={80}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => { stopType(); setOpen(true); }}
        onBlur={() => { setTimeout(() => setOpen(false), 180); if (!q) startType(); }}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      />
      <button className="sgo" type="submit">Search</button>
      <div className="suggest" id="suggest" hidden={!open || !q.trim() || !hits}>
        {hits && (
          <>
            {hits.length ? (
              hits.map((h) => (
                <Link key={h.href} href={h.href} onClick={() => setOpen(false)}>
                  <span><img className="ph" src={h.img} alt={h.name} loading="lazy" decoding="async" /></span>
                  <small>{h.name}</small>
                  <em>{rs(h.price)}</em>
                </Link>
              ))
            ) : (
              <div className="none">No products match “{q.trim()}”.</div>
            )}
            <a className="all" href="/search" onClick={(e) => { e.preventDefault(); run(); }}>
              View all results for “{q.trim()}” →
            </a>
          </>
        )}
      </div>
    </form>
  );
}
