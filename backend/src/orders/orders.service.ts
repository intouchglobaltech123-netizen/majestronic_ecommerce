import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { shippingFor, type PayMethodName } from '../common/shipping.js';
import type { OrderStatus, Prisma } from '../generated/prisma/client.js';

export type AddressSnapshot = { name: string; phone: string; line1: string; line2: string; city: string; state: string; pin: string };

/** UTR / reference: 12 digits for UPI and IMPS, up to 22 letters and digits for NEFT/RTGS. */
export const UTR_RE = /^[A-Z0-9]{12,22}$/;

const NEXT: Partial<Record<OrderStatus, OrderStatus[]>> = { PLACED: ['CONFIRMED'], CONFIRMED: ['SHIPPED'], SHIPPED: ['DELIVERED'] };

@Injectable()
export class OrdersService {
  private log = new Logger('Orders');
  constructor(private db: PrismaService, private catalog: CatalogService, private config: ConfigService) {}

  get payWindowMinutes() { return Number(this.config.get('PAY_WINDOW_MINUTES') ?? 120); }
  /** Paytm payments complete in seconds; unpaid online orders release their stock sooner. */
  get paytmWindowMinutes() { return Number(this.config.get('PAYTM_PAY_WINDOW_MINUTES') ?? 30); }

  private newOrderNo() {
    const d = new Date(Date.now() + 330 * 60e3); // date in India
    const ymd = d.toISOString().slice(2, 10).replace(/-/g, '');
    return `MZ${ymd}${crypto.randomInt(10000, 99999)}`;
  }

  /**
   * Cart -> order in one transaction: prices come from the database (never from the client), stock is reserved with a
   * conditional UPDATE so two customers can't buy the last unit, and the cart is emptied.
   */
  async place(userId: string, addressId: string, pay: PayMethodName) {
    const order = await this.db.$transaction(
      async (tx) => {
        const address = await tx.address.findFirst({ where: { id: addressId, userId } });
        if (!address) throw new BadRequestException({ message: 'Choose a delivery address.' });
        const cart = await tx.cart.findUnique({
          where: { userId },
          include: { items: { include: { product: { select: { id: true, name: true, price: true, isActive: true } } } } },
        });
        const items = cart?.items ?? [];
        if (!items.length) throw new BadRequestException({ message: 'Your cart is empty.' });

        for (const it of items) {
          if (!it.product.isActive) throw new ConflictException({ message: `${it.product.name} is no longer available. Remove it from your cart.` });
          const n = await tx.$executeRaw`
            UPDATE "Product" SET "stock" = "stock" - ${it.qty}, "updatedAt" = now()
            WHERE "id" = ${it.productId} AND "stock" >= ${it.qty}`;
          if (n !== 1) {
            const left = (await tx.product.findUnique({ where: { id: it.productId }, select: { stock: true } }))?.stock ?? 0;
            throw new ConflictException({
              message: left > 0 ? `Only ${left} × ${it.product.name} left in stock. Lower the quantity in your cart.` : `${it.product.name} just sold out. Remove it from your cart to continue.`,
            });
          }
        }

        const subtotal = items.reduce((s, it) => s + it.qty * it.product.price, 0);
        const shipping = shippingFor(subtotal, address.state, pay);
        const total = subtotal + shipping;
        const snapshot: AddressSnapshot = { name: address.name, phone: address.phone, line1: address.line1, line2: address.line2, city: address.city, state: address.state, pin: address.pin };
        const status: OrderStatus = pay === 'COD' ? 'PLACED' : 'PENDING_PAYMENT';
        let orderNo = this.newOrderNo();
        while (await tx.order.findUnique({ where: { orderNo }, select: { id: true } })) orderNo = this.newOrderNo();

        const created = await tx.order.create({
          data: {
            orderNo, userId, status, payMethod: pay, subtotal, shipping, total, address: snapshot,
            payBy: pay === 'COD' ? null : new Date(Date.now() + (pay === 'PAYTM' ? this.paytmWindowMinutes : this.payWindowMinutes) * 60e3),
            items: { create: items.map((it) => ({ productId: it.productId, name: it.product.name, price: it.product.price, qty: it.qty })) },
            payments: { create: { method: pay, amount: total } },
            events: { create: { status, message: pay === 'COD' ? 'Order placed with Cash on Delivery. We will call to confirm it.' : pay === 'PAYTM' ? 'Order placed. Waiting for UPI payment.' : 'Order placed. Waiting for payment.' } },
          },
        });
        await tx.cartItem.deleteMany({ where: { cartId: cart!.id } });
        return created;
      },
      { isolationLevel: 'ReadCommitted', timeout: 15000 },
    );
    this.catalog.changed();
    this.log.log(`order ${order.orderNo} placed (${pay}, ₹${order.total / 100})`);
    return order;
  }

