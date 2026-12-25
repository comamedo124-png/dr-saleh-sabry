import { Body, Controller, Get, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { CountStockDto } from './dto/count-stock.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@ApiTags('Inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'PHARMACIST')
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get('batches') list() { return this.inventory.listBatches(); }

  @Post('batches')
  create(@Body() dto: CreateBatchDto, @CurrentUser() user: { id: string }) {
    return this.inventory.createBatch(dto, user.id);
  }

  @Post('adjust')
  adjust(@Body() dto: AdjustStockDto, @CurrentUser() user: { id: string }) {
    return this.inventory.adjust(dto, user.id);
  }

  @Post('count')
  count(@Body() dto: CountStockDto, @CurrentUser() user: { id: string }) {
    return this.inventory.countStock(dto, user.id);
  }

  @Get('movements')
  movements(@Query('batchId', new ParseUUIDPipe({ optional: true })) batchId?: string) {
    return this.inventory.listMovements(batchId);
  }

  @Get('expiry-alerts')
  expiry(@Query('days') days = '90') {
    return this.inventory.expiryAlerts(Number(days));
  }
}
