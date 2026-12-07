import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service.js';
import { Authed, CurrentUser } from '../common/auth.js';
import type { SessionUser } from '../common/session.service.js';
import { normPhone } from '../common/phone.js';
import { INDIAN_STATES } from '../common/shipping.js';

const clean = (max: number) => z.string().transform((s) => s.trim().replace(/\s+/g, ' ')).pipe(z.string().max(max));
const addressBody = z.object({
  name: clean(80).pipe(z.string().min(1, 'Fill in your name and full address.')),
  phone: z.string().max(20),
  line1: clean(120).pipe(z.string().min(1, 'Fill in your name and full address.')),
  line2: clean(120).pipe(z.string().min(1, 'Fill in your name and full address.')),
  city: clean(60).pipe(z.string().min(1, 'Fill in your name and full address.')),
  pin: z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit pincode.'),
  state: z.enum(INDIAN_STATES, { message: 'Select your state.' }),
  isDefault: z.boolean().default(false),
});

@ApiTags('addresses')
@Authed()
@Controller('addresses')
export class AddressesController {
  constructor(private db: PrismaService) {}

  @Get()
  list(@CurrentUser() u: SessionUser) {
    return this.db.address.findMany({ where: { userId: u.id }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] });
  }

  @Post()
  async create(@Body({ schema: addressBody }) b: z.infer<typeof addressBody>, @CurrentUser() u: SessionUser) {
    return this.save(u.id, null, b);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body({ schema: addressBody }) b: z.infer<typeof addressBody>, @CurrentUser() u: SessionUser) {
    return this.save(u.id, id, b);
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentUser() u: SessionUser) {
    await this.db.$transaction(async (tx) => {
      const a = await tx.address.findFirst({ where: { id, userId: u.id } });
      if (!a) throw new NotFoundException({ message: 'Address not found.' });
      await tx.address.delete({ where: { id } });
      if (a.isDefault) {
        const next = await tx.address.findFirst({ where: { userId: u.id }, orderBy: { createdAt: 'asc' } });
        if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    });
    return { ok: true };
  }

  @Post(':id/default')
  async makeDefault(@Param('id') id: string, @CurrentUser() u: SessionUser) {
    await this.db.$transaction([
      this.db.address.updateMany({ where: { userId: u.id }, data: { isDefault: false } }),
      this.db.address.updateMany({ where: { id, userId: u.id }, data: { isDefault: true } }),
    ]);
    return { ok: true };
  }

  private async save(userId: string, id: string | null, b: z.infer<typeof addressBody>) {
    const phone = normPhone(b.phone);
    if (!phone) throw new BadRequestException({ message: 'Enter a valid 10-digit mobile number.' });
    const count = await this.db.address.count({ where: { userId } });
    if (!id && count >= 20) throw new BadRequestException({ message: 'You can save up to 20 addresses.' });
    const makeDefault = b.isDefault || count === 0;
    const { isDefault: _ignored, ...data } = b;
    return this.db.$transaction(async (tx) => {
      if (makeDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      if (id) {
        const own = await tx.address.findFirst({ where: { id, userId } });
        if (!own) throw new NotFoundException({ message: 'Address not found.' });
        return tx.address.update({ where: { id }, data: { ...data, phone, ...(makeDefault ? { isDefault: true } : {}) } });
      }
      return tx.address.create({ data: { ...data, phone, userId, isDefault: makeDefault } });
    });
  }
}
