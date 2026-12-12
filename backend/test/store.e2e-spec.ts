// End-to-end tests of the real API against a separate test database.
//   createdb majestronicz_test && DATABASE_URL=...majestronicz_test npx prisma migrate deploy && ... npm run db:seed
//   npm run test:e2e
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://arul@localhost:5432/majestronicz_test?schema=public';
process.env.FRONTEND_REVALIDATE_URL = '';
process.env.THROTTLE_PER_MINUTE = '100000';
process.env.UPI_ID = 'test@upi';
// This file tests the manual UPI/UTR flow: make sure Paytm is off (env can leak from other test files).
process.env.PAYTM_MID = '';
process.env.PAYTM_MERCHANT_KEY = '';
if (!/majestronicz_test/.test(process.env.DATABASE_URL)) throw new Error('e2e tests only run against the majestronicz_test database');

let app: NestExpressApplication;
let db: any;
let orders: any;
const H = { 'x-mz': '1' };
const PW = 'test-pass-123';
const uniq = () => String(7000000000 + Math.floor(Math.random() * 999999999)).slice(0, 10);

async function newCustomer(state = 'Tamil Nadu') {
  const agent = request.agent(app.getHttpServer());
  const phone = uniq();
  const r = await agent.post('/api/auth/register').set(H).send({ name: 'E2E Customer', phone, email: '', password: PW }).expect(201);
  const a = await agent.post('/api/addresses').set(H)
    .send({ name: 'E2E', phone, line1: '1 Test St', line2: 'Area', city: 'Erode', pin: '638001', state, isDefault: true }).expect(201);
  return { agent, token: r.body.token as string, addressId: a.body.id as string, phone };
}

beforeAll(async () => {
  const { AppModule } = await import('../src/app.module.js');
  const { configureApp } = await import('../src/setup.js');
  const { PrismaService } = await import('../src/prisma/prisma.service.js');
  const { OrdersService } = await import('../src/orders/orders.service.js');
  const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = configureApp(mod.createNestApplication<NestExpressApplication>());
  await app.init();
  db = app.get(PrismaService);
  orders = app.get(OrdersService);
  await db.rateLimit.deleteMany();
  await db.product.updateMany({ where: { id: { in: [576, 822, 823] } }, data: { stock: 1000 } }); // earlier runs may have used them up
});

afterAll(async () => {
  await db.order.deleteMany({ where: { user: { name: { startsWith: 'E2E' } } } });
  await db.user.deleteMany({ where: { name: { startsWith: 'E2E' } } });
  await app.close();
});

describe('catalog', () => {
  it('lists, filters and searches like the old site', async () => {
    const s = request(app.getHttpServer());
    const all = await s.get('/api/catalog/products').expect(200);
    expect(all.body.items).toHaveLength(16);
    const sensors = await s.get('/api/catalog/products?scope=category&slug=sensors').expect(200);
    expect(sensors.body.baseCount).toBe(118);
    const motor = await s.get('/api/catalog/products?scope=collection&slug=motor').expect(200);
    expect(motor.body.baseCount).toBe(60);
    const q = await s.get('/api/catalog/products?scope=search&q=hc-sr04').expect(200);
    expect(q.body.items[0].name).toMatch(/HC-SR04/);
    await s.get('/api/catalog/products?scope=category&slug=nope').expect(404);
    await s.get('/api/catalog/products?scope=evil').expect(400);
  });
});

