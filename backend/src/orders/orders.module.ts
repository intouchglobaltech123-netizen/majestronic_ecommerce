import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { OrdersScheduler } from './orders.scheduler.js';

@Module({ controllers: [OrdersController], providers: [OrdersService, OrdersScheduler], exports: [OrdersService] })
export class OrdersModule {}
