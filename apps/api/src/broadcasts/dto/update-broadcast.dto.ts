import { IsString, IsOptional, IsObject, IsDateString } from 'class-validator';

export class UpdateBroadcastDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsObject()
  message?: {
    text?: string;
    attachments?: any[];
    buttons?: any[];
  };

  @IsOptional()
  @IsObject()
  segment?: {
    tags?: string[];
    fields?: Record<string, any>;
  };

  @IsOptional()
  @IsDateString()
  scheduledAt?: string;
}
