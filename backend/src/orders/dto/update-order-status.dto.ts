import { IsIn } from 'class-validator';
export class UpdateOrderStatusDto {
  @IsIn(['CONFIRMED', 'PROCESSING', 'READY', 'SHIPPED', 'COMPLETED', 'CANCELLED'])
  status: 'CONFIRMED' | 'PROCESSING' | 'READY' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED';
}
