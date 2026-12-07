import { Injectable } from '@nestjs/common';
import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';

export const SESSION_COOKIE = 'mz_session';
export const CART_COOKIE = 'mz_cart';
const DAYS = 30;
const sha256 = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

export type SessionUser = { id: string; name: string; phone: string; email: string | null; role: 'CUSTOMER' | 'ADMIN' };

export const cookieOpts = (maxAgeMs: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: maxAgeMs,
});

/** Session token from the httpOnly cookie (browsers) or `Authorization: Bearer` (mobile apps / API clients). */
export function tokenFrom(req: Request): { token: string | null; viaCookie: boolean } {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return { token: auth.slice(7).trim() || null, viaCookie: false };
  const c = (req as Request & { cookies?: Record<string, string> }).cookies?.[SESSION_COOKIE];
  return { token: c ?? null, viaCookie: !!c };
}

/**
 * Opaque random session tokens. Only the SHA-256 hash is stored, so a leaked database can't be used to sign in,
 * and sessions can be revoked instantly (unlike stateless JWTs).
 */
@Injectable()
export class SessionService {
  constructor(private db: PrismaService) {}

  async create(userId: string, req: Request, res: Response) {
    const token = crypto.randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + DAYS * 864e5);
    await this.db.session.create({
      data: { tokenHash: sha256(token), userId, expiresAt, userAgent: req.headers['user-agent']?.slice(0, 250) ?? null },
    });
    res.cookie(SESSION_COOKIE, token, cookieOpts(DAYS * 864e5));
    return { token, expiresAt };
  }

  async resolve(token: string | null): Promise<SessionUser | null> {
    if (!token) return null;
    const s = await this.db.session.findUnique({
      where: { tokenHash: sha256(token) },
      select: { id: true, expiresAt: true, user: { select: { id: true, name: true, phone: true, email: true, role: true } } },
    });
    if (!s || s.expiresAt < new Date()) return null;
    // Sliding expiry once past half the session's life
    if (s.expiresAt.getTime() - Date.now() < (DAYS / 2) * 864e5) {
      await this.db.session.update({ where: { id: s.id }, data: { expiresAt: new Date(Date.now() + DAYS * 864e5) } }).catch(() => {});
    }
    return s.user;
  }

  async destroy(token: string | null, res: Response) {
    if (token) await this.db.session.deleteMany({ where: { tokenHash: sha256(token) } });
    res.clearCookie(SESSION_COOKIE, { path: '/' });
  }

  async destroyOthers(userId: string, keepToken: string | null) {
    await this.db.session.deleteMany({ where: { userId, NOT: keepToken ? { tokenHash: sha256(keepToken) } : undefined } });
  }
}
