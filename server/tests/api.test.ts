import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { expireCardReservations } from '../src/jobs/expireCardReservations.js';
import bcrypt from 'bcryptjs';
import { outbox } from '../src/lib/email.js';

const app = createApp();
const H = 3_600_000;
let n = 0;
const phone = () => `+96278${String(Date.now() % 10000).padStart(4, '0')}${String(n++).padStart(3, '0')}`;

async function signup(role: 'CUSTOMER' | 'VENDOR', extra: object = {}) {
  const ph = phone();
  const res = await request(app).post('/api/auth/signup').send({ name: 'Test User', phone: ph, password: 'password123', role, email: `u${ph.slice(1)}@test.jo`, ...extra });
  expect(res.status).toBe(201);
  return res.body.token as string;
}
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

let adminToken: string;
let vendorToken: string;
let vendorId: string;

const bagBody = (o: object = {}) => ({
  titleAr: 'كيس مخبوزات', titleEn: 'Bakery Bag', originalValue: 6000, price: 2500, quantity: 3,
  pickupStart: new Date(Date.now() + 3 * H).toISOString(), pickupEnd: new Date(Date.now() + 5 * H).toISOString(), ...o,
});

beforeAll(async () => {
  await prisma.user.create({ data: { name: 'Admin', phone: '+962790000999', role: 'ADMIN', passwordHash: await bcrypt.hash('adminpass1', 4) } });
  adminToken = (await request(app).post('/api/auth/login').send({ phone: '0790000999', password: 'adminpass1' })).body.token;
  vendorToken = await signup('VENDOR');
});
afterAll(async () => { await prisma.$disconnect(); });

describe('auth', () => {
  it('normalises Jordanian phones and rejects bad ones', async () => {
    const bad = await request(app).post('/api/auth/signup').send({ name: 'X Y', phone: '12345', password: 'password123', email: `x${Date.now()}${n++}@test.jo` });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    const res = await request(app).post('/api/auth/signup').send({ name: 'Rami', phone: '079 555 1234', password: 'password123', email: `x${Date.now()}${n++}@test.jo` });
    expect(res.body.user.phone).toBe('+962795551234');
    expect(res.body.user.language).toBe('ar');
    const dup = await request(app).post('/api/auth/signup').send({ name: 'Rami', phone: '+962795551234', password: 'password123', email: `x${Date.now()}${n++}@test.jo` });
    expect(dup.body.error.code).toBe('PHONE_TAKEN');
  });
  it('cannot self-register as admin', async () => {
    const res = await request(app).post('/api/auth/signup').send({ name: 'Evil', phone: phone(), password: 'password123', email: `x${Date.now()}${n++}@test.jo`, role: 'ADMIN' });
    expect(res.status).toBe(400);
  });
  it('OTP is a clearly-marked stub', async () => {
    expect((await request(app).post('/api/auth/otp/send')).body.error.code).toBe('OTP_NOT_IMPLEMENTED');
  });
});

describe('change password', () => {
  it('needs the current password, refuses the demo password, and the new one works', async () => {
    const ph = phone();
    const tok = (await request(app).post('/api/auth/signup').send({ name: 'Pw User', phone: ph, password: 'password123', email: `x${Date.now()}${n++}@test.jo` })).body.token;
    expect((await request(app).post('/api/auth/password').set(auth(tok)).send({ currentPassword: 'nope', newPassword: 'newpass123' })).body.error.code).toBe('WRONG_PASSWORD');
    expect((await request(app).post('/api/auth/password').set(auth(tok)).send({ currentPassword: 'password123', newPassword: 'Goodie2026!' })).body.error.code).toBe('PASSWORD_NOT_ALLOWED');
    expect((await request(app).post('/api/auth/password').set(auth(tok)).send({ currentPassword: 'password123', newPassword: 'newpass123' })).status).toBe(200);
    expect((await request(app).post('/api/auth/login').send({ phone: ph, password: 'password123' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ phone: ph, password: 'newpass123' })).status).toBe(200);
  });
  it('flags an admin still on the demo password', async () => {
    await prisma.user.create({ data: { name: 'Demo Admin', phone: '+962790000998', role: 'ADMIN', passwordHash: await bcrypt.hash('Goodie2026!', 4) } });
    const res = await request(app).post('/api/auth/login').send({ phone: '0790000998', password: 'Goodie2026!' });
    expect(res.body.user.usesDemoPassword).toBe(true);
    expect((await request(app).get('/api/auth/me').set(auth(adminToken))).body.user.usesDemoPassword).toBe(false);
  });
});

