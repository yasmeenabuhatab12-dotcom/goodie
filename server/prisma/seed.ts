/**
 * Seed: 1 admin, 2 vendor logins, 2 customers, 15 Amman vendors, 30 bags.
 * Bags come from the demo templates via refreshDemo (today + tomorrow, Amman time).
 * Safe to re-run (wipes data first).
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { DEMO_VENDORS as vendors, DEMO_BAGS as bags, DEMO_PASSWORD } from '../src/demo/data.js';
import { refreshDemo } from '../src/demo/refresh.js';

const prisma = new PrismaClient();
const jod = (n: number) => Math.round(n * 1000);

export const PASSWORD = DEMO_PASSWORD;
/** Set ADMIN_PASSWORD (e.g. in Vercel) so a freshly seeded live site never gets an admin with the public demo password. */
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || PASSWORD;

async function main() {
  if (bags.length !== 30 || vendors.length !== 15) throw new Error('seed counts are off');
  for (const b of bags) if (jod(b.price) * 2 > jod(b.value)) throw new Error(`price > 50% for ${b.titleEn}`);

  await prisma.review.deleteMany();
  await prisma.order.deleteMany();
  await prisma.bag.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const adminHash = ADMIN_PASSWORD === PASSWORD ? passwordHash : await bcrypt.hash(ADMIN_PASSWORD, 10);
  await prisma.user.create({ data: { name: "Goodie Admin", phone: '+962790000000', email: 'admin@goodie.test', role: 'ADMIN', passwordHash: adminHash, emailVerifiedAt: new Date() } });
  await prisma.user.create({ data: { name: 'Lina Mansour', phone: '+962781000001', email: 'lina@goodie.test', role: 'CUSTOMER', language: 'ar', passwordHash, emailVerifiedAt: new Date() } });
  await prisma.user.create({ data: { name: 'Omar Nasser', phone: '+962771000002', email: 'omar@goodie.test', role: 'CUSTOMER', language: 'en', passwordHash, emailVerifiedAt: new Date() } });

  for (const [i, v] of vendors.entries()) {
    const { key, owner, ...data } = v;
    const user = await prisma.user.create({
      data: owner
        ? { ...owner, role: 'VENDOR', passwordHash, emailVerifiedAt: new Date() }
        // Vendors without a test login still need an owner account; random password.
        : { name: `${v.businessName} Owner`, phone: `+96279200${String(i).padStart(4, '0')}`, role: 'VENDOR', passwordHash: await bcrypt.hash(crypto.randomUUID(), 4), emailVerifiedAt: new Date() },
    });
    await prisma.vendor.create({ data: { ...data, userId: user.id, status: 'APPROVED', isDemo: true } });
    void key;
  }

  const { created } = await refreshDemo(prisma);
  console.log(`Seeded ${vendors.length} vendors, ${created} bags from ${bags.length} templates, 5 test logins (password: ${PASSWORD})`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
