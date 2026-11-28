/** Top up the sample shops' bags (today + tomorrow). Runs on every deploy; safe to repeat. */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { refreshDemo } from '../src/demo/refresh.js';

const prisma = new PrismaClient();
const r = await refreshDemo(prisma);
console.log(`Demo refresh: ${r.created} bags created, ${r.removed} old bags removed`);
await prisma.$disconnect();
