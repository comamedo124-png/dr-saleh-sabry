import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';

export class ImportCatalogDto {
  @IsIn(['EDA', 'SUPPLIER'])
  source: 'EDA' | 'SUPPLIER';

  @IsString()
  @MinLength(10)
  @MaxLength(2000000)
  csv: string;
}
