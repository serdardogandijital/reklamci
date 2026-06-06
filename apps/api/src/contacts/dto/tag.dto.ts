import { IsString, MinLength } from 'class-validator';

export class TagDto {
  @IsString()
  @MinLength(1, { message: 'Tag boş olamaz.' })
  tag!: string;
}
