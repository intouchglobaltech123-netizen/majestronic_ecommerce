import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Fixed-window rate limit stored in Postgres, so it holds across all backend instances.
 * Used for sign-in, sign-up, orders and UTR submission (the global throttler covers everything else per instance).
 */
@Injectable()
export class RateLimitService {
  constructor(private db: PrismaService) {}

  async hit(key: string, limit: number, windowSeconds: number) {
    const now = new Date();
    const reset = new Date(now.getTime() + windowSeconds * 1000);
    const rows = await this.db.$queryRaw<{ count: number }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${key}, 1, ${reset})
      ON CONFLICT ("key") DO UPDATE SET
        "count"   = CASE WHEN "RateLimit"."resetAt" < ${now} THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" < ${now} THEN ${reset} ELSE "RateLimit"."resetAt" END
      RETURNING "count"`;
    return rows[0].count <= limit;
  }

  /** Throws 429 with a friendly message when over the limit. */
  async enforce(key: string, limit: number, windowSeconds: number, message: string) {
    if (!(await this.hit(key, limit, windowSeconds))) throw new HttpException({ message }, HttpStatus.TOO_MANY_REQUESTS);
  }
}
