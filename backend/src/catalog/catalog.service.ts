import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CatalogProductType, CatalogSource, Prisma } from '@prisma/client';
import { parse } from 'csv-parse/sync';
import { PrismaService } from '../prisma/prisma.service';
import { ImportCatalogDto } from './dto/import-catalog.dto';

type CatalogCsvRecord = Record<string, string>;

interface CatalogImportRow {
  rowNumber: number;
  barcode: string | null;
  nameAr: string;
  genericName: string | null;
  brandName: string | null;
  strength: string | null;
  dosageForm: string | null;
  manufacturer: string | null;
  categoryLabel: string | null;
  productType: CatalogProductType;
  registrationNumber: string | null;
  sourceReference: string | null;
  officialRetailPrice: Prisma.Decimal | null;
  requiresPrescription: boolean | null;
  packagingLabel: string | null;
  unitsPerPack: number;
}

const productTypes = new Set<string>(Object.values(CatalogProductType));

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async findByBarcode(rawBarcode: string) {
    const barcode = rawBarcode.trim();
    if (!barcode || barcode.length > 32) throw new BadRequestException('الباركود غير صالح');
    const record = await this.prisma.productBarcode.findUnique({
      where: { barcode },
      include: {
        catalogProduct: {
          include: {
            medicine: {
              include: {
                batches: {
                  orderBy: { expiryDate: 'asc' },
                },
              },
            },
          },
        },
      },
    });
    if (!record) throw new NotFoundException('الباركود غير موجود في الكتالوج الرئيسي');
    return record;
  }

  async linkLocalProduct(rawBarcode: string) {
    const barcode = rawBarcode.trim();
    const record = await this.prisma.productBarcode.findUnique({
      where: { barcode },
      include: { catalogProduct: true },
    });
    if (!record) throw new NotFoundException('الباركود غير موجود في الكتالوج الرئيسي');

    return this.prisma.product.upsert({
      where: { catalogProductId: record.catalogProductId },
      create: {
        catalogProductId: record.catalogProductId,
        nameAr: record.catalogProduct.nameAr,
        nameEn: record.catalogProduct.brandName,
        barcode,
        requiresPrescription: record.catalogProduct.requiresPrescription,
      },
      update: {},
    });
  }

  async importCsv(dto: ImportCatalogDto) {
    let records: CatalogCsvRecord[];
    try {
      records = parse(dto.csv, {
        bom: true,
        columns: true,
        skip_empty_lines: true,
        trim: true,
        max_record_size: 20000,
      }) as CatalogCsvRecord[];
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تنسيق CSV غير صالح';
      throw new BadRequestException(`تعذر قراءة ملف CSV: ${message}`);
    }

    if (records.length === 0 || records.length > 1000) {
      throw new BadRequestException('يجب أن يحتوي الملف على 1 إلى 1000 منتج في كل عملية استيراد');
    }

    const rows = records.map((record, index) => this.parseRow(record, index + 2, dto.source));
    const seenBarcodes = new Set<string>();
    const seenSourceReferences = new Set<string>();
    for (const row of rows) {
      if (row.barcode) {
        if (seenBarcodes.has(row.barcode)) {
          throw new BadRequestException(`الباركود مكرر داخل الملف في الصف ${row.rowNumber}`);
        }
        seenBarcodes.add(row.barcode);
      }
      if (row.sourceReference) {
        if (seenSourceReferences.has(row.sourceReference)) {
          throw new BadRequestException(`معرّف المصدر مكرر داخل الملف في الصف ${row.rowNumber}`);
        }
        seenSourceReferences.add(row.sourceReference);
      }
    }

    return this.prisma.$transaction(async (tx) => {
      let created = 0;
      let updated = 0;
      let barcodeCount = 0;

      for (const row of rows) {
        const byBarcode = row.barcode
          ? await tx.productBarcode.findUnique({ where: { barcode: row.barcode } })
          : null;
        const bySource = row.sourceReference
          ? await tx.catalogProduct.findUnique({
              where: {
                source_sourceReference: {
                  source: dto.source as CatalogSource,
                  sourceReference: row.sourceReference,
                },
              },
            })
          : null;

        if (byBarcode && bySource && byBarcode.catalogProductId !== bySource.id) {
          throw new BadRequestException(`تعارض هوية المنتج في الصف ${row.rowNumber}`);
        }

        const existing = byBarcode
          ? await tx.catalogProduct.findUniqueOrThrow({ where: { id: byBarcode.catalogProductId } })
          : bySource;
        const data = {
          nameAr: row.nameAr,
          ...(row.genericName ? { genericName: row.genericName } : {}),
          ...(row.brandName ? { brandName: row.brandName } : {}),
          ...(row.strength ? { strength: row.strength } : {}),
          ...(row.dosageForm ? { dosageForm: row.dosageForm } : {}),
          ...(row.manufacturer ? { manufacturer: row.manufacturer } : {}),
          ...(row.categoryLabel ? { categoryLabel: row.categoryLabel } : {}),
          productType: row.productType,
          ...(row.registrationNumber ? { registrationNumber: row.registrationNumber } : {}),
          ...(row.requiresPrescription !== null ? { requiresPrescription: row.requiresPrescription } : {}),
          isActive: true,
          updatedAt: new Date(),
          ...(dto.source === 'EDA' && row.officialRetailPrice
            ? {
                officialRetailPrice: row.officialRetailPrice,
                priceVerifiedAt: new Date(),
              }
            : {}),
        };

        const product = existing
          ? await tx.catalogProduct.update({ where: { id: existing.id }, data })
          : await tx.catalogProduct.create({
              data: {
                ...data,
                source: dto.source as CatalogSource,
                sourceReference: row.sourceReference,
                officialRetailPrice: dto.source === 'EDA' ? row.officialRetailPrice : null,
                priceVerifiedAt: dto.source === 'EDA' && row.officialRetailPrice ? new Date() : null,
                requiresPrescription: row.requiresPrescription
                  ?? (row.productType === CatalogProductType.MEDICINE),
              },
            });
        if (existing) updated += 1;
        else created += 1;

        if (row.barcode) {
          if (byBarcode && byBarcode.catalogProductId !== product.id) {
            throw new BadRequestException(`الباركود مرتبط بمنتج آخر في الصف ${row.rowNumber}`);
          }
          await tx.productBarcode.upsert({
            where: { barcode: row.barcode },
            create: {
              barcode: row.barcode,
              catalogProductId: product.id,
              packagingLabel: row.packagingLabel,
              unitsPerPack: row.unitsPerPack,
            },
            update: {
              packagingLabel: row.packagingLabel,
              unitsPerPack: row.unitsPerPack,
            },
          });
          barcodeCount += 1;
        }
      }

      return { created, updated, barcodes: barcodeCount, rows: rows.length };
    }, { timeout: 30000 });
  }

  private parseRow(record: CatalogCsvRecord, rowNumber: number, source: ImportCatalogDto['source']): CatalogImportRow {
    const value = (key: string) => record[key]?.trim() ?? '';
    const nameAr = value('nameAr');
    const barcode = value('barcode') || null;
    const sourceReference = value('sourceReference') || null;
    if (!nameAr) throw new BadRequestException(`اسم المنتج nameAr مطلوب في الصف ${rowNumber}`);
    if (!barcode && !sourceReference) {
      throw new BadRequestException(`أدخل barcode أو sourceReference في الصف ${rowNumber}`);
    }
    if (barcode && barcode.length > 32) throw new BadRequestException(`الباركود أطول من المسموح في الصف ${rowNumber}`);

    const rawProductType = value('productType').toUpperCase();
    const productType = rawProductType || (source === 'EDA' ? 'MEDICINE' : 'OTHER');
    if (!productTypes.has(productType)) {
      throw new BadRequestException(`نوع المنتج غير صالح في الصف ${rowNumber}`);
    }

    const rawPrescription = value('requiresPrescription').toLowerCase();
    let requiresPrescription: boolean | null;
    if (!rawPrescription) {
      requiresPrescription = productType === CatalogProductType.MEDICINE
        ? true
        : null;
    } else if (['true', '1', 'yes', 'نعم'].includes(rawPrescription)) {
      requiresPrescription = true;
    } else if (['false', '0', 'no', 'لا'].includes(rawPrescription)) {
      requiresPrescription = false;
    } else {
      throw new BadRequestException(`قيمة requiresPrescription غير صالحة في الصف ${rowNumber}`);
    }

    const rawPrice = value('officialRetailPrice');
    let officialRetailPrice: Prisma.Decimal | null = null;
    if (rawPrice && source === 'EDA') {
      const parsed = Number(rawPrice);
      if (!Number.isFinite(parsed) || parsed < 0) {
        throw new BadRequestException(`السعر الرسمي غير صالح في الصف ${rowNumber}`);
      }
      officialRetailPrice = new Prisma.Decimal(parsed);
    }

    const rawUnitsPerPack = value('unitsPerPack');
    const unitsPerPack = rawUnitsPerPack ? Number(rawUnitsPerPack) : 1;
    if (!Number.isInteger(unitsPerPack) || unitsPerPack < 1) {
      throw new BadRequestException(`unitsPerPack يجب أن يكون عددًا صحيحًا موجبًا في الصف ${rowNumber}`);
    }

    return {
      rowNumber,
      barcode,
      nameAr,
      genericName: value('genericName') || null,
      brandName: value('brandName') || null,
      strength: value('strength') || null,
      dosageForm: value('dosageForm') || null,
      manufacturer: value('manufacturer') || null,
      categoryLabel: value('categoryLabel') || null,
      productType: productType as CatalogProductType,
      registrationNumber: value('registrationNumber') || null,
      sourceReference,
      officialRetailPrice,
      requiresPrescription,
      packagingLabel: value('packagingLabel') || null,
      unitsPerPack,
    };
  }
}
