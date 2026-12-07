import { Global, Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';
import { PaytmService } from './paytm.service.js';
import { UpiService } from './upi.service.js';

@Global()
@Module({ controllers: [PaymentsController], providers: [PaymentsService, PaytmService, UpiService], exports: [PaymentsService, PaytmService, UpiService] })
export class PaymentsModule {}