describe('auth & security', () => {
  it('registers, signs in, rejects bad passwords and duplicate accounts', async () => {
    const c = await newCustomer();
    const me = await c.agent.get('/api/auth/me').expect(200);
    expect(me.body.user.phone).toBe(c.phone);
    const s = request(app.getHttpServer());
    await s.post('/api/auth/login').set(H).send({ id: c.phone, password: 'wrong-password' }).expect(401);
    await s.post('/api/auth/register').set(H).send({ name: 'E2E Dup', phone: c.phone, email: '', password: PW }).expect(409);
    await c.agent.post('/api/auth/logout').set(H).expect(200);
    expect((await c.agent.get('/api/auth/me')).body.user).toBeNull();
  });

  it('blocks cookie writes without the CSRF header, accepts Bearer tokens without it', async () => {
    const c = await newCustomer();
    await c.agent.post('/api/cart/items').send({ productId: 822, delta: 1 }).expect(403);
    await request(app.getHttpServer()).post('/api/cart/items').set('Authorization', `Bearer ${c.token}`).send({ productId: 822, delta: 1 }).expect(201);
  });

  it('keeps customers out of admin routes and other people\'s orders', async () => {
    const a = await newCustomer();
    const b = await newCustomer();
    await a.agent.get('/api/admin/dashboard').expect(403);
    await request(app.getHttpServer()).get('/api/admin/dashboard').expect(401);
    await a.agent.post('/api/cart/items').set(H).send({ productId: 822, delta: 1 }).expect(201);
    const { body } = await a.agent.post('/api/orders').set(H).send({ addressId: a.addressId, pay: 'COD' }).expect(201);
    await b.agent.get(`/api/orders/${body.orderNo}`).expect(404);
    await b.agent.post('/api/orders').set(H).send({ addressId: a.addressId, pay: 'COD' }).expect(400); // someone else's address
  });
});