describe('DoD 1: vendor signs up → admin approves → posts a bag', () => {
  it('works end to end', async () => {
    const created = await request(app).post('/api/vendor/profile').set(auth(vendorToken)).send({
      businessName: 'Test Bakery', category: 'BAKERY', neighbourhood: 'ABDOUN', lat: 31.946, lng: 35.882, address: 'Cairo Street, Abdoun',
    });
    expect(created.status).toBe(201);
    expect(created.body.vendor.status).toBe('PENDING');
    vendorId = created.body.vendor.id;

    const early = await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody());
    expect(early.status).toBe(403);

    const pending = await request(app).get('/api/admin/vendors?status=PENDING').set(auth(adminToken));
    expect(pending.body.vendors.map((v: any) => v.id)).toContain(vendorId);
    const notAdmin = await request(app).get('/api/admin/vendors').set(auth(vendorToken));
    expect(notAdmin.status).toBe(403);

    const ok = await request(app).patch(`/api/admin/vendors/${vendorId}/status`).set(auth(adminToken)).send({ status: 'APPROVED' });
    expect(ok.body.vendor.status).toBe('APPROVED');

    const bag = await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody());
    expect(bag.status).toBe(201);
    expect(bag.body.bag.quantityLeft).toBe(3);

    const list = await request(app).get('/api/bags?neighbourhood=ABDOUN&availableNow=true');
    expect(list.body.bags.map((b: any) => b.id)).toContain(bag.body.bag.id);
  });

  it('rejects price above 50% of value', async () => {
    const res = await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody({ originalValue: 4000, price: 2001 }));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PRICE_TOO_HIGH');
    const edge = await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody({ originalValue: 4000, price: 2000 }));
    expect(edge.status).toBe(201);
  });

  it('quick-add posts a bag with defaults', async () => {
    const res = await request(app).post('/api/vendor/bags/quick').set(auth(vendorToken)).send({});
    expect(res.status).toBe(201);
    expect(res.body.bag.price * 2).toBeLessThanOrEqual(res.body.bag.originalValue);
    expect(new Date(res.body.bag.pickupEnd).getTime()).toBeGreaterThan(Date.now() + 30 * 60_000);
  });

  it('can pause a bag, which hides it from customers', async () => {
    const bag = (await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody())).body.bag;
    await request(app).patch(`/api/vendor/bags/${bag.id}/active`).set(auth(vendorToken)).send({ isActive: false });
    const list = await request(app).get('/api/bags');
    expect(list.body.bags.map((b: any) => b.id)).not.toContain(bag.id);
  });
});

