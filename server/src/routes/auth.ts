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
    // Businesses need an email: that's how we tell them their shop is approved.
    if (role === 'VENDOR' && !email)
      throw new ApiError(400, 'EMAIL_REQUIRED', 'Add your email so we can tell you when your shop is approved', [{ field: 'email', message: 'required' }]);
    if (await prisma.user.findUnique({ where: { phone } }))
      throw conflict('PHONE_TAKEN', 'An account with this phone number already exists');
    if (email && (await prisma.user.findUnique({ where: { email } })))
      throw conflict('EMAIL_TAKEN', 'An account with this email already exists');
    const user = await prisma.user.create({
      data: { name, phone, email, role, language, passwordHash: await bcrypt.hash(password, 10) },
    });
    await sendEmail(role === 'VENDOR' ? 'welcomeBusiness' : 'welcomeCustomer', user);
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
    await prisma.user.update({ where: { id: req.user!.id }, data: req.body });
    res.json(await withVendor(req.user!.id));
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

// ─────────────────────────────────────────────────────────────────────────────
// TODO(OTP): Phone verification by SMS is NOT implemented in Stage 1.
// Plan: send a 6-digit code via an SMS provider (e.g. Twilio / Unifonic),
// store a hashed code with a 5-minute expiry, rate-limit per phone,
// and require verification at signup before the account becomes active.
// ─────────────────────────────────────────────────────────────────────────────
authRouter.post('/otp/send', (_req, _res, next) =>
  next(new ApiError(501, 'OTP_NOT_IMPLEMENTED', 'SMS verification is coming soon')));
authRouter.post('/otp/verify', (_req, _res, next) =>
  next(new ApiError(501, 'OTP_NOT_IMPLEMENTED', 'SMS verification is coming soon')));

