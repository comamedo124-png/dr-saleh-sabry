import { Body, Controller, Get, Param, Post, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { OrdersService } from './orders.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';

@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  @Post()
  @Roles('CUSTOMER')
  create(@CurrentUser() user: { id: string }, @Body() dto: CreateOrderDto) {
    return this.service.create(user.id, dto);
  }

  @Get('mine')
  @Roles('CUSTOMER')
  mine(@CurrentUser() user: { id: string }) { return this.service.mine(user.id); }

  @Get()
  @Roles('ADMIN', 'PHARMACIST')
  all(@Query('status') status?: string) { return this.service.all(status); }

  @Patch(':id/status')
  @Roles('ADMIN', 'PHARMACIST')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto) {
    return this.service.updateStatus(id, dto);
  }
}