describe('ordering rules', () => {
  it('DoD 2+4: reserve gets a 4-digit code; vendor enters it → COLLECTED', async () => {
    const bag = (await request(app).post('/api/vendor/bags').set(auth(vendorToken))
      .send(bagBody({ pickupStart: new Date(Date.now() - H).toISOString(), pickupEnd: new Date(Date.now() + 2 * H).toISOString() }))).body.bag;
    const c = await signup('CUSTOMER');
    const r = await request(app).post('/api/orders').set(auth(c)).send({ bagId: bag.id, quantity: 1, paymentMethod: 'CASH' });
    expect(r.status).toBe(201);
    expect(r.body.order.pickupCode).toMatch(/^\d{4}$/);
    expect(r.body.order.qr).toBe(`GOODIE:${r.body.order.id}:${r.body.order.pickupCode}`);
    expect(r.body.order.status).toBe('RESERVED');
    expect(r.body.order.total).toBe(2500);

    const look = await request(app).post('/api/vendor/pickups/lookup').set(auth(vendorToken)).send({ code: r.body.order.pickupCode });
    expect(look.body.order.id).toBe(r.body.order.id);
    const scan = await request(app).post('/api/vendor/pickups/lookup').set(auth(vendorToken)).send({ code: r.body.order.qr });
    expect(scan.body.order.id).toBe(r.body.order.id);

    const col = await request(app).post(`/api/vendor/orders/${r.body.order.id}/collect`).set(auth(vendorToken));
    expect(col.body.order.status).toBe('COLLECTED');
    const again = await request(app).post(`/api/vendor/orders/${r.body.order.id}/collect`).set(auth(vendorToken));
    expect(again.body.error.code).toBe('ALREADY_COLLECTED');

    const mine = await request(app).get('/api/orders/mine').set(auth(c));
    expect(mine.body.orders[0].status).toBe('COLLECTED');
  });

  it('DoD 3: two customers reserving the last bag at once → exactly one succeeds', async () => {
    for (let round = 0; round < 5; round++) {
      const bag = (await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody({ quantity: 1 }))).body.bag;
      const [a, b] = await Promise.all([signup('CUSTOMER'), signup('CUSTOMER')]);
      const results = await Promise.all([a, b].map((t) => request(app).post('/api/orders').set(auth(t)).send({ bagId: bag.id })));
      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([201, 409]);
      expect(results.find((r) => r.status === 409)!.body.error.code).toBe('BAG_SOLD_OUT');
      const fresh = await prisma.bag.findUniqueOrThrow({ where: { id: bag.id } });
      expect(fresh.quantityLeft).toBe(0);
    }
  });

  it('10 customers racing for 3 bags → exactly 3 orders, quantityLeft 0, unique codes', async () => {
    const bag = (await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody({ quantity: 3 }))).body.bag;
    const tokens = await Promise.all(Array.from({ length: 10 }, () => signup('CUSTOMER')));
    const results = await Promise.all(tokens.map((t) => request(app).post('/api/orders').set(auth(t)).send({ bagId: bag.id })));
    const ok = results.filter((r) => r.status === 201);
    expect(ok).toHaveLength(3);
    expect(new Set(ok.map((r) => r.body.order.pickupCode)).size).toBe(3);
    expect((await prisma.bag.findUniqueOrThrow({ where: { id: bag.id } })).quantityLeft).toBe(0);
  });

  it('reservations close 30 minutes before pickupEnd', async () => {
    const bag = await prisma.bag.create({ data: {
      vendorId, titleAr: 'x', titleEn: 'x', category: 'BAKERY', originalValue: 4000, price: 1500, quantity: 2, quantityLeft: 2,
      pickupStart: new Date(Date.now() - H), pickupEnd: new Date(Date.now() + 20 * 60_000),
    } });
    const c = await signup('CUSTOMER');
    const r = await request(app).post('/api/orders').set(auth(c)).send({ bagId: bag.id });
    expect(r.body.error.code).toBe('RESERVATIONS_CLOSED');
    const listed = await request(app).get('/api/bags?availableNow=true');
    expect(listed.body.bags.map((b: any) => b.id)).not.toContain(bag.id);
  });

  it('cancel allowed >2h before pickupStart (restores quantity), refused after', async () => {
    const bag = (await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody({ quantity: 2 }))).body.bag; // starts in 3h
    const c = await signup('CUSTOMER');
    const o = (await request(app).post('/api/orders').set(auth(c)).send({ bagId: bag.id })).body.order;
    const cancel = await request(app).post(`/api/orders/${o.id}/cancel`).set(auth(c));
    expect(cancel.body.order.status).toBe('CANCELLED');
    expect((await prisma.bag.findUniqueOrThrow({ where: { id: bag.id } })).quantityLeft).toBe(2);

    const soon = (await request(app).post('/api/vendor/bags').set(auth(vendorToken))
      .send(bagBody({ pickupStart: new Date(Date.now() + H).toISOString(), pickupEnd: new Date(Date.now() + 3 * H).toISOString() }))).body.bag;
    const o2 = (await request(app).post('/api/orders').set(auth(c)).send({ bagId: soon.id })).body.order;
    const late = await request(app).post(`/api/orders/${o2.id}/cancel`).set(auth(c));
    expect(late.body.error.code).toBe('CANCEL_WINDOW_PASSED');
  });

  it('no-show only after pickup starts; other customers cannot see my order', async () => {
    const bag = (await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody())).body.bag;
    const c = await signup('CUSTOMER');
    const o = (await request(app).post('/api/orders').set(auth(c)).send({ bagId: bag.id })).body.order;
    const early = await request(app).post(`/api/vendor/orders/${o.id}/no-show`).set(auth(vendorToken));
    expect(early.body.error.code).toBe('PICKUP_NOT_STARTED');
    const other = await signup('CUSTOMER');
    expect((await request(app).get(`/api/orders/${o.id}`).set(auth(other))).status).toBe(404);
  });

  it('vendor cannot lower quantity below already-reserved', async () => {
    const bag = (await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody({ quantity: 3 }))).body.bag;
    const c = await signup('CUSTOMER');
    await request(app).post('/api/orders').set(auth(c)).send({ bagId: bag.id, quantity: 2 });
    const bad = await request(app).patch(`/api/vendor/bags/${bag.id}`).set(auth(vendorToken)).send({ quantity: 1 });
    expect(bad.body.error.code).toBe('QUANTITY_BELOW_RESERVED');
    const ok = await request(app).patch(`/api/vendor/bags/${bag.id}`).set(auth(vendorToken)).send({ quantity: 5 });
    expect(ok.body.bag.quantityLeft).toBe(3);
  });

  it('card payment is not available yet; expiry job restores quantity for expired card holds', async () => {
    const bag = (await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody({ quantity: 2 }))).body.bag;
    const c = await signup('CUSTOMER');
    const r = await request(app).post('/api/orders').set(auth(c)).send({ bagId: bag.id, paymentMethod: 'CARD' });
    expect(r.body.error.code).toBe('CARD_NOT_AVAILABLE');
    // Simulate a Stage-2 card hold that expired
    const user = await prisma.user.findFirstOrThrow({ where: { role: 'CUSTOMER' } });
    await prisma.bag.update({ where: { id: bag.id }, data: { quantityLeft: 1 } });
    await prisma.order.create({ data: { bagId: bag.id, customerId: user.id, quantity: 1, total: 2500, paymentMethod: 'CARD', pickupCode: '9999', expiresAt: new Date(Date.now() - 1000) } });
    expect(await expireCardReservations()).toBe(1);
    expect((await prisma.bag.findUniqueOrThrow({ where: { id: bag.id } })).quantityLeft).toBe(2);
  });

  it('returns clear JSON errors', async () => {
    expect((await request(app).get('/api/nope')).body.error.code).toBe('NOT_FOUND');
    expect((await request(app).post('/api/orders').send({})).body.error.code).toBe('UNAUTHORIZED');
    const bad = await request(app).post('/api/auth/login').set('content-type', 'application/json').send('{bad');
    expect(bad.body.error.code).toBe('BAD_JSON');
  });
});

