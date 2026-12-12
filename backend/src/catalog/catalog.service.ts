import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { matchQ, relScore } from '../common/search.js';

// The catalog (~1,000 products) is loaded once and kept in memory; listing, filtering, sorting and search run on
// that copy, so browsing never waits on the database. It refreshes every minute, and immediately on this instance
// after an admin edit or an order (changed()). Checkout always re-checks real stock in the database.
export const PER_PAGE = 16;
const MEMO_MS = 60_000;

export type CardProduct = {
  id: number; slug: string; href: string; name: string; displayName: string | null; cat: string; catSlug: string;
  price: number; mrp: number | null; out: boolean; img: string; img2: string | null; brand: string | null;
  featured: number | null; summary: string;
};
export type Catalog = {
  products: CardProduct[];
  byId: Map<number, CardProduct>;
  categories: { name: string; slug: string; count: number }[];
  collections: { title: string; slug: string; image: string | null; ids: number[] }[];
};
export type Scope = { kind: 'all' } | { kind: 'category'; slug: string } | { kind: 'collection'; slug: string } | { kind: 'search'; q: string };

export const SORTS = [
  ['feat', 'Featured'], ['rel', 'Most relevant'], ['best', 'Popular picks'], ['az', 'Alphabetically, A-Z'],
  ['za', 'Alphabetically, Z-A'], ['lo', 'Price, low to high'], ['hi', 'Price, high to low'],
  ['old', 'Date, old to new'], ['new', 'Date, new to old'],
] as const;
export type SortKey = (typeof SORTS)[number][0];
export type ListParams = { sort?: string; page?: number; in?: boolean; out?: boolean; from?: number; to?: number };

export const productHref = (p: { id: number; slug: string }) => `/product/${p.id}-${p.slug}`;
export const card = (p: CardProduct) => ({ id: p.id, href: p.href, name: p.name, cat: p.cat, price: p.price, mrp: p.mrp, out: p.out, img: p.img, img2: p.img2 });

@Injectable()
export class CatalogService {
  private memo: { at: number; data: Promise<Catalog> } | null = null;
  // Search results (ids in relevance order) and product pages, per catalog version. Cleared on changed().
  private searchCache = new Map<string, number[]>();
  private productCache = new Map<number, { at: number; data: Promise<Awaited<ReturnType<CatalogService['loadProduct']>>> }>();
  private log = new Logger('Catalog');

  constructor(private db: PrismaService, private config: ConfigService) {}

  get(): Promise<Catalog> {
    if (!this.memo || Date.now() - this.memo.at > MEMO_MS) {
      const data = this.load();
      this.memo = { at: Date.now(), data };
      this.searchCache.clear();
      data.catch(() => (this.memo = null));
    }
    return this.memo.data;
  }

  /** Call after anything that changes products, prices or stock. Also tells the website to refresh its cached pages. */
  changed() {
    this.memo = null;
    this.searchCache.clear();
    this.productCache.clear();
    const url = this.config.get<string>('FRONTEND_REVALIDATE_URL');
    const secret = this.config.get<string>('REVALIDATE_SECRET');
    if (url && secret) {
      fetch(url, { method: 'POST', headers: { 'x-revalidate-secret': secret } }).catch((e) => this.log.warn(`frontend revalidate failed: ${e}`));
    }
  }

  private async load(): Promise<Catalog> {
    const [rows, cats, cols] = await Promise.all([
      this.db.product.findMany({
        where: { isActive: true },
        orderBy: { id: 'asc' },
        select: {
          id: true, slug: true, name: true, displayName: true, summary: true, price: true, mrp: true, stock: true,
          images: true, brand: true, featured: true, category: { select: { name: true, slug: true } },
        },
      }),
      this.db.category.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.db.collection.findMany({ orderBy: { sortOrder: 'asc' }, include: { products: { select: { productId: true } } } }),
    ]);
    const products: CardProduct[] = rows.map((r) => ({
      id: r.id, slug: r.slug, href: productHref(r), name: r.name, displayName: r.displayName, cat: r.category.name,
      catSlug: r.category.slug, price: r.price, mrp: r.mrp, out: r.stock <= 0, img: r.images[0] ?? '/logo-mark.png',
      img2: r.images[1] ?? null, brand: r.brand, featured: r.featured, summary: r.summary,
    }));
    const byId = new Map(products.map((p) => [p.id, p]));
    return {
      products,
      byId,
      categories: cats.map((c) => ({ name: c.name, slug: c.slug, count: products.filter((p) => p.catSlug === c.slug).length })),
      collections: cols.map((c) => ({ title: c.title, slug: c.slug, image: c.image, ids: c.products.map((x) => x.productId).filter((id) => byId.has(id)) })),
    };
  }

  scopeProducts(c: Catalog, s: Scope) {
    switch (s.kind) {
      case 'all':
        return { title: 'Products', base: c.products };
      case 'category': {
        const cat = c.categories.find((x) => x.slug === s.slug);
        return cat ? { title: cat.name, base: c.products.filter((p) => p.catSlug === s.slug) } : null;
      }
      case 'collection': {
        const col = c.collections.find((x) => x.slug === s.slug);
        if (!col) return null;
        const ids = new Set(col.ids);
        return { title: col.title, base: c.products.filter((p) => ids.has(p.id)) };
      }
      case 'search': {
        const q = s.q.trim().toLowerCase();
        return { title: q ? `Search results for “${q}”` : 'Search', base: q ? this.search(c, q).map((id) => c.byId.get(id)!) : c.products };
      }
    }
  }

