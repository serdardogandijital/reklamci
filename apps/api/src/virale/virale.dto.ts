/** Virale DTO'ları */

export class CarouselDto {
  topic!: string;
  slides?: number;
}

export class ReelsIdeasDto {
  niche!: string;
}

export class ContentPlanDto {
  niche!: string;
  days?: number;
}

export class AnalyzeDto {
  url?: string;
  text?: string;
}

export class ProfileOptDto {
  accountId!: string;
}

export class ReelsFeedbackDto {
  text!: string;
}