describe('vendor review and profiles', () => {
  it('admin sees a full review page with owner contact and stats; others cannot', async () => {
    const res = await request(app).get(`/api/admin/vendors/${vendorId}`).set(auth(adminToken));
    expect(res.status).toBe(200);
    expect(res.body.vendor.owner.phone).toMatch(/^\+9627/);
    expect(res.body.stats.collected).toBeGreaterThanOrEqual(1);
    expect(res.body.stats.bagsTotal).toBeGreaterThan(0);
    expect(Array.isArray(res.body.recentBags)).toBe(true);
    expect((await request(app).get(`/api/admin/vendors/${vendorId}`).set(auth(vendorToken))).status).toBe(403);
    const counts = await request(app).get('/api/admin/vendors/counts').set(auth(adminToken));
    expect(counts.body.counts.APPROVED).toBeGreaterThanOrEqual(1);
  });

  it('vendor can edit their own profile but not their status', async () => {
    const res = await request(app).patch('/api/vendor/profile').set(auth(vendorToken)).send({ address: 'Cairo Street, next to the pharmacy', cashEnabled: true, status: 'APPROVED' });
    expect(res.status).toBe(200);
    expect(res.body.vendor.address).toBe('Cairo Street, next to the pharmacy');
  });

  it('public shop page shows approved vendors only', async () => {
    const ok = await request(app).get(`/api/vendors/${vendorId}`);
    expect(ok.status).toBe(200);
    expect(ok.body.vendor.businessName).toBe('Test Bakery');
    await request(app).patch(`/api/admin/vendors/${vendorId}/status`).set(auth(adminToken)).send({ status: 'SUSPENDED' });
    expect((await request(app).get(`/api/vendors/${vendorId}`)).status).toBe(404);
    await request(app).patch(`/api/admin/vendors/${vendorId}/status`).set(auth(adminToken)).send({ status: 'APPROVED' });
  });
});

