import { ArrayMinSize, IsArray, IsInt, IsOptional, IsString, IsUUID, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class OrderLineDto {
  @IsUUID() productId: string;
  @IsInt() @Min(1) quantity: number;
}
export class CreateOrderDto {
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => OrderLineDto)
  items: OrderLineDto[];
  @IsOptional() @IsUUID() prescriptionId?: string;
  @IsOptional() @IsString() customerNote?: string;
}
