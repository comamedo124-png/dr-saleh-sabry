import { IsOptional, IsString, IsUrl } from 'class-validator';
export class CreatePrescriptionDto { @IsUrl() imageUrl: string; @IsOptional() @IsString() notes?: string; }