describe('business registration', () => {
  const shop = (o: object = {}) => ({ category: 'BAKERY', neighbourhood: 'ABDOUN', lat: 31.946, lng: 35.882, address: 'Cairo Street, Abdoun', ...o });

  it('accepts an Arabic-only name and refuses a shop with no name', async () => {
    const tok = await signup('VENDOR');
    expect((await request(app).post('/api/vendor/profile').set(auth(tok)).send(shop({ businessName: '', businessNameAr: '' }))).body.error.code).toBe('NAME_REQUIRED');
    const r = await request(app).post('/api/vendor/profile').set(auth(tok)).send(shop({ businessName: '', businessNameAr: 'مخبز الحارة' }));
    expect(r.status).toBe(201);
    expect(r.body.vendor).toMatchObject({ businessName: 'مخبز الحارة', businessNameAr: 'مخبز الحارة' });
    const en = await request(app).patch('/api/vendor/profile').set(auth(tok)).send({ businessName: 'Hara Bakery' });
    expect(en.body.vendor).toMatchObject({ businessName: 'Hara Bakery', businessNameAr: 'مخبز الحارة' });
  });

  it('admin rejects with a reason; the owner sees it, fixes the details and is back in the queue', async () => {
    const tok = await signup('VENDOR');
    const id = (await request(app).post('/api/vendor/profile').set(auth(tok)).send(shop({ businessName: 'Fix Me' }))).body.vendor.id;
    expect((await request(app).patch(`/api/admin/vendors/${id}/status`).set(auth(adminToken)).send({ status: 'REJECTED' })).body.error.code).toBe('NOTE_REQUIRED');
    expect((await request(app).patch(`/api/admin/vendors/${id}/status`).set(auth(adminToken)).send({ status: 'REJECTED', note: 'Please move the pin to your shop' })).status).toBe(200);
    const me = (await request(app).get('/api/auth/me').set(auth(tok))).body.vendor;
    expect(me).toMatchObject({ status: 'REJECTED', reviewNote: 'Please move the pin to your shop' });
    expect((await request(app).post('/api/vendor/bags').set(auth(tok)).send(bagBody())).status).toBe(403);
    // Customers never see the note
    const resubmitted = await request(app).patch('/api/vendor/profile').set(auth(tok)).send({ lat: 31.95, lng: 35.9 });
    expect(resubmitted.body.vendor.status).toBe('PENDING');
    const pending = (await request(app).get('/api/admin/vendors?status=PENDING').set(auth(adminToken))).body.vendors;
    expect(pending.some((v: any) => v.id === id)).toBe(true);
    const approved = await request(app).patch(`/api/admin/vendors/${id}/status`).set(auth(adminToken)).send({ status: 'APPROVED' });
    expect(approved.body.vendor.reviewNote).toBeNull();
    const pub = await request(app).get(`/api/vendors/${id}`);
    expect(JSON.stringify(pub.body)).not.toContain('reviewNote');
  });

  it('lists sign-ups that never finished the shop form', async () => {
    const ph = phone();
    await request(app).post('/api/auth/signup').send({ name: 'Half Done', phone: ph, password: 'password123', role: 'VENDOR', email: `h${ph.slice(1)}@test.jo` });
    const r = await request(app).get('/api/admin/unfinished').set(auth(adminToken));
    expect(r.body.users.some((u: any) => u.phone === ph && u.name === 'Half Done')).toBe(true);
    expect((await request(app).get('/api/admin/vendors/counts').set(auth(adminToken))).body.counts.UNFINISHED).toBeGreaterThan(0);
    expect((await request(app).get('/api/admin/unfinished').set(auth(vendorToken))).status).toBe(403);
  });

  it('flags an approved shop that changes its name or pin, until the admin marks it checked', async () => {
    const tok = await signup('VENDOR');
    const id = (await request(app).post('/api/vendor/profile').set(auth(tok)).send(shop({ businessName: 'Steady Shop' }))).body.vendor.id;
    await request(app).patch(`/api/admin/vendors/${id}/status`).set(auth(adminToken)).send({ status: 'APPROVED' });
    await request(app).patch('/api/vendor/profile').set(auth(tok)).send({ cashEnabled: false });
    const find = async () => (await request(app).get('/api/admin/vendors?status=APPROVED').set(auth(adminToken))).body.vendors.find((v: any) => v.id === id);
    expect((await find()).changedAfterApprovalAt).toBeNull();
    await request(app).patch('/api/vendor/profile').set(auth(tok)).send({ businessName: 'Totally Different' });
    expect((await find()).changedAfterApprovalAt).not.toBeNull();
    expect((await request(app).get('/api/vendors/' + id)).status).toBe(200); // still live
    await request(app).post(`/api/admin/vendors/${id}/checked`).set(auth(adminToken));
    expect((await find()).changedAfterApprovalAt).toBeNull();
  });
});

