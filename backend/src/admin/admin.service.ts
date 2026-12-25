import { Injectable } from '@nestjs/common';
import { OrderStatus, PrescriptionStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}
  async dashboard() {
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const in30Days = new Date(now); in30Days.setDate(in30Days.getDate() + 30);
    const [ordersToday, pendingOrders, awaitingPrescriptions, productsCount, lowStockBatches, expiringBatches, sales, recentOrders] = await Promise.all([
      this.prisma.order.count({ where: { createdAt: { gte: startToday } } }),
      this.prisma.order.count({ where: { status: { in: [OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PROCESSING] } } }),
      this.prisma.prescription.count({ where: { status: { in: [PrescriptionStatus.PENDING, PrescriptionStatus.UNDER_REVIEW] } } }),
      this.prisma.product.count({ where: { isActive: true } }),
      this.prisma.productBatch.count({ where: { quantityAvailable: { lte: 5, gt: 0 } } }),
      this.prisma.productBatch.count({ where: { quantityAvailable: { gt: 0 }, expiryDate: { lte: in30Days } } }),
      this.prisma.order.aggregate({ where: { createdAt: { gte: startToday }, status: { not: OrderStatus.CANCELLED } }, _sum: { total: true } }),
      this.prisma.order.findMany({ take: 8, orderBy: { createdAt: 'desc' }, include: { customer: { select: { fullName: true, phone: true } }, items: true } }),
    ]);
    return { currency: 'EGP', metrics: {
      ordersToday, pendingOrders, awaitingPrescriptions, productsCount, lowStockBatches, expiringBatches,
      salesToday: sales._sum.total ?? new Prisma.Decimal(0),
    }, recentOrders };
  }

  customers() {
    return this.prisma.user.findMany({
      where: { role: UserRole.CUSTOMER },
      select: {
        id: true,
        fullName: true,
        phone: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
}
