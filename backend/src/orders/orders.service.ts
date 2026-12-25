import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, PrescriptionStatus, Prisma, StockMovementType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { CreateGuestOrderDto } from './dto/create-guest-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';

@Injectable()
export class OrdersService {
  private readonly deliveryFee = new Prisma.Decimal(25);
  constructor(private readonly prisma: PrismaService) {}

  async create(customerId: string, dto: CreateOrderDto) {
    return this.createOrder(customerId, dto);
  }

  async createGuest(dto: CreateGuestOrderDto) {
    return this.createOrder(null, dto);
  }

  private async createOrder(customerId: string | null, dto: CreateOrderDto | CreateGuestOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      const ids = [...new Set(dto.items.map((x) => x.productId))];
      const products = await tx.product.findMany({
        where: { id: { in: ids }, isActive: true },
        include: { batches: { where: { quantityAvailable: { gt: 0 }, expiryDate: { gt: new Date() } }, orderBy: { expiryDate: 'asc' } } },
      });
      if (products.length !== ids.length) throw new BadRequestException('يوجد دواء غير متاح أو غير موجود');
      const byId = new Map(products.map((x) => [x.id, x]));
      const requiresRx = dto.items.some((x) => byId.get(x.productId)?.requiresPrescription);
      let rxStatus: PrescriptionStatus | null = null;
      if (requiresRx) {
        if (!customerId) throw new BadRequestException('الأدوية التي تحتاج روشتة تتطلب تسجيل الدخول');
        const prescriptionId = 'prescriptionId' in dto ? dto.prescriptionId : undefined;
        if (!prescriptionId) throw new BadRequestException('هذا الطلب يحتاج إلى إرفاق روشتة طبية');
        const rx = await tx.prescription.findFirst({ where: { id: prescriptionId, customerId } });
        if (!rx) throw new BadRequestException('الروشتة غير موجودة أو لا تخص هذا العميل');
        rxStatus = rx.status;
      }
      let subtotal = new Prisma.Decimal(0);
      const lines: Prisma.OrderItemCreateWithoutOrderInput[] = [];
      for (const line of dto.items) {
        const product = byId.get(line.productId)!;
        let remaining = line.quantity;
        const available = product.batches.reduce((n, b) => n + b.quantityAvailable, 0);
        if (available < remaining) throw new BadRequestException(`الكمية غير متاحة للدواء: ${product.nameAr}`);
        for (const batch of product.batches) {
          if (remaining <= 0) break;
          const take = Math.min(remaining, batch.quantityAvailable);
          const price = new Prisma.Decimal(batch.sellingPrice);
          subtotal = subtotal.add(price.mul(take));
          lines.push({ product: { connect: { id: product.id } }, batch: { connect: { id: batch.id } }, quantity: take, unitPrice: price });
          remaining -= take;
        }
      }
      const awaiting = requiresRx && rxStatus !== PrescriptionStatus.APPROVED;
      const total = subtotal.add(this.deliveryFee);
      const order = await tx.order.create({
        data: {
          ...(customerId ? { customer: { connect: { id: customerId } } } : {}),
          contactName: dto.contactName,
          contactPhone: dto.contactPhone,
          deliveryAddress: dto.deliveryAddress,
          prescription: 'prescriptionId' in dto && dto.prescriptionId
            ? { connect: { id: dto.prescriptionId } }
            : undefined,
          status: OrderStatus.PENDING,
          subtotal, deliveryFee: this.deliveryFee, total, customerNote: dto.customerNote,
          items: { create: lines },
        },
        include: { items: true, prescription: { select: { id: true, status: true } } },
      });
      if (!awaiting) {
        for (const line of dto.items) {
          let remaining = line.quantity;
          const batches = await tx.productBatch.findMany({
            where: { productId: line.productId, quantityAvailable: { gt: 0 }, expiryDate: { gt: new Date() } },
            orderBy: { expiryDate: 'asc' },
          });
          for (const batch of batches) {
            if (remaining <= 0) break;
            const take = Math.min(remaining, batch.quantityAvailable);
            const updated = await tx.productBatch.updateMany({
              where: { id: batch.id, quantityAvailable: { gte: take } },
              data: { quantityAvailable: { decrement: take } },
            });
            if (updated.count !== 1) throw new BadRequestException('تغير المخزون أثناء تنفيذ الطلب؛ أعد المحاولة');
            await tx.stockMovement.create({ data: {
              batchId: batch.id,
              movementType: StockMovementType.ORDER_OUT,
              quantityChange: -take,
              referenceType: 'ORDER',
              referenceId: order.id,
              performedById: customerId,
              note: 'صرف مخزون لطلب',
            } });
            remaining -= take;
          }
          if (remaining > 0) throw new BadRequestException('تغير المخزون أثناء تنفيذ الطلب؛ أعد المحاولة');
        }
      }
      return order;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
  mine(customerId: string) {
    return this.prisma.order.findMany({ where: { customerId }, include: { items: true, prescription: { select: { id: true, status: true } } }, orderBy: { createdAt: 'desc' } });
  }
  all(status?: string) {
    return this.prisma.order.findMany({
      where: status ? { status: status as OrderStatus } : {},
      include: {
        customer: { select: { id: true, fullName: true, phone: true } },
        items: true,
        prescription: { select: { id: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
  async updateStatus(id: string, dto: UpdateOrderStatusDto) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id } });
      if (!order) throw new NotFoundException('الطلب غير موجود');
      const allowed: Record<string, string[]> = {
        PENDING: ['CONFIRMED', 'CANCELLED'],
        CONFIRMED: ['PROCESSING', 'CANCELLED'],
        PROCESSING: ['READY', 'CANCELLED'],
        READY: ['SHIPPED', 'COMPLETED'],
        SHIPPED: ['COMPLETED'],
      };
      if (!(allowed[order.status] ?? []).includes(dto.status)) throw new BadRequestException('انتقال حالة الطلب غير مسموح');

      if (dto.status === OrderStatus.CANCELLED) {
        const outMovements = await tx.stockMovement.findMany({
          where: {
            movementType: StockMovementType.ORDER_OUT,
            referenceType: 'ORDER',
            referenceId: order.id,
          },
        });
        for (const movement of outMovements) {
          const quantity = -movement.quantityChange;
          if (quantity <= 0) continue;
          await tx.productBatch.update({
            where: { id: movement.batchId },
            data: { quantityAvailable: { increment: quantity } },
          });
          await tx.stockMovement.create({ data: {
            batchId: movement.batchId,
            movementType: StockMovementType.ORDER_RETURN,
            quantityChange: quantity,
            referenceType: 'ORDER',
            referenceId: order.id,
            note: 'إرجاع مخزون بعد إلغاء الطلب',
          } });
        }
      }

      return tx.order.update({
        where: { id },
        data: { status: dto.status as OrderStatus },
        include: { items: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
