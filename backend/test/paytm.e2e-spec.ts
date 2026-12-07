// Paytm UPI flow end to end, against a fake Paytm server that checks our signatures and answers like Paytm.
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createRequire } from 'node:module';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';

const PaytmChecksum = createRequire(import.meta.url)('paytmchecksum');
const MID = 'TESTMID0001';
const KEY = 'TestMerchantKy16';

// ---- fake Paytm ----
type Txn = { status: 'TXN_SUCCESS' | 'TXN_FAILURE' | 'PENDING'; amount?: string };
const txns = new Map<string, Txn>(); // gatewayOrderId -> what Paytm would report
const initiated: any[] = [];
let badSignatures = 0;
const fake = http.createServer((req, res) => {
  let data = '';
  req.on('data', (c) => (data += c));
  req.on('end', async () => {
    const j = JSON.parse(data || '{}');
    const bodyStr = JSON.stringify(j.body);
    if (!PaytmChecksum.verifySignature(bodyStr, KEY, j.head?.signature)) badSignatures++;
    let body: any;
    if (req.url!.startsWith('/theia/api/v1/initiateTransaction')) {
      initiated.push(j.body);
      body = { resultInfo: { resultStatus: 'S', resultCode: '0000', resultMsg: 'Success' }, txnToken: `tok-${j.body.orderId}` };
    } else if (req.url === '/v3/order/status') {
      const t = txns.get(j.body.orderId);
      body = t
        ? { resultInfo: { resultStatus: t.status, resultCode: t.status === 'TXN_SUCCESS' ? '01' : '227', resultMsg: t.status },
            txnId: `PTM${j.body.orderId}`, bankTxnId: '412345678901', orderId: j.body.orderId, txnAmount: t.amount, mid: MID, paymentMode: 'UPI' }
        : { resultInfo: { resultStatus: 'PENDING', resultCode: '402', resultMsg: 'Pending' }, orderId: j.body.orderId, mid: MID };
    }
    const signature = await PaytmChecksum.generateSignature(JSON.stringify(body), KEY);
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ head: { signature }, body }));
  });
});

let app: NestExpressApplication;
let db: any;
let payments: any;
let ordersSvc: any;
const H = { 'x-mz': '1' };

beforeAll(async () => {
  await new Promise<void>((r) => fake.listen(0, r));
  const port = (fake.address() as AddressInfo).port;
  Object.assign(process.env, {
    DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://arul@localhost:5432/majestronicz_test?schema=public',
    FRONTEND_REVALIDATE_URL: '', THROTTLE_PER_MINUTE: '100000', SITE_URL: 'https://shop.example',
    PAYTM_MID: MID, PAYTM_MERCHANT_KEY: KEY, PAYTM_HOST: `http://127.0.0.1:${port}`,
    PAYTM_CALLBACK_URL: 'https://shop.example/api/payments/paytm/callback', PAYTM_WEBSITE: 'WEBSTAGING',
  });
  if (!/majestronicz_test/.test(process.env.DATABASE_URL!)) throw new Error('tests only run against majestronicz_test');
  const { AppModule } = await import('../src/app.module.js');
  const { configureApp } = await import('../src/setup.js');
  const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(mod.createNestApplication<NestExpressApplication>());
  await app.init();
  db = app.get((await import('../src/prisma/prisma.service.js')).PrismaService);
  payments = app.get((await import('../src/payments/payments.service.js')).PaymentsService);
  ordersSvc = app.get((await import('../src/orders/orders.service.js')).OrdersService);
  await db.rateLimit.deleteMany();
  await db.product.updateMany({ where: { id: { in: [822, 823] } }, data: { stock: 1000 } }); // earlier runs may have used them up
});

afterAll(async () => {
  await db.order.deleteMany({ where: { user: { name: { startsWith: 'PTM' } } } });
  await db.user.deleteMany({ where: { name: { startsWith: 'PTM' } } });
  await app.close();
  fake.close();
});

async function orderWithPaytm(productId = 822, qty = 1) {
  await db.rateLimit.deleteMany();
  const agent = request.agent(app.getHttpServer());
  const phone = String(6000000000 + Math.floor(Math.random() * 999999999)).slice(0, 10);
  await agent.post('/api/auth/register').set(H).send({ name: 'PTM Customer', phone, email: '', password: 'test-pass-123' }).expect(201);
  const a = await agent.post('/api/addresses').set(H).send({ name: 'PTM', phone, line1: '1 St', line2: 'Area', city: 'Erode', pin: '638001', state: 'Tamil Nadu', isDefault: true }).expect(201);
  await agent.post('/api/cart/items').set(H).send({ productId, delta: qty }).expect(201);
  const o = await agent.post('/api/orders').set(H).send({ addressId: a.body.id, pay: 'PAYTM' });
  if (o.status !== 201) throw new Error('place order: ' + o.status + ' ' + JSON.stringify(o.body));
  const orderNo = o.body.orderNo as string;
  const start = await agent.post(`/api/orders/${orderNo}/paytm`).set(H).expect(201);
  return { agent, orderNo, start: start.body, order: await db.order.findUnique({ where: { orderNo } }) };
}

async function signedForm(f: Record<string, string>) {
  return { ...f, CHECKSUMHASH: await PaytmChecksum.generateSignature({ ...f }, KEY) };
}

