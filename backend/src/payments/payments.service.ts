import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { PaytmService, type PaytmStatus } from './paytm.service.js';
import { paytmFormString } from './paytm-checksum.js';

const TOKEN_REUSE_MS = 13 * 60_000; // Paytm txnTokens are valid for 15 minutes

/**
 * Paytm UPI payments for orders: start a payment, and confirm it ONLY from Paytm's Transaction Status API
 * (amount and merchant id must match). Callbacks, webhooks and the reconciliation job all funnel into
 * reconcile(), which is idempotent: a payment is confirmed exactly once however many times it is called.
 */
@Injectable()
export class PaymentsService {
  private log = new Logger('Payments');
  constructor(private db: PrismaService, private paytm: PaytmService, private catalog: CatalogService, private config: ConfigService) {}

  methods() {
    const bank = !!this.config.get('BANK_ACCOUNT_NO');
    const upi = !!this.config.get('UPI_ID');
    return this.paytm.enabled ? ['PAYTM', 'COD'] : [...(upi ? ['UPI'] : []), ...(bank ? ['BANK'] : []), 'COD'];
  }

  /** Returns what the website needs to open Paytm's checkout for this order. */
  async start(user: { id: string; phone: string; email: string | null }, orderNo: string) {
    const order = await this.db.order.findFirst({ where: { orderNo, userId: user.id }, include: { payments: { orderBy: { createdAt: 'desc' } } } });
    if (!order) throw new NotFoundException({ message: 'Order not found.' });
    if (order.payMethod !== 'PAYTM') throw new BadRequestException({ message: 'This order is not paid online.' });
    if (order.status !== 'PENDING_PAYMENT') throw new ConflictException({ message: 'This order is not waiting for payment.' });
    if (order.payBy && order.payBy.getTime() < Date.now() + 60_000) throw new ConflictException({ message: 'The time to pay for this order is over. Please place the order again.' });

    // A payment may already have gone through (e.g. the customer closed the window): check before starting another.
    for (const p of order.payments.filter((p) => p.gateway === 'paytm' && p.status === 'UNPAID' && p.gatewayOrderId)) {
      const r = await this.reconcile(p.gatewayOrderId!).catch(() => null);
      if (r === 'PAID') return { paid: true as const };
    }

    const fresh = order.payments.find((p) => p.gateway === 'paytm' && p.status === 'UNPAID' && p.txnToken && p.tokenAt && Date.now() - p.tokenAt.getTime() < TOKEN_REUSE_MS);
    let pay = fresh;
    if (!pay) {
      const attempts = order.payments.filter((p) => p.gateway === 'paytm').length;
      const gatewayOrderId = `${order.orderNo}P${attempts + 1}`; // a new Paytm orderId per attempt (letters and digits only)
      const blank = order.payments.find((p) => p.status === 'UNPAID' && !p.gateway);
      const txnToken = await this.paytm.initiate({ gatewayOrderId, amountPaise: order.total, custId: user.id, mobile: user.phone, email: user.email });
      const data = { gateway: 'paytm', gatewayOrderId, txnToken, tokenAt: new Date(), gatewayStatus: 'INITIATED' };
      pay = blank
        ? await this.db.payment.update({ where: { id: blank.id }, data })
        : await this.db.payment.create({ data: { ...data, orderId: order.id, method: 'PAYTM', amount: order.total } });
    }
    return {
      paid: false as const,
      mid: this.paytm.mid,
      orderId: pay.gatewayOrderId!,
      txnToken: pay.txnToken!,
      amount: (order.total / 100).toFixed(2),
      scriptUrl: this.paytm.checkoutJsUrl,
    };
  }

  /** Customer pressed "I've paid / check status": ask Paytm about this order's open attempts. */
  async check(userId: string, orderNo: string) {
    const order = await this.db.order.findFirst({ where: { orderNo, userId }, include: { payments: true } });
    if (!order) throw new NotFoundException({ message: 'Order not found.' });
    for (const p of order.payments.filter((p) => p.gateway === 'paytm' && p.gatewayOrderId && (p.status === 'UNPAID' || p.status === 'FAILED'))) {
      await this.reconcile(p.gatewayOrderId!).catch((e) => this.log.warn(`check ${p.gatewayOrderId}: ${e}`));
    }
    return (await this.db.order.findUniqueOrThrow({ where: { id: order.id }, select: { status: true } })).status;
  }