describe('orders & payments', () => {
  it('charges server-side prices and the right shipping', async () => {
    const tn = await newCustomer('Tamil Nadu');
    const price = (await db.product.findUnique({ where: { id: 576 } })).price; // ₹1,750 robot car
    await tn.agent.post('/api/cart/items').set(H).send({ productId: 576, delta: 1 }).expect(201);
    const upi = await tn.agent.post('/api/orders').set(H).send({ addressId: tn.addressId, pay: 'UPI' }).expect(201);
    const o = await db.order.findUnique({ where: { orderNo: upi.body.orderNo } });
    expect([o.subtotal, o.shipping, o.total]).toEqual([price, 0, price]); // TN prepaid over ₹999 ships free

    const ka = await newCustomer('Karnataka');
    await ka.agent.post('/api/cart/items').set(H).send({ productId: 822, delta: 1 }).expect(201);
    const cod = await ka.agent.post('/api/orders').set(H).send({ addressId: ka.addressId, pay: 'COD' }).expect(201);
    expect((await db.order.findUnique({ where: { orderNo: cod.body.orderNo } })).shipping).toBe(7900);
  });

  it('UPI: UTR once only, admin verifies, order confirmed', async () => {
    const c = await newCustomer();
    await c.agent.post('/api/cart/items').set(H).send({ productId: 822, delta: 2 }).expect(201);
    const { body } = await c.agent.post('/api/orders').set(H).send({ addressId: c.addressId, pay: 'UPI' }).expect(201);
    const detail = await c.agent.get(`/api/orders/${body.orderNo}`).expect(200);
    expect(detail.body.pay.link).toMatch(/^upi:\/\/pay\?pa=test%40upi&/);
    expect(detail.body.pay.qrSvg).toMatch(/^<svg/);
    await c.agent.post(`/api/orders/${body.orderNo}/payment`).set(H).send({ utr: '12' }).expect(400);
    const utr = String(Date.now()).padEnd(12, '7').slice(0, 12);
    await c.agent.post(`/api/orders/${body.orderNo}/payment`).set(H).send({ utr }).expect(201);

    // the same UTR can't be used for another order
    const d = await newCustomer();
    await d.agent.post('/api/cart/items').set(H).send({ productId: 822, delta: 1 }).expect(201);
    const o2 = await d.agent.post('/api/orders').set(H).send({ addressId: d.addressId, pay: 'UPI' }).expect(201);
    await d.agent.post(`/api/orders/${o2.body.orderNo}/payment`).set(H).send({ utr }).expect(409);

    const admin = request.agent(app.getHttpServer());
    await admin.post('/api/auth/login').set(H).send({ id: '9000000001', password: 'test-admin-pass' }).expect(200);
    const pay = await db.payment.findFirst({ where: { utr } });
    await admin.post(`/api/admin/payments/${pay.id}/verify`).set(H).send({ note: '' }).expect(201);
    expect((await c.agent.get(`/api/orders/${body.orderNo}`)).body.status).toBe('CONFIRMED');
  });

  it('unpaid UPI orders expire and stock comes back', async () => {
    const c = await newCustomer();
    const before = (await db.product.findUnique({ where: { id: 823 } })).stock;
    await c.agent.post('/api/cart/items').set(H).send({ productId: 823, delta: 1 }).expect(201);
    const { body } = await c.agent.post('/api/orders').set(H).send({ addressId: c.addressId, pay: 'UPI' }).expect(201);
    expect((await db.product.findUnique({ where: { id: 823 } })).stock).toBe(before - 1);
    await db.order.update({ where: { orderNo: body.orderNo }, data: { payBy: new Date(Date.now() - 1000) } });
    await orders.expireUnpaid();
    expect((await db.order.findUnique({ where: { orderNo: body.orderNo } })).status).toBe('CANCELLED');
    expect((await db.product.findUnique({ where: { id: 823 } })).stock).toBe(before);
  });

  it('admin adds videos and documents to a product; bad links are refused', async () => {
    const admin = request.agent(app.getHttpServer());
    await admin.post('/api/auth/login').set(H).send({ id: '9000000001', password: 'test-admin-pass' }).expect(200);
    const { body: p } = await admin.get('/api/admin/products/824').expect(200);
    const save = (media: object) => admin.patch('/api/admin/products/824').set(H).send({
      name: p.name, displayName: p.displayName, summary: p.summary, description: p.description, brand: p.brand, categoryId: p.categoryId,
      price: p.price, mrp: p.mrp, stock: p.stock, images: p.images, isActive: p.isActive, ...media,
    });
    for (const bad of ['javascript:alert(1)', 'https://evil.example/watch?v=aqz-KE-bpKQ', 'http://youtu.be/aqz-KE-bpKQ']) await save({ videos: [bad] }).expect(400);
    await save({ documents: [{ title: 'x', url: 'javascript:alert(1)' }] }).expect(400);
    await save({ videos: ['https://youtu.be/aqz-KE-bpKQ'], documents: [{ title: 'Datasheet', url: '/docs/a.pdf' }] }).expect(200);
    const { body: shown } = await admin.get('/api/catalog/products/824').expect(200);
    expect(shown.videos).toEqual(['https://youtu.be/aqz-KE-bpKQ']);
    expect(shown.documents).toEqual([{ title: 'Datasheet', url: '/docs/a.pdf' }]);
    await save({ videos: [], documents: [] }).expect(200);
  });

  it('20 customers buying the last unit at once: exactly one order', async () => {
    const PRODUCT = 5;
    const original = (await db.product.findUnique({ where: { id: PRODUCT } })).stock;
    const buyers = [];
    for (let i = 0; i < 20; i++) {
      await db.rateLimit.deleteMany(); // sign-up is limited to 10 per hour per IP; all test buyers share one IP
      buyers.push(await newCustomer());
    }
    await db.product.update({ where: { id: PRODUCT }, data: { stock: 20 } });
    for (const b of buyers) await b.agent.post('/api/cart/items').set(H).send({ productId: PRODUCT, delta: 1 }).expect(201);
    await db.product.update({ where: { id: PRODUCT }, data: { stock: 1 } });
    const results = await Promise.all(buyers.map((b) => b.agent.post('/api/orders').set(H).send({ addressId: b.addressId, pay: 'COD' })));
    const codes = results.map((r) => r.status).sort();
    expect(codes.filter((c) => c === 201)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(19);
    expect((await db.product.findUnique({ where: { id: PRODUCT } })).stock).toBe(0);
    await db.product.update({ where: { id: PRODUCT }, data: { stock: original } });
  }, 60_000);
});
