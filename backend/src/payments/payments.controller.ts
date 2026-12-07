import { Body, Controller, Get, HttpCode, Param, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { Authed, CurrentUser, SkipCsrf } from '../common/auth.js';
import type { SessionUser } from '../common/session.service.js';
import { RateLimitService } from '../common/rate-limit.service.js';
import { PaymentsService } from './payments.service.js';

@ApiTags('payments')
@Controller()
export class PaymentsController {
  constructor(private payments: PaymentsService, private limits: RateLimitService, private config: ConfigService) {}

  /** Which payment methods the checkout should offer. */
  @Get('payments/methods')
  methods() {
    return { methods: this.payments.methods() };
  }

  /** Start (or resume) the Paytm UPI payment for an order. */
  @Post('orders/:orderNo/paytm')
  @Authed()
  async start(@Param('orderNo') orderNo: string, @CurrentUser() u: SessionUser) {
    await this.limits.enforce(`paytm-start:${u.id}`, 30, 3600, 'Too many payment attempts. Please contact us on WhatsApp.');
    return this.payments.start(u, orderNo);
  }

  /** Ask Paytm right now whether the order has been paid. */
  @Post('orders/:orderNo/paytm/check')
  @Authed()
  async check(@Param('orderNo') orderNo: string, @CurrentUser() u: SessionUser) {
    await this.limits.enforce(`paytm-check:${u.id}`, 120, 3600, 'Please wait a moment and try again.');
    return { status: await this.payments.check(u.id, orderNo) };
  }

  /**
   * Paytm sends the customer's browser here (form POST) after payment. Cross-site, so no session cookie and no
   * X-MZ header: it is authenticated by Paytm's checksum and, above all, by the status API check.
   */
  @Post('payments/paytm/callback')
  @SkipCsrf()
  async callback(@Body() form: Record<string, string>, @Res() res: Response) {
    const orderNo = await this.payments.handleNotification(form ?? {}, 'callback');
    const site = (this.config.get<string>('SITE_URL') ?? 'http://localhost:3000').replace(/\/$/, '');
    res.redirect(303, orderNo ? `${site}/order/${encodeURIComponent(orderNo)}` : `${site}/account/orders`);
  }

  /** Paytm "Payment Status" webhook (server to server), configured in the Paytm dashboard. */
  @Post('payments/paytm/webhook')
  @SkipCsrf()
  @HttpCode(200)
  async webhook(@Body() form: Record<string, string>) {
    await this.payments.handleNotification(form ?? {}, 'webhook');
    return { ok: true };
  }
}