  /**
   * Asks Paytm for the final status of one payment attempt and applies it.
   * Returns PAID / FAILED / PENDING / IGNORED.
   */
  async reconcile(gatewayOrderId: string): Promise<'PAID' | 'FAILED' | 'PENDING' | 'IGNORED'> {
    const pay = await this.db.payment.findUnique({ where: { gatewayOrderId }, include: { order: true } });
    if (!pay) return 'IGNORED';
    if (pay.status === 'VERIFIED') return 'PAID';
    const s: PaytmStatus = await this.paytm.status(gatewayOrderId);
    const raw = s.raw as object;

    if (s.status === 'TXN_SUCCESS') {
      if (s.mid !== this.paytm.mid || s.orderId !== gatewayOrderId || s.amountPaise !== pay.amount) {
        // Never confirm a payment that doesn't match exactly. Leave it for the admin.
        this.log.error(`MISMATCH ${gatewayOrderId}: paid ${s.amountPaise} expected ${pay.amount} mid ${s.mid}`);
        await this.db.payment.update({ where: { id: pay.id }, data: { gatewayStatus: 'MISMATCH', gatewayRaw: raw, adminNote: `Paytm reported ₹${(s.amountPaise ?? 0) / 100}, expected ₹${pay.amount / 100}. Check in the Paytm dashboard.` } });
        return 'IGNORED';
      }
      const result = await this.db.$transaction(async (tx) => {
        const n = await tx.payment.updateMany({
          where: { id: pay.id, status: { in: ['UNPAID', 'FAILED'] } },
          data: { status: 'VERIFIED', verifiedBy: 'paytm', verifiedAt: new Date(), gatewayTxnId: s.txnId, gatewayStatus: s.status, gatewayRaw: raw },
        });
        if (n.count !== 1) return 'already';
        const ref = `Paytm txn ${s.txnId}${s.bankTxnId ? `, UPI ref ${s.bankTxnId}` : ''}`;
        // Normal case: order waiting for payment -> confirmed
        const c = await tx.order.updateMany({ where: { id: pay.orderId, status: { in: ['PENDING_PAYMENT', 'PAYMENT_REVIEW'] } }, data: { status: 'CONFIRMED', payBy: null } });
        if (c.count === 1) {
          await tx.orderEvent.create({ data: { orderId: pay.orderId, status: 'CONFIRMED', message: `Payment received (${ref}). Your order is confirmed.` } });
          return 'confirmed';
        }
        // Paid after the order was auto-cancelled: take the stock again if it's still there, otherwise flag a refund.
        if (pay.order.status === 'CANCELLED') {
          const items = await tx.orderItem.findMany({ where: { orderId: pay.orderId } });
          let ok = true;
          for (const it of items) {
            const u = await tx.$executeRaw`UPDATE "Product" SET "stock" = "stock" - ${it.qty} WHERE "id" = ${it.productId} AND "stock" >= ${it.qty}`;
            if (u !== 1) { ok = false; break; }
          }
          if (ok) {
            await tx.order.update({ where: { id: pay.orderId }, data: { status: 'CONFIRMED', payBy: null } });
            await tx.orderEvent.create({ data: { orderId: pay.orderId, status: 'CONFIRMED', message: `Payment received after the time limit (${ref}). Your order is confirmed.` } });
            return 'restored';
          }
          throw new Error('restock-failed');
        }
        await tx.orderEvent.create({ data: { orderId: pay.orderId, status: pay.order.status, message: `Payment received (${ref}).` } });
        return 'noted';
      }).catch(async (e) => {
        if (String(e).includes('restock-failed')) {
          // The transaction rolled back; record the payment and flag it for a refund.
          await this.db.payment.updateMany({ where: { id: pay.id, status: { in: ['UNPAID', 'FAILED'] } }, data: { status: 'VERIFIED', verifiedBy: 'paytm', verifiedAt: new Date(), gatewayTxnId: s.txnId, gatewayStatus: s.status, gatewayRaw: raw, adminNote: 'REFUND NEEDED: paid after the order was cancelled and the items are no longer in stock.' } });
          await this.db.orderEvent.create({ data: { orderId: pay.orderId, status: 'CANCELLED', message: 'Your payment arrived after the order was cancelled and the items had sold out. We will refund it to your UPI account.', byAdmin: false } });
          return 'refund';
        }
        throw e;
      });
      if (result !== 'already') {
        this.log.log(`order ${pay.order.orderNo} paid via Paytm (${result})`);
        this.catalog.changed();
      }
      return 'PAID';
    }

    if (s.status === 'TXN_FAILURE') {
      await this.db.payment.updateMany({ where: { id: pay.id, status: 'UNPAID' }, data: { status: 'FAILED', gatewayStatus: s.status, gatewayRaw: raw, adminNote: s.resultMsg || null } });
      return 'FAILED';
    }
    await this.db.payment.update({ where: { id: pay.id }, data: { gatewayStatus: s.status } });
    return 'PENDING';
  }

  /** Every minute: settle open Paytm attempts (missed callbacks, closed browsers), oldest first. */
  async reconcileOpen() {
    if (!this.paytm.enabled) return 0;
    const open = await this.db.payment.findMany({
      where: { gateway: 'paytm', status: 'UNPAID', gatewayOrderId: { not: null }, tokenAt: { lt: new Date(Date.now() - 60_000), gt: new Date(Date.now() - 48 * 3600e3) } },
      orderBy: { tokenAt: 'asc' },
      take: 40,
      select: { gatewayOrderId: true },
    });
    for (const p of open) await this.reconcile(p.gatewayOrderId!).catch((e) => this.log.warn(`reconcile ${p.gatewayOrderId}: ${e}`));
    return open.length;
  }

  /** Paytm's callback/webhook form: verify its checksum, then confirm with the status API. Returns our order number. */
  async handleNotification(form: Record<string, string>, source: 'callback' | 'webhook') {
    const gatewayOrderId = String(form.ORDERID ?? form.orderId ?? '');
    if (!/^[A-Za-z0-9]{4,50}$/.test(gatewayOrderId)) return null;
    const valid = this.paytm.verifyForm(paytmFormString(form), form.CHECKSUMHASH);
    if (!valid) this.log.warn(`${source} with invalid checksum for ${gatewayOrderId}`);
    // Whatever the form says, only the Transaction Status API decides. A forged form can at most trigger a status check.
    await this.reconcile(gatewayOrderId).catch((e) => this.log.warn(`${source} reconcile ${gatewayOrderId}: ${e}`));
    const pay = await this.db.payment.findUnique({ where: { gatewayOrderId }, select: { order: { select: { orderNo: true } } } });
    return pay?.order.orderNo ?? null;
  }
}