  async list(s: Scope, p: ListParams) {
    const c = await this.get();
    const scoped = this.scopeProducts(c, s);
    if (!scoped) return null;
    const { base, title } = scoped;
    const q = s.kind === 'search' ? s.q.trim().toLowerCase() : '';
    const sort: SortKey = (SORTS.some(([k]) => k === p.sort) ? p.sort : q ? 'rel' : 'feat') as SortKey;
    const inS = !!p.in, outS = !!p.out;
    let from = p.from ?? null, to = p.to ?? null; // rupees
    if (from !== null && to !== null && from > to) [from, to] = [to, from];
    const list = base.filter(
      (x) => (inS === outS || (inS && !x.out) || (outS && x.out)) && (from === null || x.price >= from * 100) && (to === null || x.price <= to * 100),
    );
    // Relevance order comes from the cached search (scores computed once per query)
    const rank = new Map((q ? this.search(c, q) : []).map((id, i) => [id, i]));
    const bestRank = (x: CardProduct) => (x.out ? 5000 : 0) + (x.featured == null ? 100 + x.id : x.featured);
    const by: Record<SortKey, (a: CardProduct, b: CardProduct) => number> = {
      feat: (a, b) => +a.out - +b.out || a.id - b.id,
      rel: (a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9) || a.id - b.id,
      best: (a, b) => bestRank(a) - bestRank(b),
      az: (a, b) => a.name.localeCompare(b.name),
      za: (a, b) => b.name.localeCompare(a.name),
      lo: (a, b) => a.price - b.price || a.id - b.id,
      hi: (a, b) => b.price - a.price || a.id - b.id,
      old: (a, b) => a.id - b.id,
      new: (a, b) => b.id - a.id,
    };
    list.sort(by[sort]);
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    const page = Math.min(Math.max(1, Math.floor(p.page ?? 1)), pages);
    return {
      title, q, sort, inS, outS, from, to, total: list.length, baseCount: base.length,
      nIn: base.filter((x) => !x.out).length, nOut: base.filter((x) => x.out).length,
      maxPrice: base.reduce((m, x) => Math.max(m, x.price), 0), page, pages,
      items: list.slice((page - 1) * PER_PAGE, page * PER_PAGE).map(card),
    };
  }

  /** Matching product ids in relevance order. Cached per query (customers search the same words a lot). */
  private search(c: Catalog, q: string): number[] {
    let ids = this.searchCache.get(q);
    if (!ids) {
      const scored = c.products.filter((p) => matchQ(p, q)).map((p) => ({ id: p.id, s: relScore(p, q) }));
      ids = scored.sort((a, b) => b.s - a.s || a.id - b.id).map((x) => x.id);
      if (this.searchCache.size > 2000) this.searchCache.clear();
      this.searchCache.set(q, ids);
    }
    return ids;
  }

  async suggest(q: string, n = 6) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    const c = await this.get();
    return this.search(c, q).slice(0, n).map((id) => c.byId.get(id)!)
      .map((p) => ({ href: p.href, name: p.name, img: p.img, price: p.price }));
  }

  async countMatches(q: string) {
    const c = await this.get();
    return this.search(c, q.trim().toLowerCase()).length;
  }

  /** Product page data, kept in memory for a minute per instance. */
  product(id: number) {
    const hit = this.productCache.get(id);
    if (hit && Date.now() - hit.at < MEMO_MS) return hit.data;
    const data = this.loadProduct(id);
    if (this.productCache.size > 3000) this.productCache.clear();
    this.productCache.set(id, { at: Date.now(), data });
    data.catch(() => this.productCache.delete(id));
    return data;
  }

  private async loadProduct(id: number) {
    const p = await this.db.product.findFirst({
      where: { id, isActive: true },
      select: {
        id: true, slug: true, name: true, displayName: true, summary: true, description: true, details: true, brand: true,
        price: true, mrp: true, stock: true, images: true, videos: true, documents: true, category: { select: { name: true, slug: true } },
      },
    });
    if (!p) return null;
    return { ...p, out: p.stock <= 0, href: productHref(p), related: await this.related(id) };
  }

  /** "You may also like": same category first, then products sharing a collection. */
  async related(id: number, n = 6) {
    const c = await this.get();
    const me = c.byId.get(id);
    if (!me) return [];
    const mine = c.collections.filter((col) => col.ids.includes(id)).map((col) => new Set(col.ids));
    const same = c.products.filter((p) => p.id !== id && p.catSlug === me.catSlug);
    const other = c.products.filter((p) => p.id !== id && p.catSlug !== me.catSlug && mine.some((s) => s.has(p.id)));
    return [...new Map([...same, ...other].map((p) => [p.id, p])).values()].slice(0, n).map(card);
  }
}
