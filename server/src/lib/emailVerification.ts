import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { User } from '@prisma/client';
import { prisma } from './prisma.js';
import { ApiError } from './errors.js';
import { sendEmail } from './email.js';

/**
 * Email confirmation with a 6-digit code (free, through Resend), instead of an SMS code to the phone.
 *
 * It is switched on when emails can really be delivered: RESEND_API_KEY and EMAIL_FROM are both set
 * (Resend's test sender only reaches the account owner, so codes would never arrive).
 * EMAIL_VERIFICATION=on / off overrides that.
 */
export function verificationRequired() {
  const flag = process.env.EMAIL_VERIFICATION?.toLowerCase();
  if (flag === 'on') return true;
  if (flag === 'off') return false;
  return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/** Does this user still have to type the emailed code before using the app? Admins never do. */
export const mustVerifyEmail = (u: Pick<User, 'role' | 'email' | 'emailVerifiedAt'>) =>
  verificationRequired() && u.role !== 'ADMIN' && !!u.email && !u.emailVerifiedAt;

const CODE_TTL_MS = 15 * 60_000;
const RESEND_AFTER_MS = 60_000;
const MAX_SENDS_PER_DAY = 5;
const MAX_ATTEMPTS = 5;
const DAY_MS = 24 * 3_600_000;

const hash = (userId: string, code: string) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET || 'dev').update(`${userId}:${code}`).digest('hex');

/** Email a fresh code. Throws 429 if asked again within a minute or more than 5 times a day. */
export async function sendCode(user: User, now = new Date()) {
  if (!user.email) throw new ApiError(400, 'EMAIL_REQUIRED', 'Add your email address');
  if (user.emailCodeSentAt && now.getTime() - user.emailCodeSentAt.getTime() < RESEND_AFTER_MS) {
    const wait = Math.ceil((RESEND_AFTER_MS - (now.getTime() - user.emailCodeSentAt.getTime())) / 1000);
    throw new ApiError(429, 'CODE_TOO_SOON', `Please wait ${wait} seconds before asking for a new code`, { retryAfter: wait });
  }
  const windowOpen = user.emailCodeWindowStart && now.getTime() - user.emailCodeWindowStart.getTime() < DAY_MS;
  const count = windowOpen ? user.emailCodeSendCount : 0;
  if (count >= MAX_SENDS_PER_DAY) throw new ApiError(429, 'TOO_MANY_CODES', 'Too many codes today. Please try again tomorrow');

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailCodeHash: hash(user.id, code), emailCodeExpiresAt: new Date(now.getTime() + CODE_TTL_MS), emailCodeAttempts: 0,
      emailCodeSentAt: now, emailCodeSendCount: count + 1, emailCodeWindowStart: windowOpen ? user.emailCodeWindowStart : now,
    },
  });
  await sendEmail('verifyCode', user, { code });
  return { sentTo: user.email, resendInSeconds: RESEND_AFTER_MS / 1000 };
}

/** Check a typed code. On success the email is marked confirmed. */
export async function checkCode(user: User, typed: string, now = new Date()) {
  const code = typed.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/\D/g, '');
  if (!user.emailCodeHash || !user.emailCodeExpiresAt) throw new ApiError(400, 'CODE_EXPIRED', 'This code has expired. Ask for a new one');
  if (user.emailCodeAttempts >= MAX_ATTEMPTS) throw new ApiError(400, 'TOO_MANY_ATTEMPTS', 'Too many wrong tries. Ask for a new code');
  if (now > user.emailCodeExpiresAt) throw new ApiError(400, 'CODE_EXPIRED', 'This code has expired. Ask for a new one');
  const ok = code.length === 6 && crypto.timingSafeEqual(Buffer.from(hash(user.id, code)), Buffer.from(user.emailCodeHash));
  if (!ok) {
    const attempts = user.emailCodeAttempts + 1;
    await prisma.user.update({ where: { id: user.id }, data: { emailCodeAttempts: attempts } });
    throw new ApiError(400, 'CODE_WRONG', 'That code is not right', [{ field: 'code', message: `${MAX_ATTEMPTS - attempts} tries left` }]);
  }
  return prisma.user.update({
    where: { id: user.id },
    data: { emailVerifiedAt: now, emailCodeHash: null, emailCodeExpiresAt: null, emailCodeAttempts: 0 },
  });
}

/** Blocks shop and order actions until the emailed code is typed (after requireAuth). */
export async function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction) {
  try {
    if (!verificationRequired() || !req.user) return next();
    const u = await prisma.user.findUnique({ where: { id: req.user.id }, select: { role: true, email: true, emailVerifiedAt: true } });
    if (u && mustVerifyEmail(u)) return next(new ApiError(403, 'EMAIL_NOT_VERIFIED', 'Please confirm your email first'));
    next();
  } catch (e) { next(e); }
}
