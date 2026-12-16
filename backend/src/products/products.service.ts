import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}
  async findAll(params: { q?: string; categoryId?: string; page: number; limit: number }) {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(Math.max(params.limit || 20, 1), 100);
    const where = {
      isActive: true,
      ...(params.categoryId ? { categoryId: params.categoryId } : {}),
      ...(params.q ? { OR: [
        { nameAr: { contains: params.q, mode: 'insensitive' as const } },
        { nameEn: { contains: params.q, mode: 'insensitive' as const } },
        { barcode: { contains: params.q, mode: 'insensitive' as const } },
      ] } : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({ where, include: { category: true, batches: { where: { quantityAvailable: { gt: 0 } }, orderBy: { expiryDate: 'asc' } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.product.count({ where }),
    ]);
    return { data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
  }
  async findOne(id: string) {
    const product = await this.prisma.product.findFirst({ where: { id, isActive: true }, include: { category: true, batches: { where: { quantityAvailable: { gt: 0 } }, orderBy: { expiryDate: 'asc' } } } });
    if (!product) throw new NotFoundException('الدواء غير موجود');
    return product;
  }
  create(dto: CreateProductDto) {
    return this.prisma.product.create({ data: {
      nameAr: dto.nameAr, nameEn: dto.nameEn, categoryId: dto.categoryId,
      barcode: dto.barcode, description: dto.description,
      requiresPrescription: dto.requiresPrescription ?? false,
    } });
  }
}
