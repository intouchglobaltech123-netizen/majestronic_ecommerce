import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { Response } from 'express';
import { CartService } from './cart.service.js';
import type { AuthedRequest } from '../common/auth.js';
import { MAX_QTY } from '../common/shipping.js';

const changeBody = z.union([
  z.object({ productId: z.number().int().min(0), delta: z.number().int().min(-MAX_QTY).max(MAX_QTY) }),
  z.object({ productId: z.number().int().min(0), qty: z.number().int().min(0).max(MAX_QTY) }),
]);

@ApiTags('cart')
@Controller('cart')
export class CartController {
  constructor(private carts: CartService) {}

  @Get()
  async get(@Req() req: AuthedRequest) {
    return this.carts.read(await this.carts.resolve(req, null, false));
  }

  /** { productId, delta } adds/removes; { productId, qty } sets the quantity (0 removes). */
  @Post('items')
  async change(@Body({ schema: changeBody }) b: z.infer<typeof changeBody>, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    return this.carts.change(req, res, b.productId, 'qty' in b ? { qty: b.qty } : { delta: b.delta });
  }
}
