import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { OrdersService } from './orders.service.js';
import { PaymentsService } from '../payments/payments.service.js';

/** Every minute: cancel unpaid UPI/bank orders whose payment window has passed and put their stock back. */
@Injectable()
export class OrdersScheduler {
  private log = new Logger('OrdersScheduler');
  constructor(private orders: OrdersService, private payments: PaymentsService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async expire() {
    // Safe to run on several instances at once: cancel() only succeeds for one of them per order.
    try {
      // First ask Paytm about open payments (so a paid order is never cancelled), then expire the rest.
      await this.payments.reconcileOpen();
      await this.orders.expireUnpaid();
    } catch (e) {
      this.log.error(`expireUnpaid failed: ${e}`);
    }
  }
}
