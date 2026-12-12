import { BadRequestException, Body, Controller, Get, NotFoundException, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminOnly, CurrentUser } from '../common/auth.js';
import type { SessionUser } from '../common/session.service.js';
import { OrdersService } from '../orders/orders.service.js';
import { CatalogService, productHref } from '../catalog/catalog.service.js';
import type { OrderStatus, Prisma } from '../generated/prisma/client.js';

const STATUSES = ['PLACED', 'PENDING_PAYMENT', 'PAYMENT_REVIEW', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const;

const ordersQuery = z.object({
  status: z.enum(STATUSES).optional(),
  q: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
const productsQuery = z.object({
  q: z.string().trim().max(60).optional(),
  f: z.enum(['', 'low', 'out', 'hidden']).default(''),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
const noteBody = z.object({ note: z.string().trim().max(300).default('') });
const advanceBody = z.object({
  to: z.enum(['CONFIRMED', 'SHIPPED', 'DELIVERED']),
  courier: z.string().trim().max(60).default(''),
  trackingNo: z.string().trim().max(60).default(''),
});
const imagePath = z.string().trim().regex(/^(\/[\w\-./]+|https:\/\/\S+)$/, 'Images must be site paths like /po/p0001a.webp or https:// links.');
const videoUrl = z.string().trim().max(500).regex(
  /^(https:\/\/((www|m)\.)?youtube\.com\/(watch\?\S*v=|shorts\/|embed\/|live\/)[\w-]{11}\S*|https:\/\/youtu\.be\/[\w-]{11}\S*|(\/|https:\/\/)[^\s?#]+\.(mp4|webm))$/i,
  'Videos must be YouTube links or .mp4/.webm files.',
);
const docLink = z.object({
  title: z.string().trim().min(1, 'Each document needs a title.').max(120),
  url: z.string().trim().max(500).regex(/^(\/[\w\-./]+|https:\/\/\S+)$/, 'Documents must be site paths like /docs/manual.pdf or https:// links.'),
});
const productBody = z.object({
  name: z.string().trim().min(3).max(300),
  displayName: z.string().trim().max(200).nullable().default(null),
  summary: z.string().trim().min(10, 'Short description is too short.').max(600),
  description: z.string().trim().max(20000).default(''),
  brand: z.string().trim().max(60).nullable().default(null),
  categoryId: z.number().int().positive(),
  price: z.number().int().positive('Price must be more than 0.').max(1_000_000_000), // paise
  mrp: z.number().int().nonnegative().max(1_000_000_000).nullable().default(null), // paise
  stock: z.number().int().min(0).max(1_000_000),
  images: z.array(imagePath).max(12).default([]),
  videos: z.array(videoUrl).max(6).default([]),
  documents: z.array(docLink).max(10).default([]),
  isActive: z.boolean().default(true),
});
const quickBody = z.object({ stock: z.number().int().min(0).max(1_000_000).optional(), price: z.number().int().positive().max(1_000_000_000).optional() });
const roleBody = z.object({ role: z.enum(['CUSTOMER', 'ADMIN']) });

const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 180);
const IST = 330 * 60e3;

@ApiTags('admin')
@AdminOnly()
@Controller('admin')
export class AdminController {
  constructor(private db: PrismaService, private orders: OrdersService, private catalog: CatalogService) {}

  @Get('dashboard')
  async dashboard() {
    const day = new Date(Date.now() + IST);
    day.setUTCHours(0, 0, 0, 0);
    const since = new Date(day.getTime() - IST); // midnight in India
    const count = (status: OrderStatus) => this.db.order.count({ where: { status } });
    const [review, cod, toShip, waiting, today, low, attention] = await Promise.all([
      count('PAYMENT_REVIEW'), count('PLACED'), count('CONFIRMED'), count('PENDING_PAYMENT'),
      this.db.order.aggregate({ where: { createdAt: { gte: since }, status: { not: 'CANCELLED' } }, _sum: { total: true }, _count: true }),
      this.db.product.findMany({ where: { isActive: true, stock: { gt: 0, lte: 3 } }, orderBy: { stock: 'asc' }, take: 15, select: { id: true, name: true, stock: true } }),
      // Paytm payments that need a human: amount mismatch, or paid after cancellation with no stock (refund)
      this.db.payment.findMany({
        where: { OR: [{ gatewayStatus: 'MISMATCH' }, { adminNote: { startsWith: 'REFUND NEEDED' } }] },
        orderBy: { updatedAt: 'desc' }, take: 20,
        select: { id: true, amount: true, adminNote: true, gatewayOrderId: true, order: { select: { id: true, orderNo: true } } },
      }),
    ]);
    return { review, cod, toShip, waiting, todayTotal: today._sum.total ?? 0, todayCount: today._count, low, attention };
  }

  @Get('orders')
  async listOrders(@Query({ schema: ordersQuery }) p: z.infer<typeof ordersQuery>) {
    const PER = 50;
    const q = p.q ?? '';
    const where: Prisma.OrderWhereInput = {
      ...(p.status ? { status: p.status } : {}),
      ...(q ? { OR: [
        { orderNo: { contains: q.toUpperCase() } }, { user: { phone: { contains: q } } },
        { user: { name: { contains: q, mode: 'insensitive' } } }, { payments: { some: { utr: { contains: q.toUpperCase() } } } },
        { payments: { some: { gatewayTxnId: { contains: q } } } }, { payments: { some: { gatewayOrderId: { contains: q.toUpperCase() } } } },
      ] } : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.order.findMany({
        where, orderBy: { createdAt: 'desc' }, take: PER, skip: (p.page - 1) * PER,
        include: { user: { select: { name: true, phone: true } }, _count: { select: { items: true } }, payments: { where: { status: 'SUBMITTED' }, select: { utr: true } } },
      }),
      this.db.order.count({ where }),
    ]);
    return {
      total, page: p.page, per: PER,
      orders: rows.map((o) => ({
        id: o.id, orderNo: o.orderNo, createdAt: o.createdAt, customer: o.user.name, phone: o.user.phone, items: o._count.items,
        total: o.total, payMethod: o.payMethod, utr: o.payments[0]?.utr ?? null, status: o.status,
      })),
    };
  }

  @Get('orders/:id')
  async getOrder(@Param('id') id: string) {
    const o = await this.db.order.findUnique({
      where: { id },
      include: {
        user: { select: { name: true, phone: true, email: true } },
        items: { include: { product: { select: { slug: true, stock: true } } } },
        payments: { orderBy: { createdAt: 'desc' } },
        events: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!o) throw new NotFoundException({ message: 'Order not found.' });
    return {
      ...o,
      items: o.items.map((x) => ({ id: x.id, productId: x.productId, name: x.name, qty: x.qty, price: x.price, stock: x.product.stock, href: productHref({ id: x.productId, slug: x.product.slug }) })),
    };
  }

  @Post('payments/:id/verify')
  async verify(@Param('id') id: string, @Body({ schema: noteBody }) b: z.infer<typeof noteBody>, @CurrentUser() admin: SessionUser) {
    await this.orders.verifyPayment(admin.id, id, b.note);
    return { message: 'Payment verified. Order confirmed.' };
  }

  @Post('payments/:id/reject')
  async reject(@Param('id') id: string, @Body({ schema: noteBody }) b: z.infer<typeof noteBody>, @CurrentUser() admin: SessionUser) {
    if (!b.note) throw new BadRequestException({ message: 'Write a short reason the customer will see, e.g. “UTR not found in bank statement”.' });
    await this.orders.rejectPayment(admin.id, id, b.note);
    return { message: 'Payment rejected. The customer can submit a new reference.' };
  }

  @Post('orders/:id/advance')
  async advance(@Param('id') id: string, @Body({ schema: advanceBody }) b: z.infer<typeof advanceBody>) {
    if (b.to === 'SHIPPED' && !b.trackingNo) throw new BadRequestException({ message: 'Enter the tracking number.' });
    await this.orders.advance(id, b.to, b);
    return { message: 'Order updated.' };
  }

  @Post('orders/:id/cancel')
  async cancel(@Param('id') id: string, @Body({ schema: noteBody }) b: z.infer<typeof noteBody>) {
    const ok = await this.orders.cancel(id, b.note || 'Cancelled by the store.', { byAdmin: true, from: ['PLACED', 'PENDING_PAYMENT', 'PAYMENT_REVIEW', 'CONFIRMED'] });
    if (!ok) throw new BadRequestException({ message: "Shipped or delivered orders can't be cancelled here." });
    return { message: 'Order cancelled and stock returned. Refund any payment received manually.' };
  }

  @Get('categories')
  categories() {
    return this.db.category.findMany({ orderBy: { sortOrder: 'asc' }, select: { id: true, name: true } });
  }

  @Get('products')
  async listProducts(@Query({ schema: productsQuery }) p: z.infer<typeof productsQuery>) {
    const PER = 50;
    const q = p.q ?? '';
    const where: Prisma.ProductWhereInput = {
      ...(q ? (/^\d+$/.test(q) ? { id: Number(q) } : { name: { contains: q, mode: 'insensitive' } }) : {}),
      ...(p.f === 'out' ? { stock: 0 } : p.f === 'low' ? { stock: { gt: 0, lte: 3 } } : p.f === 'hidden' ? { isActive: false } : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.product.findMany({ where, orderBy: { id: 'asc' }, take: PER, skip: (p.page - 1) * PER, include: { category: { select: { name: true } } } }),
      this.db.product.count({ where }),
    ]);
    return {
      total, page: p.page, per: PER,
      products: rows.map((r) => ({ id: r.id, name: r.name, img: r.images[0] ?? null, category: r.category.name, price: r.price, mrp: r.mrp, stock: r.stock, isActive: r.isActive })),
    };
  }

  @Get('products/:id')
  async getProduct(@Param('id', ParseIntPipe) id: number) {
    const p = await this.db.product.findUnique({ where: { id } });
    if (!p) throw new NotFoundException({ message: 'Product not found.' });
    return { ...p, href: productHref(p) };
  }

  @Post('products')
  async createProduct(@Body({ schema: productBody }) b: z.infer<typeof productBody>) {
    this.checkPrices(b);
    let slug = slugify(b.name);
    if (await this.db.product.findUnique({ where: { slug }, select: { id: true } })) slug = `${slug}-${Date.now().toString(36)}`;
    const p = await this.db.product.create({ data: { ...b, description: b.description || b.summary, slug } });
    this.catalog.changed();
    return { id: p.id };
  }

  @Patch('products/:id')
  async updateProduct(@Param('id', ParseIntPipe) id: number, @Body({ schema: productBody }) b: z.infer<typeof productBody>) {
    this.checkPrices(b);
    await this.db.product.update({ where: { id }, data: { ...b, description: b.description || b.summary } });
    this.catalog.changed();
    return { message: 'Saved. The store updates within a few seconds.' };
  }

  /** Quick stock / price edit from the product table. */
  @Patch('products/:id/quick')
  async quick(@Param('id', ParseIntPipe) id: number, @Body({ schema: quickBody }) b: z.infer<typeof quickBody>) {
    await this.db.product.update({ where: { id }, data: b });
    this.catalog.changed();
    return { ok: true };
  }

  @Get('customers')
  async customers(@Query({ schema: z.object({ q: z.string().trim().max(60).default('') }) }) { q }: { q: string }) {
    const users = await this.db.user.findMany({
      where: q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { phone: { contains: q } }, { email: { contains: q, mode: 'insensitive' } }] } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: { id: true, name: true, phone: true, email: true, role: true, createdAt: true, orders: { where: { status: { not: 'CANCELLED' } }, select: { total: true } } },
    });
    return users.map(({ orders, ...u }) => ({ ...u, orders: orders.length, spent: orders.reduce((s, o) => s + o.total, 0) }));
  }

  @Post('customers/:id/role')
  async setRole(@Param('id') id: string, @Body({ schema: roleBody }) b: z.infer<typeof roleBody>, @CurrentUser() me: SessionUser) {
    if (id === me.id) throw new BadRequestException({ message: "You can't change your own role." });
    await this.db.user.update({ where: { id }, data: { role: b.role } });
    if (b.role === 'CUSTOMER') await this.db.session.deleteMany({ where: { userId: id } });
    return { message: 'Role updated.' };
  }

  private checkPrices(b: { price: number; mrp: number | null }) {
    if (b.mrp !== null && b.mrp !== 0 && b.mrp < b.price) throw new BadRequestException({ message: 'MRP must be equal to or more than the price.' });
    if (b.mrp === 0) b.mrp = null;
  }
}
