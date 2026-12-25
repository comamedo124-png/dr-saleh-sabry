import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class OrderLineDto {
  @IsUUID() productId: string;
  @IsInt() @Min(1) quantity: number;
}
export class CreateOrderDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => OrderLineDto)
  items: OrderLineDto[];
  @IsOptional() @IsUUID() prescriptionId?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) contactName?: string;
  @IsOptional() @IsString() @MinLength(7) @MaxLength(24) contactPhone?: string;
  @IsString() @MinLength(5) @MaxLength(500) deliveryAddress: string;
  @IsOptional() @IsString() @MaxLength(1000) customerNote?: string;
}
