import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateProductDto {
  @IsString()
  @MaxLength(200)
  nameAr: string;

  @IsOptional() @IsString()
  nameEn?: string;

  @IsOptional() @IsUUID()
  categoryId?: string;

  @IsOptional() @IsString()
  sku?: string;

  @IsOptional() @IsString()
  barcode?: string;

  @IsOptional() @IsString()
  description?: string;

  @IsOptional() @IsString()
  brand?: string;

  @IsOptional() @IsString()
  dosageForm?: string;

  @IsOptional() @IsString()
  strength?: string;

  @IsOptional() @IsBoolean()
  requiresPrescription?: boolean;
}
