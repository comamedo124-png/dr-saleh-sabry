import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrescriptionsService } from './prescriptions.service';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';
import { ReviewPrescriptionDto } from './dto/review-prescription.dto';

@ApiTags('Prescriptions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('prescriptions')
export class PrescriptionsController {
  constructor(private readonly service: PrescriptionsService) {}

  @Post()
  @Roles('CUSTOMER')
  create(@CurrentUser() user: { id: string }, @Body() dto: CreatePrescriptionDto) {
    return this.service.create(user.id, dto);
  }

  @Get('mine')
  @Roles('CUSTOMER')
  mine(@CurrentUser() user: { id: string }) { return this.service.mine(user.id); }

  @Get('queue')
  @Roles('ADMIN', 'PHARMACIST')
  queue() { return this.service.queue(); }

  @Post(':id/review')
  @Roles('ADMIN', 'PHARMACIST')
  review(
    @Param('id') id: string,
    @CurrentUser() user: { id: string },
    @Body() dto: ReviewPrescriptionDto,
  ) { return this.service.review(id, user.id, dto); }
}