  private async restock(tx: Prisma.TransactionClient, orderId: string) {
    for (const it of await tx.orderItem.findMany({ where: { orderId } })) {
      await tx.product.update({ where: { id: it.productId }, data: { stock: { increment: it.qty } } });
    }
  }

  /** Cancels and releases stock, only from the given statuses (default: not yet paid/confirmed). */
  async cancel(orderId: string, message: string, opts: { byAdmin?: boolean; from?: OrderStatus[] } = {}) {
    const from = opts.from ?? ['PLACED', 'PENDING_PAYMENT'];
    const done = await this.db.$transaction(async (tx) => {
      const n = await tx.order.updateMany({ where: { id: orderId, status: { in: from } }, data: { status: 'CANCELLED' } });
      if (n.count !== 1) return false;
      await this.restock(tx, orderId);
      // Manual UPI/bank payments are closed. Gateway (Paytm) attempts stay open: if the customer's payment still
      // arrives, reconciliation records it and restores the order (or flags a refund).
      await tx.payment.updateMany({ where: { orderId, gateway: null, status: { in: ['UNPAID', 'SUBMITTED'] } }, data: { status: 'REJECTED' } });
      await tx.orderEvent.create({ data: { orderId, status: 'CANCELLED', message, byAdmin: !!opts.byAdmin } });
      return true;
    });
    if (done) this.catalog.changed();
    return done;
  }

  /** Cancels UPI/bank orders not paid in time (run every minute by OrdersScheduler). */
  async expireUnpaid() {
    const stale = await this.db.order.findMany({ where: { status: 'PENDING_PAYMENT', payBy: { lt: new Date() } }, select: { id: true, orderNo: true }, take: 100 });
    for (const o of stale) {
      if (await this.cancel(o.id, 'Cancelled automatically: payment was not received in time.', { from: ['PENDING_PAYMENT'] })) this.log.log(`order ${o.orderNo} expired`);
    }
    return stale.length;
  }

  async submitUtr(userId: string, orderNo: string, rawUtr: string) {
    const utr = rawUtr.toUpperCase().replace(/\s+/g, '');
    if (!UTR_RE.test(utr)) throw new BadRequestException({ message: 'Enter the 12-digit UTR / reference number from your UPI app or bank.' });
    const order = await this.db.order.findFirst({ where: { orderNo, userId }, include: { payments: true } });
    if (!order) throw new NotFoundException({ message: 'Order not found.' });
    if (order.status !== 'PENDING_PAYMENT') throw new ConflictException({ message: 'This order is not waiting for payment.' });
    if (order.payMethod === 'PAYTM') throw new ConflictException({ message: 'This order is paid online through Paytm.' });
    const pay = order.payments.find((p) => p.status === 'UNPAID');
    if (!pay) throw new ConflictException({ message: 'This order is not waiting for payment.' });
    if (await this.db.payment.findUnique({ where: { utr }, select: { id: true } }))
      throw new ConflictException({ message: 'This UTR has already been used for an order. Check the number and try again.' });
    await this.db.$transaction([
      this.db.payment.update({ where: { id: pay.id }, data: { utr, status: 'SUBMITTED' } }),
      this.db.order.update({ where: { id: order.id }, data: { status: 'PAYMENT_REVIEW' } }),
      this.db.orderEvent.create({ data: { orderId: order.id, status: 'PAYMENT_REVIEW', message: `Payment reference ${utr} submitted. We are checking it.` } }),
    ]);
  }