describe('Paytm UPI', () => {
  it('offers Paytm + COD only, and rejects the manual UPI method', async () => {
    const r = await request(app.getHttpServer()).get('/api/payments/methods').expect(200);
    expect(r.body.methods).toEqual(['PAYTM', 'COD']);
  });

  it('starts a UPI-only payment with a correctly signed request', async () => {
    const { start, order } = await orderWithPaytm();
    expect(start).toMatchObject({ paid: false, mid: MID, orderId: `${order.orderNo}P1`, txnToken: `tok-${order.orderNo}P1`, amount: (order.total / 100).toFixed(2) });
    const req = initiated.find((b) => b.orderId === `${order.orderNo}P1`);
    expect(req.enablePaymentMode).toEqual([{ mode: 'UPI', channels: ['UPI', 'UPIPUSH', 'UPIPUSHEXPRESS'] }]);
    expect(req.txnAmount).toEqual({ value: (order.total / 100).toFixed(2), currency: 'INR' });
    expect(badSignatures).toBe(0);
  });

  it('callback + status API success confirms the order exactly once', async () => {
    const { orderNo, start, order } = await orderWithPaytm();
    txns.set(start.orderId, { status: 'TXN_SUCCESS', amount: (order.total / 100).toFixed(2) });
    const form = await signedForm({ ORDERID: start.orderId, MID, STATUS: 'TXN_SUCCESS', TXNAMOUNT: (order.total / 100).toFixed(2) });
    const r = await request(app.getHttpServer()).post('/api/payments/paytm/callback').type('form').send(form).expect(303);
    expect(r.headers.location).toBe(`https://shop.example/order/${orderNo}`);
    // webhook + second callback: no double processing
    await request(app.getHttpServer()).post('/api/payments/paytm/webhook').type('form').send(form).expect(200);
    await request(app.getHttpServer()).post('/api/payments/paytm/callback').type('form').send(form).expect(303);
    const o = await db.order.findUnique({ where: { orderNo }, include: { payments: true, events: true } });
    expect(o.status).toBe('CONFIRMED');
    expect(o.payments.filter((p: any) => p.status === 'VERIFIED')).toHaveLength(1);
    expect(o.events.filter((e: any) => e.message.startsWith('Payment received'))).toHaveLength(1);
  });

  it('a forged "success" callback does nothing when Paytm says it is not paid', async () => {
    const { orderNo, start } = await orderWithPaytm();
    const forged = { ORDERID: start.orderId, MID, STATUS: 'TXN_SUCCESS', TXNAMOUNT: '1.00', CHECKSUMHASH: 'forged' };
    await request(app.getHttpServer()).post('/api/payments/paytm/callback').type('form').send(forged).expect(303);
    expect((await db.order.findUnique({ where: { orderNo } })).status).toBe('PENDING_PAYMENT');
  });

  it('never confirms when the paid amount differs', async () => {
    const { orderNo, start } = await orderWithPaytm();
    txns.set(start.orderId, { status: 'TXN_SUCCESS', amount: '1.00' });
    expect(await payments.reconcile(start.orderId)).toBe('IGNORED');
    expect((await db.order.findUnique({ where: { orderNo } })).status).toBe('PENDING_PAYMENT');
    expect((await db.payment.findUnique({ where: { gatewayOrderId: start.orderId } })).gatewayStatus).toBe('MISMATCH');
  });

  it('failed payment can be retried with a new Paytm order id', async () => {
    const { agent, orderNo, start, order } = await orderWithPaytm();
    txns.set(start.orderId, { status: 'TXN_FAILURE' });
    await agent.post(`/api/orders/${orderNo}/paytm/check`).set(H).expect(201);
    expect((await db.payment.findUnique({ where: { gatewayOrderId: start.orderId } })).status).toBe('FAILED');
    const again = await agent.post(`/api/orders/${orderNo}/paytm`).set(H).expect(201);
    expect(again.body.orderId).toBe(`${orderNo}P2`);
    txns.set(again.body.orderId, { status: 'TXN_SUCCESS', amount: (order.total / 100).toFixed(2) });
    const chk = await agent.post(`/api/orders/${orderNo}/paytm/check`).set(H).expect(201);
    expect(chk.body.status).toBe('CONFIRMED');
  });

  it('the minute job confirms payments whose callback never arrived, before expiring orders', async () => {
    const { orderNo, start, order } = await orderWithPaytm();
    txns.set(start.orderId, { status: 'TXN_SUCCESS', amount: (order.total / 100).toFixed(2) });
    await db.payment.update({ where: { gatewayOrderId: start.orderId }, data: { tokenAt: new Date(Date.now() - 5 * 60e3) } });
    await db.order.update({ where: { orderNo }, data: { payBy: new Date(Date.now() - 1000) } }); // time is up
    await payments.reconcileOpen();
    await ordersSvc.expireUnpaid();
    expect((await db.order.findUnique({ where: { orderNo } })).status).toBe('CONFIRMED');
  });

  it('payment arriving after the order was cancelled: order restored if stock allows', async () => {
    const { orderNo, start, order } = await orderWithPaytm(823, 1);
    await db.order.update({ where: { orderNo }, data: { payBy: new Date(Date.now() - 1000) } });
    await db.payment.update({ where: { gatewayOrderId: start.orderId }, data: { tokenAt: new Date() } }); // not picked up yet
    await ordersSvc.expireUnpaid();
    expect((await db.order.findUnique({ where: { orderNo } })).status).toBe('CANCELLED');
    txns.set(start.orderId, { status: 'TXN_SUCCESS', amount: (order.total / 100).toFixed(2) });
    expect(await payments.reconcile(start.orderId)).toBe('PAID');
    expect((await db.order.findUnique({ where: { orderNo } })).status).toBe('CONFIRMED');
  });
});
