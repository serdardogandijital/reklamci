import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class ImportRowDto {
  @IsString()
  username!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  igScopedId?: string;
}

export class ImportContactsDto {
  @IsString()
  accountId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImportRowDto)
  rows!: ImportRowDto[];
}
