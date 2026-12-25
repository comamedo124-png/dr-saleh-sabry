import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, PrescriptionStatus, Prisma, StockMovementType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';
import { ReviewPrescriptionDto } from './dto/review-prescription.dto';

@Injectable()
export class PrescriptionsService {
  constructor(private readonly prisma: PrismaService) {}
  create(customerId: string, dto: CreatePrescriptionDto) {
    return this.prisma.prescription.create({
      data: { customerId, imageUrl: dto.imageUrl, notes: dto.notes },
      select: { id: true, imageUrl: true, status: true, createdAt: true },
    });
  }
  mine(customerId: string) {
    return this.prisma.prescription.findMany({
      where: { customerId },
      select: { id: true, imageUrl: true, status: true, reviewNote: true, notes: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }
  queue() {
    return this.prisma.prescription.findMany({
      where: { status: { in: [PrescriptionStatus.PENDING, PrescriptionStatus.UNDER_REVIEW] } },
      include: { customer: { select: { id: true, fullName: true, phone: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }
  async review(id: string, reviewerId: string, dto: ReviewPrescriptionDto) {
    return this.prisma.$transaction(async (tx) => {
      const rx = await tx.prescription.findUnique({ where: { id } });
      if (!rx) throw new NotFoundException('الروشتة غير موجودة');
      if (rx.status === PrescriptionStatus.APPROVED || rx.status === PrescriptionStatus.REJECTED) throw new BadRequestException('تمت مراجعة هذه الروشتة بالفعل');
      const status = dto.decision === 'APPROVED' ? PrescriptionStatus.APPROVED : PrescriptionStatus.REJECTED;
      const updated = await tx.prescription.update({
        where: { id }, data: { status, reviewNote: dto.reviewNote, reviewedById: reviewerId, reviewedAt: new Date() },
      });
      await tx.prescriptionReview.create({
        data: { prescriptionId: id, reviewerId, decision: status, notes: dto.reviewNote },
      });
      const linkedOrders = await tx.order.findMany({ where: { prescriptionId: id, status: OrderStatus.PENDING }, include: { items: true } });
      for (const order of linkedOrders) {
        if (status === PrescriptionStatus.REJECTED) {
          await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.CANCELLED } });
          continue;
        }
        const requestedByProduct = new Map<string, number>();
        for (const item of order.items) {
          requestedByProduct.set(item.productId, (requestedByProduct.get(item.productId) ?? 0) + item.quantity);
        }
        let enough = true;
        for (const [productId, quantity] of requestedByProduct) {
          const batches = await tx.productBatch.findMany({
            where: { productId, quantityAvailable: { gt: 0 }, expiryDate: { gt: new Date() } },
            orderBy: { expiryDate: 'asc' },
          });
          if (batches.reduce((sum, b) => sum + b.quantityAvailable, 0) < quantity) { enough = false; break; }
        }
        if (!enough) {
          await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.CANCELLED } });
          continue;
        }
        for (const item of order.items) {
          let remaining = item.quantity;
          const batches = await tx.productBatch.findMany({
            where: { productId: item.productId, quantityAvailable: { gt: 0 }, expiryDate: { gt: new Date() } },
            orderBy: { expiryDate: 'asc' },
          });
          for (const batch of batches) {
            if (remaining <= 0) break;
            const take = Math.min(remaining, batch.quantityAvailable);
            const changed = await tx.productBatch.updateMany({
              where: { id: batch.id, quantityAvailable: { gte: take } },
              data: { quantityAvailable: { decrement: take } },
            });
            if (changed.count !== 1) throw new BadRequestException('تغير المخزون أثناء اعتماد الروشتة؛ أعد المحاولة');
            await tx.stockMovement.create({ data: {
              batchId: batch.id,
              movementType: StockMovementType.ORDER_OUT,
              quantityChange: -take,
              referenceType: 'ORDER',
              referenceId: order.id,
              performedById: reviewerId,
              note: 'صرف مخزون بعد اعتماد الروشتة',
            } });
            remaining -= take;
          }
        }
        await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.CONFIRMED } });
      }
      return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
