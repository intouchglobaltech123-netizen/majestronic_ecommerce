import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service.js';
import { Authed, CurrentUser, clientIp, type AuthedRequest } from '../common/auth.js';
import type { SessionUser } from '../common/session.service.js';
import { RateLimitService } from '../common/rate-limit.service.js';
import { OrdersService } from './orders.service.js';
import { UpiService } from '../payments/upi.service.js';
import { productHref } from '../catalog/catalog.service.js';
import { PaymentsService } from '../payments/payments.service.js';

const placeBody = z.object({ addressId: z.string().min(1).max(40), pay: z.enum(['PAYTM', 'UPI', 'BANK', 'COD']) });
const utrBody = z.object({ utr: z.string().max(40) });

@ApiTags('orders')
@Authed()
@Controller('orders')
export class OrdersController {
  constructor(private db: PrismaService, private orders: OrdersService, private upi: UpiService, private limits: RateLimitService, private payments: PaymentsService) {}

  /** Place an order from the signed-in user's cart. The server computes every price and charge. */
  @Post()
  async place(@Body({ schema: placeBody }) b: z.infer<typeof placeBody>, @CurrentUser() u: SessionUser) {
    await this.limits.enforce(`order:${u.id}`, 10, 3600, 'Too many orders in a short time. Please contact us on WhatsApp.');
    if (!this.payments.methods().includes(b.pay)) throw new BadRequestException({ message: 'This payment method is not available. Please choose another.' });
    const o = await this.orders.place(u.id, b.addressId, b.pay);
    return { orderNo: o.orderNo };
  }

  @Get()
  async list(@CurrentUser() u: SessionUser) {
    const orders = await this.db.order.findMany({
      where: { userId: u.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { items: { include: { product: { select: { slug: true, images: true } } } } },
    });
    return orders.map((o) => ({
      orderNo: o.orderNo, status: o.status, payMethod: o.payMethod, total: o.total, createdAt: o.createdAt,
      shipTo: (o.address as { name: string }).name,
      items: o.items.map((x) => ({ productId: x.productId, name: x.name, qty: x.qty, price: x.price, img: x.product.images[0] ?? null, href: productHref({ id: x.productId, slug: x.product.slug }) })),
    }));
  }

  /** Order details plus how to pay (UPI link/QR or bank details) while payment is pending. */
  @Get(':orderNo')
  async get(@Param('orderNo') orderNo: string, @CurrentUser() u: SessionUser) {
    const o = await this.db.order.findFirst({
      where: { orderNo, ...(u.role === 'ADMIN' ? {} : { userId: u.id }) },
      include: { items: { include: { product: { select: { images: true } } } }, payments: { orderBy: { createdAt: 'desc' } }, events: { orderBy: { createdAt: 'asc' } } },
    });
    if (!o) throw new NotFoundException({ message: 'Order not found.' });
    const waiting = o.status === 'PENDING_PAYMENT';
    return {
      orderNo: o.orderNo, status: o.status, payMethod: o.payMethod, subtotal: o.subtotal, shipping: o.shipping, total: o.total,
      address: o.address, payBy: o.payBy, createdAt: o.createdAt, courier: o.courier, trackingNo: o.trackingNo,
      items: o.items.map((x) => ({ id: x.id, productId: x.productId, name: x.name, qty: x.qty, price: x.price, img: x.product.images[0] ?? null })),
      submittedUtr: o.payments.find((p) => p.status === 'SUBMITTED')?.utr ?? null,
      lastRejection: o.payments.find((p) => p.status === 'REJECTED' && p.adminNote)?.adminNote ?? null,
      events: o.events.map((e) => ({ id: e.id, at: e.createdAt, message: e.message })),
      paytmFailed: o.payments.some((p) => p.gateway === 'paytm' && p.status === 'FAILED') && !o.payments.some((p) => p.gateway === 'paytm' && p.status === 'UNPAID' && p.txnToken),
      paidVia: o.payments.find((p) => p.status === 'VERIFIED' && p.gateway === 'paytm')?.gatewayTxnId ?? null,
      pay: waiting
        ? o.payMethod === 'PAYTM'
          ? { kind: 'PAYTM' }
          : o.payMethod === 'UPI'
          ? this.upi.upiId ? { kind: 'UPI', upiId: this.upi.upiId, link: this.upi.link(o.total, o.orderNo), qrSvg: await this.upi.qrSvg(o.total, o.orderNo) } : { kind: 'UPI', upiId: null }
          : { kind: 'BANK', ...this.upi.bank() }
        : null,
    };
  }

  @Post(':orderNo/payment')
  async submitPayment(@Param('orderNo') orderNo: string, @Body({ schema: utrBody }) b: z.infer<typeof utrBody>, @CurrentUser() u: SessionUser, @Req() req: AuthedRequest) {
    await this.limits.enforce(`utr:${u.id}`, 10, 3600, 'Too many attempts. Please contact us on WhatsApp.');
    await this.limits.enforce(`utr-ip:${clientIp(req)}`, 20, 3600, 'Too many attempts. Please contact us on WhatsApp.');
    await this.orders.submitUtr(u.id, orderNo, b.utr);
    return { ok: true };
  }

  @Post(':orderNo/cancel')
  async cancel(@Param('orderNo') orderNo: string, @CurrentUser() u: SessionUser) {
    const o = await this.db.order.findFirst({ where: { orderNo, userId: u.id }, select: { id: true } });
    if (!o) throw new NotFoundException({ message: 'Order not found.' });
    if (!(await this.orders.cancel(o.id, 'Cancelled by customer.')))
      throw new BadRequestException({ message: 'This order can no longer be cancelled online. Message us on WhatsApp.' });
    return { ok: true };
  }
}
