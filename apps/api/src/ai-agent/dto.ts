/** AI Agent DTO'ları */

export class CreateAiAgentDto {
  accountId!: string;
  name?: string;
  role?: string;
  tone?: string;
  instructions?: string;
  language?: string;
  handoffKeywords?: string[];
  enabled?: boolean;
}

export class UpdateAiAgentDto {
  name?: string;
  role?: string;
  tone?: string;
  instructions?: string;
  language?: string;
  handoffKeywords?: string[];
  enabled?: boolean;
}

export class AddDocumentDto {
  title!: string;
  rawText!: string;
}

export class SimulateDto {
  message!: string;
}
