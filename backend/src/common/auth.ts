import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException, applyDecorators, createParamDecorator,
} from '@nestjs/common';
import { ApiBearerAuth, ApiCookieAuth, ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { SessionService, tokenFrom, type SessionUser } from './session.service.js';

export type AuthedRequest = Request & { user?: SessionUser | null; sessionToken?: string | null; cookies: Record<string, string> };

const AUTH = 'mz:auth';
/** Route needs a signed-in customer. */
export const Authed = () =>
  applyDecorators(SetMetadata(AUTH, 'user'), ApiBearerAuth(), ApiCookieAuth(), ApiUnauthorizedResponse({ description: 'Not signed in' }));
/** Route needs an admin. */
export const AdminOnly = () =>
  applyDecorators(SetMetadata(AUTH, 'admin'), ApiBearerAuth(), ApiCookieAuth(), ApiUnauthorizedResponse({ description: 'Not signed in' }), ApiForbiddenResponse({ description: 'Not an admin' }));
const NO_CSRF = 'mz:no-csrf';
/** Route called by an outside system (payment gateway), authenticated another way. */
export const SkipCsrf = () => SetMetadata(NO_CSRF, true);

/** The signed-in user (or null on public routes). */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthedRequest>().user ?? null);

/** Resolves the session on every request; enforces @Authed / @AdminOnly. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private sessions: SessionService, private reflector: Reflector) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const { token } = tokenFrom(req);
    req.sessionToken = token;
    req.user = await this.sessions.resolve(token);
    const need = this.reflector.getAllAndOverride<string>(AUTH, [ctx.getHandler(), ctx.getClass()]);
    if (need && !req.user) throw new UnauthorizedException({ message: 'Please sign in.' });
    if (need === 'admin' && req.user?.role !== 'ADMIN') throw new ForbiddenException({ message: 'Admins only.' });
    return true;
  }
}

/**
 * CSRF protection for cookie-based sessions: state-changing requests must carry the `X-MZ: 1` header.
 * Browsers only let pages on our own origin (or CORS-allowed origins) add custom headers, so a form or
 * script on another site can't trigger actions with the customer's cookie. Bearer-token clients are exempt.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request>();
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
    if (this.reflector.getAllAndOverride<boolean>(NO_CSRF, [ctx.getHandler(), ctx.getClass()])) return true;
    if (req.headers.authorization?.startsWith('Bearer ')) return true;
    if (req.headers['x-mz'] === '1') return true;
    throw new ForbiddenException({ message: 'Missing X-MZ header.' });
  }
}

export const clientIp = (req: Request) => req.ip ?? 'unknown';
