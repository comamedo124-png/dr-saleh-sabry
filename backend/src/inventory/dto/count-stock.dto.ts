import { IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CountStockDto {
  @IsUUID() batchId: string;
  @IsInt() @Min(0) countedQuantity: number;
  @IsOptional() @IsString() note?: string;
}
