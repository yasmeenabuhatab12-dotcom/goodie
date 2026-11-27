import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';

export interface TokenPayload { sub: string; role: Role }
const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET is not set');
  return s;
};
export const signToken = (p: TokenPayload) => jwt.sign(p, secret(), { expiresIn: '30d' });
export const verifyToken = (t: string) => jwt.verify(t, secret()) as TokenPayload;
