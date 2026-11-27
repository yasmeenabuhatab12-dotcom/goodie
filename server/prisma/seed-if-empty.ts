/** Runs the demo seed only when the database has no users — safe to call on every deploy. */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'node:child_process';

const prisma = new PrismaClient();
const users = await prisma.user.count();
await prisma.$disconnect();
if (users === 0) {
  console.log('Empty database – seeding demo data');
  execSync('npx tsx prisma/seed.ts', { stdio: 'inherit' });
} else {
  console.log(`Database already has ${users} users – skipping seed`);
}
