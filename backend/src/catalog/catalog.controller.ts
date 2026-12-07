import { Controller, Get, Header, NotFoundException, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CatalogService, SORTS, card } from './catalog.service.js';

const listQuery = z.object({
  scope: z.enum(['all', 'category', 'collection', 'search']).default('all'),
  slug: z.string().max(120).optional(),
  q: z.string().max(80).optional(),
  sort: z.string().max(10).optional(),
  page: z.coerce.number().int().min(1).max(10000).optional(),
  in: z.stringbool().optional(),
  out: z.stringbool().optional(),
  from: z.coerce.number().min(0).max(10_000_000).optional(),
  to: z.coerce.number().min(0).max(10_000_000).optional(),
});

const HERO: [string, string, string, string][] = [
  ['car', '/top-esp32.webp', 'ESP32 WROOM 38 Pin Type-B', 'ESP32 Development Board'],
  ['k1', '/top-uno.webp', 'Arduino UNO SMD', 'Arduino UNO SMD'],
  ['k2', '/top-sr04.webp', 'HC-SR04 Ultrasonic Sensor', 'Ultrasonic Sensor HC-SR04'],
  ['k3', '/top-ir.webp', 'IR Sensor Module', 'IR Sensor Module'],
  ['k4', '/top-servo.webp', 'MG90S Micro Servo', 'Micro Servo Motor'],
];
const RAIL: [string, string][] = [['Sensors', 'Sensors'], ['Dev boards', 'Dev Boards'], ['Robot kits', 'DIY Robotic Kits'], ['STEM kits', 'Kids DIY Kits'], ['Tools', 'Tools']];
const PLATFORMS = ['arduino', 'esp32', 'raspberry', 'xiao', 'nodemcu', 'stm32', 'lora', 'bluetooth'];

// Public, cacheable catalog endpoints.
@ApiTags('catalog')
@Controller('catalog')
export class CatalogController {
  constructor(private catalog: CatalogService) {}

  /** Categories and collections (for menus, chips, sitemap). */
  @Get('meta')
  @Header('Cache-Control', 'public, max-age=60, s-maxage=300')
  async meta() {
    const c = await this.catalog.get();
    return {
      total: c.products.length,
      categories: c.categories,
      collections: c.collections.map((x) => ({ title: x.title, slug: x.slug, image: x.image, count: x.ids.length })),
      sorts: SORTS,
    };
  }

  /** Everything the home page needs in one call. */
  @Get('home')
  @Header('Cache-Control', 'public, max-age=60, s-maxage=300')
  async home() {
    const c = await this.catalog.get();
    const find = (prefix: string) => c.products.find((p) => p.name.startsWith(prefix));
    return {
      hero: HERO.map(([k, img, w, name]) => {
        const p = find(w);
        return { k, img, name, href: p?.href ?? '/shop', price: p ? '₹' + p.price / 100 : '' };
      }),
      carHref: find('Obstacle Avoiding Robot Car')?.href ?? '/shop',
      collections: c.collections.slice(0, 9).map((x) => ({ title: x.title, slug: x.slug, image: x.image, count: x.ids.length })),
      rail: RAIL.map(([name, cat]) => ({
        name,
        items: c.products.filter((p) => p.cat === cat).sort((a, b) => +a.out - +b.out).slice(0, 24).map(card),
      })),
      platforms: Object.fromEntries(await Promise.all(PLATFORMS.map(async (q) => [q, await this.catalog.countMatches(q)] as const))),
    };
  }

  /** Listing for shop / category / collection / search pages. Prices in the query are rupees; responses use paise. */
  @Get('products')
  @Header('Cache-Control', 'public, max-age=30, s-maxage=60')
  async list(@Query({ schema: listQuery }) q: z.infer<typeof listQuery>) {
    const scope =
      q.scope === 'all' ? { kind: 'all' as const }
      : q.scope === 'search' ? { kind: 'search' as const, q: q.q ?? '' }
      : { kind: q.scope, slug: q.slug ?? '' };
    const r = await this.catalog.list(scope, q);
    if (!r) throw new NotFoundException({ message: 'Category not found.' });
    return r;
  }

  @Get('suggest')
  @Header('Cache-Control', 'public, max-age=60, s-maxage=300')
  async suggest(@Query({ schema: z.object({ q: z.string().max(80).default('') }) }) { q }: { q: string }) {
    return { hits: await this.catalog.suggest(q) };
  }

  /** Card data for a list of ids (wishlist). */
  @Get('by-ids')
  async byIds(@Query({ schema: z.object({ ids: z.string().max(3000).default('') }) }) { ids }: { ids: string }) {
    const c = await this.catalog.get();
    const want = ids.split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 0).slice(0, 300);
    return want.map((i) => c.byId.get(i)).filter((p) => !!p).map(card);
  }

  @Get('products/:id')
  @Header('Cache-Control', 'public, max-age=30, s-maxage=60')
  async product(@Param('id', ParseIntPipe) id: number) {
    const p = await this.catalog.product(id);
    if (!p) throw new NotFoundException({ message: 'Product not found.' });
    return p;
  }

  /** All product URLs (for the sitemap). */
  @Get('sitemap')
  @Header('Cache-Control', 'public, max-age=300, s-maxage=3600')
  async sitemap() {
    const c = await this.catalog.get();
    return {
      products: c.products.map((p) => p.href),
      categories: c.categories.map((x) => x.slug),
      collections: c.collections.map((x) => x.slug),
    };
  }
}