describe('registration emails', () => {
  const sent = (to: string) => outbox.filter((m) => m.to === to);

  it('everyone must give an email; customers get a welcome email', async () => {
    for (const role of ['VENDOR', 'CUSTOMER']) {
      const noEmail = await request(app).post('/api/auth/signup').send({ name: 'No Email', phone: phone(), password: 'password123', role });
      expect(noEmail.body.error.code).toBe('EMAIL_REQUIRED');
    }
    await request(app).post('/api/auth/signup').send({ name: 'Lina', phone: phone(), password: 'password123', email: 'lina.welcome@test.jo', language: 'en' });
    expect(sent('lina.welcome@test.jo').map((m) => m.subject)).toEqual(['Welcome to Goodie!']);
  });

  it('emails the owner at each step, in their language, with the admin note', async () => {
    const email = `owner${Date.now()}@test.jo`;
    const tok = (await request(app).post('/api/auth/signup').send({ name: 'سامر', phone: phone(), password: 'password123', role: 'VENDOR', email, language: 'ar' })).body.token;
    const id = (await request(app).post('/api/vendor/profile').set(auth(tok)).send({
      businessName: 'Samer Sweets', businessNameAr: 'حلويات سامر', category: 'SWEETS', neighbourhood: 'ABDOUN', lat: 31.946, lng: 35.882, address: 'Cairo Street, Abdoun',
    })).body.vendor.id;
    await request(app).patch(`/api/admin/vendors/${id}/status`).set(auth(adminToken)).send({ status: 'REJECTED', note: 'Please move the <pin>' });
    await request(app).patch('/api/vendor/profile').set(auth(tok)).send({ lat: 31.95 });
    await request(app).patch(`/api/admin/vendors/${id}/status`).set(auth(adminToken)).send({ status: 'APPROVED' });
    await request(app).patch(`/api/admin/vendors/${id}/status`).set(auth(adminToken)).send({ status: 'SUSPENDED' });
    await request(app).patch(`/api/admin/vendors/${id}/status`).set(auth(adminToken)).send({ status: 'APPROVED' });
    const mails = sent(email);
    expect(mails.map((m) => m.kind)).toEqual(['welcomeBusiness', 'applicationReceived', 'rejected', 'applicationReceived', 'approved', 'suspended', 'reactivated']);
    const rejected = mails.find((m) => m.kind === 'rejected')!;
    expect(rejected.html).toContain('dir="rtl"');
    expect(rejected.html).toContain('Please move the &lt;pin&gt;'); // escaped
    expect(mails.find((m) => m.kind === 'approved')!.subject).toContain('حلويات سامر');
  });

  it('owners without an email can add one from their account', async () => {
    const tok = (await request(app).post('/api/auth/signup').send({ name: 'Old Owner', phone: phone(), password: 'password123', email: `x${Date.now()}${n++}@test.jo` })).body.token;
    const r = await request(app).patch('/api/auth/me').set(auth(tok)).send({ email: 'added@test.jo' });
    expect(r.body.user.email).toBe('added@test.jo');
  });
});

describe('daily cron', () => {
  it('rejects calls without the secret and refreshes demo bags with it', async () => {
    process.env.CRON_SECRET = 'cron-test';
    expect((await request(app).get('/api/cron/daily')).status).toBe(401);
    const v = await prisma.vendor.findUniqueOrThrow({ where: { id: vendorId } });
    // Make the test vendor look like a demo shop from the templates
    await prisma.vendor.update({ where: { id: v.id }, data: { isDemo: true, businessName: 'Abu Salem Bakery' } });
    const first = await request(app).get('/api/cron/daily').set('Authorization', 'Bearer cron-test');
    expect(first.status).toBe(200);
    expect(first.body.demo.created).toBe(4); // 2 templates × next 2 windows
    const again = await request(app).get('/api/cron/daily').set('Authorization', 'Bearer cron-test');
    expect(again.body.demo.created).toBe(0); // idempotent
    await prisma.vendor.update({ where: { id: v.id }, data: { isDemo: false, businessName: 'Test Bakery' } });
  });
});

