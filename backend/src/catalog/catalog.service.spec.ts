import { CatalogService } from './catalog.service';
import { PrismaService } from '../prisma/prisma.service';

describe('CatalogService', () => {
  it('imports EDA barcodes and treats unknown medicine prescription status conservatively', async () => {
    const tx = {
      productBarcode: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
      },
      catalogProduct: {
        create: jest.fn().mockResolvedValue({ id: 'catalog-id' }),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
    } as unknown as PrismaService;
    const service = new CatalogService(prisma);

    const result = await service.importCsv({
      source: 'EDA',
      csv: 'barcode,nameAr,productType,officialRetailPrice,sourceReference\n6221234567890,اسم دواء,MEDICINE,25.50,EDA-123',
    });

    const created = tx.catalogProduct.create.mock.calls[0][0].data;
    expect(created.nameAr).toBe('اسم دواء');
    expect(created.requiresPrescription).toBe(true);
    expect(created.officialRetailPrice.toString()).toBe('25.5');
    expect(result).toEqual({ created: 1, updated: 0, barcodes: 1, rows: 1 });
    expect(tx.productBarcode.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { barcode: '6221234567890' },
      create: expect.objectContaining({ catalogProductId: 'catalog-id' }),
    }));
  });

  it('rejects duplicate barcodes before opening a database transaction', async () => {
    const tx = {
      productBarcode: { findUnique: jest.fn(), upsert: jest.fn() },
      catalogProduct: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
    } as unknown as PrismaService;
    const service = new CatalogService(prisma);

    await expect(service.importCsv({
      source: 'SUPPLIER',
      csv: 'barcode,nameAr\n6221234567890,منتج أول\n6221234567890,منتج ثان',
    })).rejects.toThrow('الباركود مكرر');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
