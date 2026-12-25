import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ImportCatalogDto } from './dto/import-catalog.dto';
import { CatalogService } from './catalog.service';

@ApiTags('Catalog')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'PHARMACIST')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('barcodes/:barcode')
  findByBarcode(@Param('barcode') barcode: string) {
    return this.catalog.findByBarcode(barcode);
  }

  @Post('barcodes/:barcode/link')
  linkLocalProduct(@Param('barcode') barcode: string) {
    return this.catalog.linkLocalProduct(barcode);
  }

  @Post('import')
  @Roles('ADMIN')
  importCsv(@Body() dto: ImportCatalogDto) {
    return this.catalog.importCsv(dto);
  }
}
