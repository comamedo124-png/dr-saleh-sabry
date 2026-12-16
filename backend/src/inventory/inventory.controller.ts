import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InventoryService } from './inventory.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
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
  create(@Body() dto: CreateBatchDto) {
    return this.inventory.createBatch(dto);
  }

  @Post('adjust')
  adjust(@Body() dto: AdjustStockDto) {
    return this.inventory.adjust(dto);
  }

  @Get('expiry-alerts')
  expiry(@Query('days') days = '90') {
    return this.inventory.expiryAlerts(Number(days));
  }
}