  async verifyPayment(adminId: string, paymentId: string, note?: string) {
    const pay = await this.db.payment.findUnique({ where: { id: paymentId } });
    if (!pay || pay.status !== 'SUBMITTED') throw new ConflictException({ message: 'This payment is not waiting for review.' });
    await this.db.$transaction([
      this.db.payment.update({ where: { id: pay.id }, data: { status: 'VERIFIED', verifiedBy: adminId, verifiedAt: new Date(), adminNote: note || null } }),
      this.db.order.update({ where: { id: pay.orderId }, data: { status: 'CONFIRMED', payBy: null } }),
      this.db.orderEvent.create({ data: { orderId: pay.orderId, status: 'CONFIRMED', message: 'Payment received. Your order is confirmed.', byAdmin: true } }),
    ]);
  }

  async rejectPayment(adminId: string, paymentId: string, note: string) {
    const pay = await this.db.payment.findUnique({ where: { id: paymentId } });
    if (!pay || pay.status !== 'SUBMITTED') throw new ConflictException({ message: 'This payment is not waiting for review.' });
    await this.db.$transaction([
      // The rejected UTR stays on record (and unique, so it can't be re-used); the customer gets time to pay again.
      this.db.payment.update({ where: { id: pay.id }, data: { status: 'REJECTED', verifiedBy: adminId, verifiedAt: new Date(), adminNote: note } }),
      this.db.payment.create({ data: { orderId: pay.orderId, method: pay.method, amount: pay.amount } }),
      this.db.order.update({ where: { id: pay.orderId }, data: { status: 'PENDING_PAYMENT', payBy: new Date(Date.now() + this.payWindowMinutes * 60e3) } }),
      this.db.orderEvent.create({ data: { orderId: pay.orderId, status: 'PENDING_PAYMENT', message: `We could not find this payment: ${note}. Please check and submit the correct reference.`, byAdmin: true } }),
    ]);
  }

  async advance(orderId: string, to: OrderStatus, extra: { courier?: string; trackingNo?: string } = {}) {
    const o = await this.db.order.findUnique({ where: { id: orderId } });
    if (!o) throw new NotFoundException({ message: 'Order not found.' });
    if (!NEXT[o.status]?.includes(to)) throw new ConflictException({ message: `Can't move an order from ${o.status} to ${to}.` });
    const msg: Partial<Record<OrderStatus, string>> = {
      CONFIRMED: 'Order confirmed.',
      SHIPPED: `Shipped${extra.courier ? ' with ' + extra.courier : ''}${extra.trackingNo ? ', tracking ' + extra.trackingNo : ''}.`,
      DELIVERED: 'Delivered.',
    };
    await this.db.$transaction([
      this.db.order.update({ where: { id: orderId }, data: { status: to, courier: extra.courier || o.courier, trackingNo: extra.trackingNo || o.trackingNo } }),
      this.db.orderEvent.create({ data: { orderId, status: to, message: msg[to]!, byAdmin: true } }),
      // Cash on Delivery: the courier collected the money on delivery.
      ...(to === 'DELIVERED' && o.payMethod === 'COD'
        ? [this.db.payment.updateMany({ where: { orderId, status: 'UNPAID' }, data: { status: 'VERIFIED' as const, verifiedAt: new Date(), adminNote: 'Cash collected on delivery' } })]
        : []),
    ]);
  }
}