describe('ratings', () => {
  it('only a collected order can be rated, once; averages appear on bags and the shop page', async () => {
    const bag = (await request(app).post('/api/vendor/bags').set(auth(vendorToken))
      .send(bagBody({ pickupStart: new Date(Date.now() - H).toISOString(), pickupEnd: new Date(Date.now() + 2 * H).toISOString() }))).body.bag;
    const c = await signup('CUSTOMER', { name: 'Rania Saleh' });
    const o = (await request(app).post('/api/orders').set(auth(c)).send({ bagId: bag.id })).body.order;
    const early = await request(app).post(`/api/orders/${o.id}/review`).set(auth(c)).send({ rating: 5 });
    expect(early.body.error.code).toBe('REVIEW_NOT_ALLOWED');
    await request(app).post(`/api/vendor/orders/${o.id}/collect`).set(auth(vendorToken));
    const bad = await request(app).post(`/api/orders/${o.id}/review`).set(auth(c)).send({ rating: 6 });
    expect(bad.status).toBe(400);
    const ok = await request(app).post(`/api/orders/${o.id}/review`).set(auth(c)).send({ rating: 4, comment: 'Fresh bread, great value' });
    expect(ok.status).toBe(201);
    const twice = await request(app).post(`/api/orders/${o.id}/review`).set(auth(c)).send({ rating: 5 });
    expect(twice.body.error.code).toBe('ALREADY_REVIEWED');

    const detail = await request(app).get(`/api/bags/${bag.id}`);
    expect(detail.body.bag.vendor.ratingCount).toBe(1);
    expect(detail.body.bag.vendor.ratingAvg).toBe(4);
    const shop = await request(app).get(`/api/vendors/${vendorId}`);
    expect(shop.body.reviews[0]).toMatchObject({ rating: 4, comment: 'Fresh bread, great value', by: 'Rania' });
    const mine = await request(app).get(`/api/orders/${o.id}`).set(auth(c));
    expect(mine.body.order.review.rating).toBe(4);
  });
});

describe('uploads', () => {
  it('stores a small image for vendors and rejects non-images', async () => {
    const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP4+OPLfwAJXAPXd2CkYwAAAABJRU5ErkJggg==';
    const res = await request(app).post('/api/uploads').set(auth(vendorToken)).send({ dataUrl: png, kind: 'bag' });
    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/^\/api\/uploads\/files\/bag-/);
    expect((await request(app).get(res.body.url)).status).toBe(200);
    const bad = await request(app).post('/api/uploads').set(auth(vendorToken)).send({ dataUrl: 'data:text/plain;base64,aGVsbG8gd29ybGQgaGVsbG8gd29ybGQ=', kind: 'bag' });
    expect(bad.body.error.code).toBe('INVALID_IMAGE');
    const customer = await signup('CUSTOMER');
    expect((await request(app).post('/api/uploads').set(auth(customer)).send({ dataUrl: png, kind: 'bag' })).status).toBe(403);
    const withPhoto = await request(app).post('/api/vendor/bags').set(auth(vendorToken)).send(bagBody({ photoUrl: res.body.url }));
    expect(withPhoto.body.bag.photoUrl).toBe(res.body.url);
  });
});

describe('impact stats', () => {
  it('counts only collected orders', async () => {
    const r = await request(app).get('/api/stats/impact');
    expect(r.status).toBe(200);
    expect(r.body.bagsRescued).toBeGreaterThanOrEqual(2);
    expect(r.body.moneySaved).toBeGreaterThan(0);
    expect(r.body.partnerShops).toBeGreaterThanOrEqual(1);
  });
});

