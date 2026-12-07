import { Injectable, NotFoundException } from '@nestjs/common';
import crypto from 'node:crypto';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { CART_COOKIE, cookieOpts } from '../common/session.service.js';
import { productHref } from '../catalog/catalog.service.js';
import { MAX_QTY } from '../common/shipping.js';
import type { AuthedRequest } from '../common/auth.js';

export type CartLine = { productId: number; qty: number; name: string; href: string; img: string; cat: string; price: number; mrp: number | null; stock: number };
export type CartView = { lines: CartLine[]; count: number; subtotal: number };

// Guests: the cart id is in an httpOnly cookie (or the X-Cart header for apps). Signed-in users: the cart is on
// the account, and the guest cart is merged into it at sign-in.
@Injectable()
export class CartService {
  constructor(private db: PrismaService) {}

  private guestId(req: AuthedRequest) {
    const h = req.headers['x-cart'];
    return (typeof h === 'string' && h) || req.cookies?.[CART_COOKIE] || null;
  }

  /** Merge the guest cart into the user's cart (called at sign-in / sign-up). */
  async adoptGuestCart(userId: string, req: AuthedRequest, res: Response) {
    const gid = this.guestId(req);
    if (!gid) return;
    const guest = await this.db.cart.findFirst({ where: { id: gid, userId: null }, include: { items: true } });
    res.clearCookie(CART_COOKIE, { path: '/' });
    if (!guest) return;
    const mine = await this.db.cart.findUnique({ where: { userId }, select: { id: true } });
    if (!mine) {
      await this.db.cart.update({ where: { id: guest.id }, data: { userId } });
      return;
    }
    await this.db.$transaction(async (tx) => {
      for (const it of guest.items) {
        const key = { cartId_productId: { cartId: mine.id, productId: it.productId } };
        const existing = await tx.cartItem.findUnique({ where: key });
        const qty = Math.min(MAX_QTY, (existing?.qty ?? 0) + it.qty);
        await tx.cartItem.upsert({ where: key, update: { qty }, create: { cartId: mine.id, productId: it.productId, qty } });
      }
      await tx.cart.delete({ where: { id: guest.id } });
    });
  }

  async resolve(req: AuthedRequest, res: Response | null, create: boolean): Promise<string | null> {
    if (req.user) {
      const c = await this.db.cart.findUnique({ where: { userId: req.user.id }, select: { id: true } });
      if (c || !create) return c?.id ?? null;
      return (await this.db.cart.create({ data: { userId: req.user.id }, select: { id: true } })).id;
    }
    const gid = this.guestId(req);
    if (gid) {
      const ok = await this.db.cart.findFirst({ where: { id: gid, userId: null }, select: { id: true } });
      if (ok) return ok.id;
    }
    if (!create) return null;
    const c = await this.db.cart.create({ data: { id: crypto.randomBytes(18).toString('base64url') }, select: { id: true } });
    res?.cookie(CART_COOKIE, c.id, cookieOpts(90 * 864e5));
    return c.id;
  }

  async read(cartId: string | null): Promise<CartView & { cartId: string | null }> {
    if (!cartId) return { cartId: null, lines: [], count: 0, subtotal: 0 };
    const items = await this.db.cartItem.findMany({
      where: { cartId, product: { isActive: true } },
      orderBy: { productId: 'asc' },
      select: { qty: true, product: { select: { id: true, slug: true, name: true, price: true, mrp: true, stock: true, images: true, category: { select: { name: true } } } } },
    });
    const lines = items.map(({ qty, product: p }) => ({
      productId: p.id, qty, name: p.name, href: productHref(p), img: p.images[0] ?? '/logo-mark.png', cat: p.category.name, price: p.price, mrp: p.mrp, stock: p.stock,
    }));
    return { cartId, lines, count: lines.reduce((s, l) => s + l.qty, 0), subtotal: lines.reduce((s, l) => s + l.qty * l.price, 0) };
  }

  /** Sets the quantity (or adds `delta`). Capped at MAX_QTY and at stock. */
  async change(req: AuthedRequest, res: Response, productId: number, opts: { delta?: number; qty?: number }) {
    const product = await this.db.product.findFirst({ where: { id: productId, isActive: true }, select: { stock: true, name: true } });
    if (!product) throw new NotFoundException({ message: 'This product is no longer available.' });
    const cartId = (await this.resolve(req, res, true))!;
    const key = { cartId_productId: { cartId, productId } };
    const was = (await this.db.cartItem.findUnique({ where: key }))?.qty ?? 0;
    const wanted = Math.trunc(opts.qty ?? was + (opts.delta ?? 0));
    const cap = Math.min(MAX_QTY, product.stock);
    const now = Math.max(0, Math.min(cap, wanted));
    if (now === 0) await this.db.cartItem.deleteMany({ where: { cartId, productId } });
    else await this.db.cartItem.upsert({ where: key, update: { qty: now }, create: { cartId, productId, qty: now } });
    const cart = await this.read(cartId);
    let error: string | null = null;
    if (wanted > now && wanted > was) {
      if (product.stock <= 0) error = `${product.name} is sold out.`;
      else if (now === was) error = cap < MAX_QTY ? `Only ${product.stock} in stock. You already have all of them in your cart.` : `You already have the maximum of ${MAX_QTY} in your cart.`;
    }
    return { ok: !error, error, added: now - was, cart };
  }
}
