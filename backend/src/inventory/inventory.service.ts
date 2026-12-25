import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, StockMovementType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { CountStockDto } from './dto/count-stock.dto';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}
  async createBatch(dto: CreateBatchDto, performedById: string) {
    const expiry = new Date(dto.expiryDate);
    if (expiry <= new Date()) throw new BadRequestException('تاريخ الصلاحية يجب أن يكون في المستقبل');
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException('الدواء غير موجود');
    return this.prisma.$transaction(async (tx) => {
      const batch = await tx.productBatch.create({ data: {
        productId: dto.productId, batchNumber: dto.batchNumber, expiryDate: expiry,
        purchasePrice: new Prisma.Decimal(dto.purchasePrice), sellingPrice: new Prisma.Decimal(dto.sellingPrice),
        quantityAvailable: dto.quantity,
      } });
      await tx.stockMovement.create({ data: {
        batchId: batch.id,
        movementType: StockMovementType.RECEIPT,
        quantityChange: dto.quantity,
        performedById,
        note: 'استلام دفعة مخزون',
      } });
      return batch;
    });
  }
  listBatches() {
    return this.prisma.productBatch.findMany({
      include: { product: { select: { id: true, nameAr: true, barcode: true } } },
      orderBy: [{ expiryDate: 'asc' }, { createdAt: 'asc' }],
    });
  }
  async adjust(dto: AdjustStockDto, performedById: string) {
    if (dto.quantityChange === 0) throw new BadRequestException('كمية التعديل لا يمكن أن تكون صفرًا');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.productBatch.updateMany({
        where: {
          id: dto.batchId,
          ...(dto.quantityChange < 0 ? { quantityAvailable: { gte: -dto.quantityChange } } : {}),
        },
        data: { quantityAvailable: { increment: dto.quantityChange } },
      });
      if (updated.count !== 1) {
        const batch = await tx.productBatch.findUnique({ where: { id: dto.batchId }, select: { id: true } });
        if (!batch) throw new NotFoundException('دفعة المخزون غير موجودة');
        throw new BadRequestException('الكمية المتاحة لا تكفي لهذا التعديل');
      }
      const batch = await tx.productBatch.findUniqueOrThrow({ where: { id: dto.batchId } });
      await tx.stockMovement.create({ data: {
        batchId: batch.id,
        movementType: StockMovementType.ADJUSTMENT,
        quantityChange: dto.quantityChange,
        performedById,
        note: dto.note,
      } });
      return batch;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async countStock(dto: CountStockDto, performedById: string) {
    return this.prisma.$transaction(async (tx) => {
      const batch = await tx.productBatch.findUnique({ where: { id: dto.batchId } });
      if (!batch) throw new NotFoundException('دفعة المخزون غير موجودة');
      const quantityChange = dto.countedQuantity - batch.quantityAvailable;
      if (quantityChange !== 0) {
        const updated = await tx.productBatch.updateMany({
          where: { id: batch.id, quantityAvailable: batch.quantityAvailable },
          data: { quantityAvailable: dto.countedQuantity },
        });
        if (updated.count !== 1) throw new BadRequestException('تغير المخزون أثناء الجرد؛ أعد المحاولة');
        await tx.stockMovement.create({ data: {
          batchId: batch.id,
          movementType: StockMovementType.STOCK_COUNT,
          quantityChange,
          performedById,
          note: dto.note ?? 'تسوية نتيجة الجرد بالباركود',
        } });
      }
      return tx.productBatch.findUniqueOrThrow({ where: { id: batch.id } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  listMovements(batchId?: string) {
    return this.prisma.stockMovement.findMany({
      where: batchId ? { batchId } : {},
      include: {
        batch: { include: { product: { select: { id: true, nameAr: true } } } },
        performedBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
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
