import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { ConversationStatus } from '@reklamci/db';

export class UpdateConversationDto {
  @IsOptional()
  @IsEnum(ConversationStatus, { message: 'Geçersiz konuşma durumu.' })
  status?: ConversationStatus;

  @IsOptional()
  @IsBoolean()
  aiEnabled?: boolean;
}
