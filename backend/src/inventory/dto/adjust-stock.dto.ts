import { IsInt, IsOptional, IsString, IsUUID } from 'class-validator';
export class AdjustStockDto {
  @IsUUID() batchId: string;
  @IsInt() quantityChange: number;
  @IsOptional() @IsString() note?: string;
}
