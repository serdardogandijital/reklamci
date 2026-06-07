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
  username?: string; // verilirse o profili analiz eder (rakip dahil)
}

export class ReelsFeedbackDto {
  text!: string;
}

export class SearchVideosDto {
  query!: string;
}

export class ContentAnalysisDto {
  accountId!: string;
  username?: string; // verilirse o hesabın postlarını analiz eder
}
