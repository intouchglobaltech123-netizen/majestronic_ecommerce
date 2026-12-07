import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, Patch, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionService, type SessionUser } from '../common/session.service.js';
import { RateLimitService } from '../common/rate-limit.service.js';
import { Authed, CurrentUser, clientIp, type AuthedRequest } from '../common/auth.js';
import { normPhone } from '../common/phone.js';
import { CartService } from '../cart/cart.service.js';

// bcrypt cost 12 ≈ 0.25 s per hash: slow for attackers, fine for people.
const COST = 12;
// Compared against when an account doesn't exist, so timing doesn't reveal which numbers are registered.
const DUMMY_HASH = '$2b$12$IPwe3BWfmio7IYHFD23NeueU2VACnF2k6ZZMs3OIusSXLhuy3k8wC';

const email = z.union([z.literal(''), z.email('Enter a valid email address.').max(200)]).default('');
const registerBody = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(80),
  phone: z.string().max(20),
  email,
  password: z.string().min(6, 'Password must be at least 6 characters.').max(200),
});
const loginBody = z.object({ id: z.string().trim().min(1).max(200), password: z.string().min(1).max(200) });
const profileBody = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(80),
  phone: z.string().max(20),
  email,
  password: z.string().max(200).default(''),
  currentPassword: z.string().max(200).default(''),
});

const publicUser = (u: SessionUser) => ({ id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role });

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private db: PrismaService, private sessions: SessionService, private limits: RateLimitService, private carts: CartService) {}

  @Post('register')
  async register(@Body({ schema: registerBody }) b: z.infer<typeof registerBody>, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    await this.limits.enforce(`register:${clientIp(req)}`, 10, 3600, 'Too many attempts. Try again in an hour.');
    const phone = normPhone(b.phone);
    if (!phone) throw new BadRequestException({ message: 'Enter a 10-digit mobile number.' });
    const mail = b.email.toLowerCase() || null;
    const exists = await this.db.user.findFirst({ where: { OR: [{ phone }, ...(mail ? [{ email: mail }] : [])] }, select: { id: true } });
    if (exists) throw new ConflictException({ message: 'An account already exists with this mobile or email. Sign in instead.' });
    const user = await this.db.user.create({
      data: { name: b.name.replace(/\s+/g, ' '), phone, email: mail, passwordHash: await bcrypt.hash(b.password, COST) },
      select: { id: true, name: true, phone: true, email: true, role: true },
    });
    const s = await this.sessions.create(user.id, req, res);
    await this.carts.adoptGuestCart(user.id, req, res);
    return { user: publicUser(user), token: s.token };
  }

  @Post('login')
  @HttpCode(200)
  async login(@Body({ schema: loginBody }) b: z.infer<typeof loginBody>, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    const raw = b.id.toLowerCase();
    await this.limits.enforce(`login-ip:${clientIp(req)}`, 30, 900, 'Too many sign-in attempts. Wait 15 minutes and try again.');
    await this.limits.enforce(`login-id:${raw}`, 8, 900, 'Too many sign-in attempts. Wait 15 minutes and try again.');
    const phone = normPhone(raw);
    const user = await this.db.user.findFirst({ where: phone ? { phone } : { email: raw } });
    const ok = await bcrypt.compare(b.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedException({ message: 'Mobile/email or password is incorrect.' });
    const s = await this.sessions.create(user.id, req, res);
    await this.carts.adoptGuestCart(user.id, req, res);
    return { user: publicUser(user), token: s.token };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    await this.sessions.destroy(req.sessionToken ?? null, res);
    return { ok: true };
  }

  /** The signed-in user, or null. */
  @Get('me')
  me(@CurrentUser() u: SessionUser | null) {
    return { user: u ? publicUser(u) : null };
  }

  @Patch('profile')
  @Authed()
  async profile(@Body({ schema: profileBody }) b: z.infer<typeof profileBody>, @CurrentUser() u: SessionUser, @Req() req: AuthedRequest) {
    const phone = normPhone(b.phone);
    if (!phone) throw new BadRequestException({ message: 'Enter a valid 10-digit mobile number.' });
    const mail = b.email.toLowerCase() || null;
    const clash = await this.db.user.findFirst({ where: { id: { not: u.id }, OR: [{ phone }, ...(mail ? [{ email: mail }] : [])] }, select: { id: true } });
    if (clash) throw new ConflictException({ message: 'Another account already uses this mobile number or email.' });
    const me = await this.db.user.findUniqueOrThrow({ where: { id: u.id } });
    const sensitive = phone !== me.phone || mail !== me.email || !!b.password;
    if (sensitive && !(await bcrypt.compare(b.currentPassword, me.passwordHash)))
      throw new BadRequestException({ message: 'Enter your current password to change your mobile, email or password.' });
    if (b.password && b.password.length < 6) throw new BadRequestException({ message: 'Password must be at least 6 characters.' });
    const passwordHash = b.password ? await bcrypt.hash(b.password, COST) : undefined;
    await this.db.user.update({ where: { id: u.id }, data: { name: b.name.replace(/\s+/g, ' '), phone, email: mail, ...(passwordHash ? { passwordHash } : {}) } });
    if (passwordHash) await this.sessions.destroyOthers(u.id, req.sessionToken ?? null);
    return { message: passwordHash ? 'Saved. You have been signed out on other devices.' : 'Saved.' };
  }
}
