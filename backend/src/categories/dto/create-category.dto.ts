import { IsOptional, IsString, MaxLength } from 'class-validator';
export class CreateCategoryDto { @IsString() @MaxLength(120) nameAr: string; @IsOptional() @IsString() description?: string; }
