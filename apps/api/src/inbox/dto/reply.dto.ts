import { IsString, MinLength } from 'class-validator';

export class ReplyDto {
  @IsString()
  @MinLength(1, { message: 'Mesaj boş olamaz.' })
  text!: string;
}
