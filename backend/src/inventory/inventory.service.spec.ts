import { StockMovementType } from '@prisma/client';
import { InventoryService } from './inventory.service';
import { PrismaService } from '../prisma/prisma.service';

describe('InventoryService', () => {
  it('records a stock-count variance together with the new batch quantity', async () => {
    const tx = {
      productBatch: {
        findUnique: jest.fn().mockResolvedValue({ id: 'batch-id', quantityAvailable: 4 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'batch-id', quantityAvailable: 7 }),
      },
      stockMovement: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
    } as unknown as PrismaService;
    const service = new InventoryService(prisma);

    const result = await service.countStock(
      { batchId: 'batch-id', countedQuantity: 7 },
      'staff-id',
    );

    expect(tx.productBatch.updateMany).toHaveBeenCalledWith({
      where: { id: 'batch-id', quantityAvailable: 4 },
      data: { quantityAvailable: 7 },
    });
    expect(tx.stockMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        batchId: 'batch-id',
        movementType: StockMovementType.STOCK_COUNT,
        quantityChange: 3,
        performedById: 'staff-id',
      }),
    });
    expect(result.quantityAvailable).toBe(7);
  });

  it('does not create a movement when the count matches the recorded balance', async () => {
    const tx = {
      productBatch: {
        findUnique: jest.fn().mockResolvedValue({ id: 'batch-id', quantityAvailable: 4 }),
        updateMany: jest.fn(),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'batch-id', quantityAvailable: 4 }),
      },
      stockMovement: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((callback: (client: typeof tx) => Promise<unknown>) => callback(tx)),
    } as unknown as PrismaService;
    const service = new InventoryService(prisma);

    await service.countStock(
      { batchId: 'batch-id', countedQuantity: 4 },
      'staff-id',
    );

    expect(tx.productBatch.updateMany).not.toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });
});
