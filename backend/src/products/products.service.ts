import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private publicProductSelect(): Prisma.ProductSelect {
    return {
      id: true,
      nameAr: true,
      nameEn: true,
      description: true,
      imageUrl: true,
      requiresPrescription: true,
      category: { select: { id: true, nameAr: true } },
      batches: {
        where: { quantityAvailable: { gt: 0 }, expiryDate: { gt: new Date() } },
        orderBy: { expiryDate: 'asc' },
        select: { quantityAvailable: true, sellingPrice: true },
      },
    };
  }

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
      this.prisma.product.findMany({
        where,
        select: this.publicProductSelect(),
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
  }

  findAllForAdmin() {
    return this.prisma.product.findMany({
      include: {
        category: { select: { id: true, nameAr: true } },
        batches: {
          orderBy: { expiryDate: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, isActive: true },
      select: this.publicProductSelect(),
    });
    if (!product) throw new NotFoundException('الدواء غير موجود');
    return product;
  }
  create(dto: CreateProductDto) {
    const barcode = dto.barcode ?? dto.sku;
    return this.prisma.$transaction(async (tx) => {
      if (barcode) {
        const existingBarcode = await tx.productBarcode.findUnique({ where: { barcode } });
        if (existingBarcode) throw new ConflictException('الباركود مسجل بالفعل في الكتالوج الرئيسي');
      }
      const catalogProduct = await tx.catalogProduct.create({
        data: {
          nameAr: dto.nameAr,
          genericName: dto.nameEn,
          brandName: dto.brand,
          strength: dto.strength,
          dosageForm: dto.dosageForm,
          productType: 'MEDICINE',
          source: 'MANUAL',
          requiresPrescription: dto.requiresPrescription ?? false,
        },
      });
      if (barcode) {
        await tx.productBarcode.create({
          data: { barcode, catalogProductId: catalogProduct.id },
        });
      }
      return tx.product.create({
        data: {
          catalogProductId: catalogProduct.id,
          nameAr: dto.nameAr,
          nameEn: dto.nameEn,
          categoryId: dto.categoryId,
          barcode,
          description: dto.description,
          requiresPrescription: dto.requiresPrescription ?? false,
        },
      });
    });
  }
}
