import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { normalisePhone } from '../lib/phone.js';
import { signToken } from '../lib/jwt.js';
import { ApiError, conflict, unauthorized } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { publicUser, ownerVendor } from '../lib/serialize.js';
import { vendorRatings } from '../lib/ratings.js';
import { DEMO_PASSWORD } from '../demo/data.js';
import { sendEmail } from '../lib/email.js';
import { checkCode, mustVerifyEmail, sendCode } from '../lib/emailVerification.js';

export const authRouter = Router();

const phoneField = z.string().transform((v, ctx) => {
  const p = normalisePhone(v);
  if (!p) ctx.addIssue({ code: 'custom', message: 'Enter a Jordanian mobile number, e.g. 079 123 4567' });
  return p ?? '';
});

const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(80),
  phone: phoneField,
  email: z.string().trim().email('Email is not valid').optional().or(z.literal('').transform(() => undefined)),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  role: z.enum(['CUSTOMER', 'VENDOR']).default('CUSTOMER'), // ADMIN cannot self-register
  language: z.enum(['ar', 'en']).default('ar'),
});

async function withVendor(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { vendor: true } });
  // Admins still on the public demo password get a "change your password" banner.
  const pub = user.role === 'ADMIN'
    ? { ...publicUser(user), usesDemoPassword: await bcrypt.compare(DEMO_PASSWORD, user.passwordHash) }
    : publicUser(user);
  if (!user.vendor) return { user: pub, vendor: null };
  const rating = (await vendorRatings([user.vendor.id])).get(user.vendor.id) ?? { ratingAvg: null, ratingCount: 0 };
  return { user: pub, vendor: { ...ownerVendor(user.vendor), ...rating } };
}

authRouter.post('/signup', validate(signupSchema), async (req, res, next) => {
  try {
    const { name, phone, email, password, role, language } = req.body as z.infer<typeof signupSchema>;
    // Everyone needs an email: businesses hear about approval there, customers get account news.
    if (!email)
      throw new ApiError(400, 'EMAIL_REQUIRED', 'Add your email address', [{ field: 'email', message: 'required' }]);
    if (await prisma.user.findUnique({ where: { phone } }))
      throw conflict('PHONE_TAKEN', 'An account with this phone number already exists');
    if (email && (await prisma.user.findUnique({ where: { email } })))
      throw conflict('EMAIL_TAKEN', 'An account with this email already exists');
    const user = await prisma.user.create({
      data: { name, phone, email, role, language, passwordHash: await bcrypt.hash(password, 10) },
    });
    // When codes are on, the welcome email waits until the address is confirmed.
    if (mustVerifyEmail(user)) await sendCode(user);
    else await sendEmail(role === 'VENDOR' ? 'welcomeBusiness' : 'welcomeCustomer', user);
    res.status(201).json({ token: signToken({ sub: user.id, role: user.role }), ...(await withVendor(user.id)) });
  } catch (e) { next(e); }
});

const loginSchema = z.object({ phone: phoneField, password: z.string().min(1, 'Enter your password') });

authRouter.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { phone, password } = req.body as z.infer<typeof loginSchema>;
    const user = await prisma.user.findUnique({ where: { phone } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash)))
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Phone number or password is incorrect');
    res.json({ token: signToken({ sub: user.id, role: user.role }), ...(await withVendor(user.id)) });
  } catch (e) { next(e); }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const u = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!u) throw unauthorized('Account no longer exists');
    res.json(await withVendor(u.id));
  } catch (e) { next(e); }
});

authRouter.patch('/me', requireAuth, validate(z.object({
  language: z.enum(['ar', 'en']).optional(),
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email('Email is not valid').optional(),
})), async (req, res, next) => {
  try {
    if (req.body.email) {
      const other = await prisma.user.findUnique({ where: { email: req.body.email } });
      if (other && other.id !== req.user!.id) throw conflict('EMAIL_TAKEN', 'An account with this email already exists');
    }
    const before = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    const emailChanged = req.body.email !== undefined && req.body.email !== before.email;
    const user = await prisma.user.update({
      where: { id: before.id },
      // A new address has to be confirmed again; the cooldown is reset so the code goes out straight away.
      data: { ...req.body, ...(emailChanged && { emailVerifiedAt: null, emailCodeHash: null, emailCodeSentAt: null }) },
    });
    if (emailChanged && mustVerifyEmail(user)) await sendCode(user);
    res.json(await withVendor(user.id));
  } catch (e) { next(e); }
});

authRouter.post('/password', requireAuth, validate(z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(100),
})), async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw unauthorized('Account no longer exists');
    if (!(await bcrypt.compare(currentPassword, user.passwordHash)))
      throw new ApiError(400, 'WRONG_PASSWORD', 'Your current password is incorrect', [{ field: 'currentPassword', message: 'incorrect' }]);
    if (newPassword === DEMO_PASSWORD || newPassword === currentPassword)
      throw new ApiError(400, 'PASSWORD_NOT_ALLOWED', 'Please choose a new password', [{ field: 'newPassword', message: 'choose another' }]);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 10) } });
    res.json(await withVendor(user.id));
  } catch (e) { next(e); }
});

/** Email a new 6-digit code to the signed-in user's address. */
authRouter.post('/email/send-code', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw unauthorized('Account no longer exists');
    if (user.emailVerifiedAt) return res.json({ alreadyVerified: true });
    res.json(await sendCode(user));
  } catch (e) { next(e); }
});

/** Confirm the email with the code; sends the welcome email once confirmed. */
authRouter.post('/email/verify', requireAuth, validate(z.object({ code: z.string().min(1, 'Enter the 6-digit code').max(20) })), async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw unauthorized('Account no longer exists');
    if (!user.emailVerifiedAt) {
      const done = await checkCode(user, req.body.code);
      if (done.role !== 'ADMIN') await sendEmail(done.role === 'VENDOR' ? 'welcomeBusiness' : 'welcomeCustomer', done);
    }
    res.json(await withVendor(user.id));
  } catch (e) { next(e); }
});

// ─────────────────────────────────────────────────────────────────────────────
// TODO(OTP): Phone verification by SMS is NOT implemented. Emails are confirmed with a code instead
// (see lib/emailVerification.ts); a WhatsApp code (~$0.009 each) is the cheapest phone option later.
// Plan: send a 6-digit code via an SMS provider (e.g. Twilio / Unifonic),
// store a hashed code with a 5-minute expiry, rate-limit per phone,
// and require verification at signup before the account becomes active.
// ─────────────────────────────────────────────────────────────────────────────
authRouter.post('/otp/send', (_req, _res, next) =>
  next(new ApiError(501, 'OTP_NOT_IMPLEMENTED', 'SMS verification is coming soon')));
authRouter.post('/otp/verify', (_req, _res, next) =>
  next(new ApiError(501, 'OTP_NOT_IMPLEMENTED', 'SMS verification is coming soon')));

