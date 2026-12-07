import { Global, Module } from '@nestjs/common';
import { RateLimitService } from './rate-limit.service.js';
import { SessionService } from './session.service.js';

@Global()
@Module({ providers: [RateLimitService, SessionService], exports: [RateLimitService, SessionService] })
export class CommonModule {}
