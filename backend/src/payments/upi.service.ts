import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import QRCode from 'qrcode';

// Direct UPI payment to the shop's own UPI ID: no gateway, no fees.
@Injectable()
export class UpiService {
  constructor(private config: ConfigService) {}

  get upiId() { return this.config.get<string>('UPI_ID') ?? ''; }

  bank() {
    const g = (k: string) => this.config.get<string>(k) ?? '';
    return { name: g('BANK_ACCOUNT_NAME'), account: g('BANK_ACCOUNT_NO'), ifsc: g('BANK_IFSC'), bankName: g('BANK_NAME') };
  }

  link(amountPaise: number, orderNo: string) {
    const q = new URLSearchParams({
      pa: this.upiId, pn: this.config.get<string>('UPI_NAME') ?? 'MAJESTRONICZ', am: (amountPaise / 100).toFixed(2),
      cu: 'INR', tn: `Order ${orderNo}`, tr: orderNo,
    });
    return `upi://pay?${q.toString()}`;
  }

  qrSvg(amountPaise: number, orderNo: string) {
    return QRCode.toString(this.link(amountPaise, orderNo), { type: 'svg', margin: 1, errorCorrectionLevel: 'M', width: 188 });
  }
}
