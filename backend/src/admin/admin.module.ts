import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { OrdersModule } from '../orders/orders.module.js';

@Module({ imports: [OrdersModule], controllers: [AdminController] })
export class AdminModule {}
