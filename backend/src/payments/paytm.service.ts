import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { paytmSign, paytmVerify } from './paytm-checksum.js';

export type PaytmStatus = {
  status: 'TXN_SUCCESS' | 'TXN_FAILURE' | 'PENDING' | 'NO_RECORD_FOUND' | string;
  resultCode: string;
  resultMsg: string;
  orderId: string;
  mid: string;
  txnId: string | null;
  bankTxnId: string | null;
  amountPaise: number | null;
  paymentMode: string | null;
  raw: unknown;
};

/** "1908.00" -> 190800 (exact, no floating point). */
export function rupeesToPaise(v: unknown): number | null {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(v ?? '').trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}
const paiseToRupees = (p: number) => `${Math.floor(p / 100)}.${String(p % 100).padStart(2, '0')}`;

/**
 * Paytm Payment Gateway (UPI only). Docs: https://www.paytmpayments.com/docs/
 * - initiate(): Initiate Transaction API -> txnToken for JS Checkout (valid 15 minutes)
 * - status():   Transaction Status API (v3/order/status). This is the source of truth for every payment:
 *               callbacks and webhooks only tell us *when* to ask.
 */
@Injectable()
export class PaytmService {
  private log = new Logger('Paytm');
  constructor(private config: ConfigService) {}

  get mid() { return this.config.get<string>('PAYTM_MID') ?? ''; }
  private get key() { return this.config.get<string>('PAYTM_MERCHANT_KEY') ?? ''; }
  get host() { return (this.config.get<string>('PAYTM_HOST') ?? 'https://securestage.paytmpayments.com').replace(/\/$/, ''); }
  get website() { return this.config.get<string>('PAYTM_WEBSITE') ?? 'WEBSTAGING'; }
  get callbackUrl() { return this.config.get<string>('PAYTM_CALLBACK_URL') ?? ''; }
  /** JS Checkout script. Copy the exact URL from the Paytm dashboard ("Generate JS Code") if it differs. */
  get checkoutJsUrl() { return this.config.get<string>('PAYTM_CHECKOUT_JS_URL') || `${this.host}/merchantpgpui/checkoutjs/merchants/${this.mid}.js`; }

  /** Paytm is used only when fully configured (merchant keys are 16 characters). */
  get enabled() { return !!this.mid && this.key.length === 16 && !!this.callbackUrl; }

  verifyForm(paramsString: string, checksum: string | undefined) {
    return this.enabled && paytmVerify(paramsString, this.key, checksum);
  }

  private async post(path: string, body: Record<string, unknown>) {
    if (!this.enabled) throw new ServiceUnavailableException({ message: 'Online payment is not available right now.' });
    const bodyStr = JSON.stringify(body);
    const signature = paytmSign(bodyStr, this.key);
    const res = await fetch(`${this.host}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: `{"body":${bodyStr},"head":${JSON.stringify({ signature, channelId: 'WEB', version: 'v1' })}}`,
      signal: AbortSignal.timeout(15_000),
    });
    const text = await res.text();
    let json: { head?: { signature?: string }; body?: Record<string, any> };
    try {
      json = JSON.parse(text);
    } catch {
      throw new ServiceUnavailableException({ message: 'Payment gateway did not respond properly. Please try again.' });
    }
    // Responses come over HTTPS from Paytm's own host; the signature is an extra check, logged if it doesn't match.
    if (json.head?.signature && json.body && !paytmVerify(JSON.stringify(json.body), this.key, json.head.signature))
      this.log.warn(`response signature mismatch on ${path.split('?')[0]}`);
    return json.body ?? {};
  }

  /** Starts a UPI-only payment and returns the txnToken for JS Checkout. */
  async initiate(p: { gatewayOrderId: string; amountPaise: number; custId: string; mobile?: string; email?: string | null }) {
    const body = await this.post(`/theia/api/v1/initiateTransaction?mid=${encodeURIComponent(this.mid)}&orderId=${encodeURIComponent(p.gatewayOrderId)}`, {
      requestType: 'Payment',
      mid: this.mid,
      websiteName: this.website,
      orderId: p.gatewayOrderId,
      callbackUrl: this.callbackUrl,
      txnAmount: { value: paiseToRupees(p.amountPaise), currency: 'INR' },
      userInfo: { custId: p.custId, ...(p.mobile ? { mobile: p.mobile } : {}), ...(p.email ? { email: p.email } : {}) },
      // UPI only (collect, intent/QR and push). Cards / netbanking / wallets are not offered.
      enablePaymentMode: [{ mode: 'UPI', channels: ['UPI', 'UPIPUSH', 'UPIPUSHEXPRESS'] }],
    });
    const r = body.resultInfo ?? {};
    const token = r.txnToken ?? body.txnToken;
    if (r.resultStatus !== 'S' || !token) {
      this.log.error(`initiateTransaction failed for ${p.gatewayOrderId}: ${r.resultCode} ${r.resultMsg}`);
      throw new ServiceUnavailableException({ message: 'Could not start the payment. Please try again in a minute.' });
    }
    return token as string;
  }

  async status(gatewayOrderId: string): Promise<PaytmStatus> {
    const body = await this.post('/v3/order/status', { mid: this.mid, orderId: gatewayOrderId });
    const r = body.resultInfo ?? {};
    return {
      status: r.resultStatus ?? 'UNKNOWN',
      resultCode: String(r.resultCode ?? ''),
      resultMsg: String(r.resultMsg ?? ''),
      orderId: String(body.orderId ?? ''),
      mid: String(body.mid ?? ''),
      txnId: body.txnId ?? null,
      bankTxnId: body.bankTxnId ?? null,
      amountPaise: rupeesToPaise(body.txnAmount),
      paymentMode: body.paymentMode ?? null,
      raw: body,
    };
  }
}