describe('email code verification', () => {
  const codeFor = (to: string) => outbox.filter((m) => m.to === to && m.kind === 'verifyCode').at(-1)!.subject.match(/\d{6}/)![0];
  const on = () => { process.env.EMAIL_VERIFICATION = 'on'; };
  const off = () => { delete process.env.EMAIL_VERIFICATION; };

  it('is off without real email settings, so sign-ups are not blocked', async () => {
    off();
    const tok = await signup('CUSTOMER');
    const me = (await request(app).get('/api/auth/me').set(auth(tok))).body.user;
    expect(me.mustVerifyEmail).toBe(false);
    expect((await request(app).get('/api/orders/mine').set(auth(tok))).status).toBe(200);
  });

  it('emails a code at sign-up, blocks orders and shop setup until it is typed, then welcomes', async () => {
    on();
    try {
      const ph = phone(); const email = `v${ph.slice(1)}@test.jo`;
      const res = await request(app).post('/api/auth/signup').send({ name: 'Code User', phone: ph, password: 'password123', role: 'VENDOR', email });
      expect(res.body.user.mustVerifyEmail).toBe(true);
      const tok = res.body.token as string;
      expect(outbox.filter((m) => m.to === email).map((m) => m.kind)).toEqual(['verifyCode']);
      expect((await request(app).get('/api/vendor/profile').set(auth(tok))).body.error.code).toBe('EMAIL_NOT_VERIFIED');

      const wrong = await request(app).post('/api/auth/email/verify').set(auth(tok)).send({ code: '000000' === codeFor(email) ? '111111' : '000000' });
      expect(wrong.body.error.code).toBe('CODE_WRONG');
      expect((await request(app).post('/api/auth/email/send-code').set(auth(tok))).body.error.code).toBe('CODE_TOO_SOON');

      const ok = await request(app).post('/api/auth/email/verify').set(auth(tok)).send({ code: codeFor(email).split('').join(' ') });
      expect(ok.status).toBe(200);
      expect(ok.body.user.mustVerifyEmail).toBe(false);
      expect(ok.body.user.emailVerified).toBe(true);
      expect(outbox.filter((m) => m.to === email).at(-1)!.kind).toBe('welcomeBusiness');
      expect((await request(app).get('/api/vendor/profile').set(auth(tok))).status).not.toBe(403);
    } finally { off(); }
  });

  it('locks a code after 5 wrong tries and expires old codes', async () => {
    on();
    try {
      const tok = await signup('CUSTOMER');
      const me = await prisma.user.findFirstOrThrow({ where: { id: (await request(app).get('/api/auth/me').set(auth(tok))).body.user.id } });
      for (let i = 0; i < 5; i++) await request(app).post('/api/auth/email/verify').set(auth(tok)).send({ code: 'abc' });
      expect((await request(app).post('/api/auth/email/verify').set(auth(tok)).send({ code: codeFor(me.email!) })).body.error.code).toBe('TOO_MANY_ATTEMPTS');
      // A new code (after the 1-minute wait) works again, but not once it is 15 minutes old.
      await prisma.user.update({ where: { id: me.id }, data: { emailCodeSentAt: new Date(Date.now() - 61_000) } });
      expect((await request(app).post('/api/auth/email/send-code').set(auth(tok))).status).toBe(200);
      await prisma.user.update({ where: { id: me.id }, data: { emailCodeExpiresAt: new Date(Date.now() - 1000) } });
      expect((await request(app).post('/api/auth/email/verify').set(auth(tok)).send({ code: codeFor(me.email!) })).body.error.code).toBe('CODE_EXPIRED');
    } finally { off(); }
  });

  it('asks again when the email is changed, and caps codes at 5 a day', async () => {
    on();
    try {
      const tok = await signup('CUSTOMER');
      const id = (await request(app).get('/api/auth/me').set(auth(tok))).body.user.id;
      await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date() } });
      const email = `new${Date.now()}${n++}@test.jo`;
      const res = await request(app).patch('/api/auth/me').set(auth(tok)).send({ email });
      expect(res.body.user.mustVerifyEmail).toBe(true);
      expect(outbox.some((m) => m.to === email && m.kind === 'verifyCode')).toBe(true);
      await prisma.user.update({ where: { id }, data: { emailCodeSendCount: 5, emailCodeSentAt: new Date(Date.now() - 61_000) } });
      expect((await request(app).post('/api/auth/email/send-code').set(auth(tok))).body.error.code).toBe('TOO_MANY_CODES');
    } finally { off(); }
  });

  it('never blocks admins', async () => {
    on();
    try { expect((await request(app).get('/api/auth/me').set(auth(adminToken))).body.user.mustVerifyEmail).toBe(false); } finally { off(); }
  });
});
