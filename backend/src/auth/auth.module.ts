import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { CartModule } from '../cart/cart.module.js';

@Module({ imports: [CartModule], controllers: [AuthController] })
export class AuthModule {}
