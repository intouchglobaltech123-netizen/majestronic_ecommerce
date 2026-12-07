"use client";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ProductCard, type CardData } from "../product/ProductCard";
import { SearchBox } from "../layout/SearchBox";
import { rs } from "@/lib/money";
import { waLink } from "@/lib/brand";

export type CatalogData = {
  crumb: string;
  title: string;
  q: string;
  isSearch: boolean;
  activeKey: string; // chip that is highlighted ("" for none)
  chips: { key: string; href: string; label: string; count: number }[];
  collections: { href: string; label: string; count: number }[];
  sorts: readonly (readonly [string, string])[];
  sort: string;
  inS: boolean;
  outS: boolean;
  from: number | null;
  to: number | null;
  total: number;
  baseCount: number;
  nIn: number;
  nOut: number;
  maxPrice: number;
  page: number;
  pages: number;
  items: CardData[];
};

export function CatalogView({ d }: { d: CatalogData }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [busy, startTransition] = useTransition();
  const [side, setSide] = useState(false);
  const [mega, setMega] = useState(false);
  const [mg, setMg] = useState(0);
  const [sortOpen, setSortOpen] = useState(false);
  const [from, setFrom] = useState(d.from === null ? "" : String(d.from));
  const [to, setTo] = useState(d.to === null ? "" : String(d.to));
  const priceT = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => { setFrom(d.from === null ? "" : String(d.from)); setTo(d.to === null ? "" : String(d.to)); }, [d.from, d.to]);
  useEffect(() => { setSide(false); setMega(false); }, [pathname]);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      const t = e.target as Element;
      if (!t.closest(".sortx")) setSortOpen(false);
      if (!t.closest("#mega,#allCat")) setMega(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setSortOpen(false); setMega(false); setSide(false); } };
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", esc); };
  }, []);

  /** Update URL params (filters reset to page 1). */
  const go = (patch: Record<string, string | null>, keepPage = false) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) v === null || v === "" ? p.delete(k) : p.set(k, v);
    if (!keepPage) p.delete("page");
    const s = p.toString();
    startTransition(() => router.replace(pathname + (s ? "?" + s : ""), { scroll: false }));
  };
  const pageHref = (n: number) => {
    const p = new URLSearchParams(params.toString());
    n <= 1 ? p.delete("page") : p.set("page", String(n));
    const s = p.toString();
    return pathname + (s ? "?" + s : "");
  };
  const toPage = (n: number) => {
    startTransition(() => router.push(pageHref(n), { scroll: false }));
    scrollTo({ top: 0, behavior: "smooth" });
  };
  const priceNum = (v: string) => {
    v = v.replace(/[^0-9.]/g, "");
    const k = v.indexOf(".");
    return k >= 0 ? v.slice(0, k + 1) + v.slice(k + 1).replace(/\./g, "") : v;
  };
  const onPrice = (f: string, t: string) => {
    setFrom(f); setTo(t);
    clearTimeout(priceT.current);
    priceT.current = setTimeout(() => go({ from: priceNum(f) || null, to: priceNum(t) || null }), 450);
  };
  const clear = (k: "inS" | "outS" | "price" | "all") =>
    go({
      ...(k === "inS" || k === "all" ? { in: null } : {}),
      ...(k === "outS" || k === "all" ? { out: null } : {}),
      ...(k === "price" || k === "all" ? { from: null, to: null } : {}),
    });

  const sortLabel = d.sorts.find(([k]) => k === d.sort)?.[1] ?? "Featured";
  const nums: (number | "…")[] = [];
  for (let n = 1; n <= d.pages; n++) {
    if (n === 1 || n === d.pages || Math.abs(n - d.page) <= 1) nums.push(n);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  const active: [("inS" | "outS" | "price"), string][] = [];
  if (d.inS) active.push(["inS", "In stock"]);
  if (d.outS) active.push(["outS", "Out of stock"]);
  if (d.from !== null || d.to !== null) active.push(["price", `${rs((d.from ?? 0) * 100)} – ${rs(d.to !== null ? d.to * 100 : d.maxPrice)}`]);
  const groups = [
    { name: "Categories", href: "/shop", items: d.chips.slice(1).map((c) => ({ href: c.href, label: c.label, count: c.count })) },
    { name: "Collections", href: "/shop", items: d.collections },
  ];

  return (
    <div className="page light" data-page="catalog">
      <div className="wrap pagepad">
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><b id="crumbCat">{d.crumb}</b></nav>
        <div className="cat-head">
          <nav className="catchips" id="catChips" aria-label="Categories">
            {d.chips.map((c) => <Link key={c.key} href={c.href} className={c.key === d.activeKey ? "on" : ""}>{c.key === "shop" ? "All" : c.label}</Link>)}
          </nav>
        </div>
        <div className="cat-layout">
          <aside className={"fside" + (side ? " open" : "")} id="fside" aria-label="Filters">
            <div className="fsh"><b>Filter</b><button className="x2" id="fclose" aria-label="Close filters" onClick={() => setSide(false)}>×</button></div>
            <details open className="fgrp">
              <summary>Categories</summary>
              <nav className="fcats" id="fcats" aria-label="Categories">
                {d.chips.map((c) => (
                  <Link key={c.key} href={c.href} className={c.key === d.activeKey ? "on" : ""}>
                    <span>{c.key === "shop" ? "All products" : c.label}</span><i>{c.count}</i>
                  </Link>
                ))}
              </nav>
            </details>
            <details open className="fgrp">
              <summary>Sort by</summary>
              <div className="fsort" id="fsort" role="radiogroup" aria-label="Sort by">
                {d.sorts.map(([k, l]) => (
                  <label key={k} className="fs-opt">
                    <input type="radio" name="fsort" value={k} checked={d.sort === k} onChange={() => go({ sort: k })} />
                    <span>{l}</span>
                  </label>
                ))}
              </div>
            </details>
            <details open className="fgrp">
              <summary>Availability</summary>
              <label className="ck"><input type="checkbox" id="avIn" checked={d.inS} onChange={(e) => go({ in: e.target.checked ? "1" : null })} /><span>In stock (<i id="nIn">{d.nIn}</i>)</span></label>
              <label className="ck"><input type="checkbox" id="avOut" checked={d.outS} onChange={(e) => go({ out: e.target.checked ? "1" : null })} /><span>Out of stock (<i id="nOut">{d.nOut}</i>)</span></label>
            </details>
            <details open className="fgrp">
              <summary>Price</summary>
              <p className="hint" id="maxHint">{d.baseCount ? `The highest price is ${rs(d.maxPrice)}` : ""}</p>
              <div className="prange">
                <label><span>Rs.</span><input type="number" id="pFrom" min={0} placeholder="From" inputMode="numeric" value={from} onChange={(e) => onPrice(e.target.value, to)} /></label>
                <label><span>Rs.</span><input type="number" id="pTo" min={0} placeholder="To" inputMode="numeric" value={to} onChange={(e) => onPrice(from, e.target.value)} /></label>
              </div>
            </details>
            <button className="reset" id="fReset" onClick={() => clear("all")}>Clear filters</button>
          </aside>
          {side && <div className="scrim open" onClick={() => setSide(false)} />}
          <div className={"cmain" + (busy ? " mz-busy" : "")} aria-busy={busy}>
            <div className="cat-bar">
              <button className="fopen" id="fopen" aria-controls="fside" onClick={() => setSide(true)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>Filter
              </button>
              <span className="ccount" id="catCount">{busy ? "Updating…" : `${d.total} ${d.total === 1 ? "product" : "products"}`}</span>
              <div className="searchslot" id="searchslot"><Suspense><SearchBox /></Suspense></div>
              <button className="catbtn" id="allCat" aria-expanded={mega} aria-controls="mega" onClick={(e) => { e.stopPropagation(); setMega(!mega); }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
                <span className="cl-full">All categories</span><span className="cl-short">Categories</span>
                <svg className="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </button>
              <div className={"sortx" + (sortOpen ? " open" : "")}>
                <button type="button" className="sx-btn" aria-haspopup="listbox" aria-expanded={sortOpen} onClick={(e) => { e.stopPropagation(); setSortOpen(!sortOpen); }}>
                  <span className="sx-k">Sort</span><span className="sx-v">{sortLabel}</span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="m6 9 6 6 6-6" /></svg>
                </button>
                <ul className="sx-list" role="listbox" hidden={!sortOpen}>
                  {d.sorts.map(([k, l]) => (
                    <li key={k} role="option" aria-selected={d.sort === k} onClick={() => { setSortOpen(false); go({ sort: k }); }}>
                      <span>{l}</span><i>✓</i>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mega" id="mega" hidden={!mega}>
                <div className="mgroups" id="mgroups" role="list">
                  {groups.map((g, i) => (
                    <button key={g.name} role="listitem" className={i === mg ? "on" : ""} onClick={() => setMg(i)} onMouseOver={() => matchMedia("(hover:hover)").matches && setMg(i)}>{g.name}</button>
                  ))}
                </div>
                <div className="mitems" id="mitems">
                  <div className="mh"><h3>{groups[mg].name}</h3><Link href={groups[mg].href}>View all products →</Link></div>
                  <div className="mlist">{groups[mg].items.map((it) => <Link key={it.href} href={it.href}>{it.label}<i>{it.count || ""}</i></Link>)}</div>
                </div>
              </div>
            </div>
            <div className="chipsrow" id="active">
              {active.map(([k, l]) => <button key={k} aria-label={`Remove filter ${l}`} onClick={() => clear(k)}>{l}</button>)}
            </div>
            <div className="cgrid4" id="grid" data-cols="4">
              {d.items.map((p, i) => <ProductCard key={p.id} p={p} i={i} />)}
            </div>
            <div className="empty" id="empty" hidden={d.total > 0}>
              {d.total === 0 &&
                (d.baseCount ? (
                  <><h3>No products match these filters</h3><p>Try a wider price range or clear the availability filter.</p><button className="addbtn inline" onClick={() => clear("all")}>Clear filters</button></>
                ) : d.isSearch ? (
                  <><h3>No results for “{d.q}”</h3><p>Check the spelling or try a shorter word, like “sensor” or “motor”.</p><Link className="addbtn inline" href="/shop">Browse all products</Link></>
                ) : (
                  <><h3>Nothing listed under {d.title} yet</h3><p>We may still have it in store. Ask on WhatsApp and we will check stock for you.</p><a className="addbtn inline" href={waLink(`Hi Majestronicz, do you have ${d.title} in stock?`)} target="_blank" rel="noopener">Ask on WhatsApp</a></>
                ))}
            </div>
            <nav className="pager" id="pager" aria-label="Pages">
              {d.pages > 1 && (
                <>
                  <button className="arrow" disabled={d.page === 1} aria-label="Previous page" onClick={() => toPage(d.page - 1)}>‹</button>
                  {nums.map((n, i) =>
                    n === "…" ? <span key={"g" + i} className="gap">…</span> : (
                      <button key={n} aria-current={n === d.page ? "page" : undefined} onClick={() => toPage(n)}>{n}</button>
                    ),
                  )}
                  <button className="arrow" disabled={d.page === d.pages} aria-label="Next page" onClick={() => toPage(d.page + 1)}>›</button>
                </>
              )}
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}
