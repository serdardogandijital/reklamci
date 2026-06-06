// automations/dto/automation.dto.ts — İstek/yanıt tipleri

export type AutomationType = 'FLOW' | 'KEYWORD';
export type TriggerType =
  | 'DM_KEYWORD'
  | 'COMMENT_TO_DM'
  | 'STORY_REPLY'
  | 'WELCOME'
  | 'DEFAULT_REPLY';

export type MatchMode = 'exact' | 'contains';

export interface TriggerConfig {
  keywords?: string[];
  matchMode?: MatchMode;
  postId?: string;
}

// Flow node tipleri
export type FlowNodeType = 'message' | 'delay' | 'buttons' | 'condition' | 'action';

export interface FlowNode {
  id: string;
  type: FlowNodeType;
  // message
  text?: string;
  // delay
  seconds?: number;
  // buttons
  buttons?: Array<{ title: string; payload?: string }>;
  // condition (iskelet)
  condition?: Record<string, unknown>;
  // action (iskelet)
  action?: Record<string, unknown>;
  // sıradaki node
  next?: string | null;
}

export interface AutomationFlow {
  nodes: FlowNode[];
}

export interface CreateAutomationDto {
  name: string;
  type?: AutomationType;
  enabled?: boolean;
  triggerType: TriggerType;
  triggerConfig?: TriggerConfig;
  flow?: AutomationFlow;
}

export interface UpdateAutomationDto {
  name?: string;
  type?: AutomationType;
  enabled?: boolean;
  triggerType?: TriggerType;
  triggerConfig?: TriggerConfig;
  flow?: AutomationFlow;
}

export interface TestAutomationDto {
  sampleInput: {
    text?: string;
    username?: string;
    postId?: string;
  };
}

export interface GenerateAutomationDto {
  prompt: string;
}
