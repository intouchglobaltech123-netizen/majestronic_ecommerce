import { orNotFound, publicApi } from "@/lib/api";
import type { CatalogMeta, Listing } from "@/lib/types";
import { CatalogView, type CatalogData } from "./CatalogView";

type Scope = { kind: "all" } | { kind: "category"; slug: string } | { kind: "collection"; slug: string } | { kind: "search"; q: string };
const FIRST = ["kids-diy-kits", "diy-robotic-kits"];

/** Shared server side of /shop, /category/[slug], /collection/[slug] and /search. */
export async function catalogPage(scope: Scope, sp: Record<string, string | string[] | undefined>) {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const qs = new URLSearchParams({ scope: scope.kind });
  if (scope.kind === "category" || scope.kind === "collection") qs.set("slug", scope.slug);
  if (scope.kind === "search") qs.set("q", scope.q);
  for (const k of ["sort", "page", "from", "to"]) {
    const v = one(k);
    if (v && /^[\w.]{1,12}$/.test(v)) qs.set(k, v);
  }
  if (one("in") === "1") qs.set("in", "true");
  if (one("out") === "1") qs.set("out", "true");

  const [r, meta] = await Promise.all([orNotFound(publicApi<Listing>(`/catalog/products?${qs}`, 60)), publicApi<CatalogMeta>("/catalog/meta")]);

  // Chip order from the old site: All, Kids DIY Kits, DIY Robotic Kits, then the other categories.
  const cats = [...FIRST.map((s) => meta.categories.find((x) => x.slug === s)).filter((x) => !!x), ...meta.categories.filter((x) => !FIRST.includes(x.slug))];
  const d: CatalogData = {
    crumb: scope.kind === "search" ? "Search" : r.title,
    title: r.title,
    q: r.q,
    isSearch: scope.kind === "search",
    activeKey: scope.kind === "all" ? "shop" : scope.kind === "category" ? scope.slug : "",
    chips: [
      { key: "shop", href: "/shop", label: "Products", count: meta.total },
      ...cats.map((x) => ({ key: x.slug, href: `/category/${x.slug}`, label: x.name, count: x.count })),
    ],
    collections: meta.collections.map((x) => ({ href: `/collection/${x.slug}`, label: x.title, count: x.count })),
    sorts: meta.sorts,
    sort: r.sort, inS: r.inS, outS: r.outS, from: r.from, to: r.to, total: r.total, baseCount: r.baseCount,
    nIn: r.nIn, nOut: r.nOut, maxPrice: r.maxPrice, page: r.page, pages: r.pages, items: r.items,
  };
  return <CatalogView d={d} />;
}

export async function categoryTitle(kind: "category" | "collection", slug: string) {
  const meta = await publicApi<CatalogMeta>("/catalog/meta");
  return kind === "category" ? meta.categories.find((x) => x.slug === slug)?.name : meta.collections.find((x) => x.slug === slug)?.title;
}
