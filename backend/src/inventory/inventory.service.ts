import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}
  async createBatch(dto: CreateBatchDto) {
    const expiry = new Date(dto.expiryDate);
    if (expiry <= new Date()) throw new BadRequestException('تاريخ الصلاحية يجب أن يكون في المستقبل');
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException('الدواء غير موجود');
    return this.prisma.productBatch.create({ data: {
      productId: dto.productId, batchNumber: dto.batchNumber, expiryDate: expiry,
      purchasePrice: new Prisma.Decimal(dto.purchasePrice), sellingPrice: new Prisma.Decimal(dto.sellingPrice),
      quantityAvailable: dto.quantity,
    } });
  }
  listBatches() {
    return this.prisma.productBatch.findMany({
      include: { product: { select: { id: true, nameAr: true, barcode: true } } },
      orderBy: [{ expiryDate: 'asc' }, { createdAt: 'asc' }],
    });
  }
  async adjust(dto: AdjustStockDto) {
    if (dto.quantityChange === 0) throw new BadRequestException('كمية التعديل لا يمكن أن تكون صفرًا');
    return this.prisma.$transaction(async (tx) => {
      const batch = await tx.productBatch.findUnique({ where: { id: dto.batchId } });
      if (!batch) throw new NotFoundException('دفعة المخزون غير موجودة');
      const next = batch.quantityAvailable + dto.quantityChange;
      if (next < 0) throw new BadRequestException('الكمية المتاحة لا تكفي لهذا التعديل');
      return tx.productBatch.update({ where: { id: batch.id }, data: { quantityAvailable: next } });
    });
  }
  async expiryAlerts(days = 90) {
    const until = new Date(); until.setDate(until.getDate() + Math.max(1, Math.min(days, 365)));
    return this.prisma.productBatch.findMany({
      where: { quantityAvailable: { gt: 0 }, expiryDate: { lte: until } },
      include: { product: { select: { nameAr: true, barcode: true } } },
      orderBy: { expiryDate: 'asc' },
    });
  }
}
