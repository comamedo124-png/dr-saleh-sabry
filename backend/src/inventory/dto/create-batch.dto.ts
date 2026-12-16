import { IsDateString, IsInt, IsNumber, IsString, IsUUID, Min } from 'class-validator';
export class CreateBatchDto {
  @IsUUID() productId: string;
  @IsString() batchNumber: string;
  @IsDateString() expiryDate: string;
  @IsNumber() @Min(0) purchasePrice: number;
  @IsNumber() @Min(0) sellingPrice: number;
  @IsInt() @Min(1) quantity: number;
}
