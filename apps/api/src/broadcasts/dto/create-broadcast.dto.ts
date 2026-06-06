import { IsString, IsOptional, IsDateString, MinLength } from 'class-validator';

export class CreateBroadcastDto {
  @IsString()
  accountId!: string;

  @IsString()
  @MinLength(1, { message: 'Yayın adı boş olamaz.' })
  name!: string;

  // message: string veya obje kabul edilir (frontend string, dahili obje kullanır)
  @IsOptional()
  message!: {
    text?: string;
    attachments?: any[];
    buttons?: any[];
  };

  // segment: string ("all") veya obje kabul edilir
  @IsOptional()
  segment?: {
    tags?: string[];
    fields?: Record<string, any>;
  };

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;
}
