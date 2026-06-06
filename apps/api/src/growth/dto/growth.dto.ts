// Growth tool tiplerine göre config şemaları

export type GrowthToolType =
  | 'GAMIFICATION'
  | 'AUTO_REPLY_COMMENT'
  | 'WELCOME_BUTTONS'
  | 'REFERRAL_LINK';

export interface OlusturDto {
  name: string;
  type: GrowthToolType;
  enabled?: boolean;
  config: Record<string, any>;
}

export interface GuncelleDto {
  name?: string;
  enabled?: boolean;
  config?: Record<string, any>;
  stats?: Record<string, any>;
}

export interface ReferralOlusturDto {
  accountId: string;
  name: string;
}

// GAMIFICATION config örneği: { pointsPerAction: 10, rewards: [{ points: 100, reward: '...' }] }
// WELCOME_BUTTONS config örneği: { buttons: [{ label: 'Merhaba', payload: 'hello' }] }
// AUTO_REPLY_COMMENT config örneği: { privateText?: string, publicText?: string, triggerKeywords?: string[] }
// REFERRAL_LINK config örneği: { code: 'ABC123', url?: string }
