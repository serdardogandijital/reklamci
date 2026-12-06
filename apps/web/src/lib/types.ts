// ─── Auth ──────────────────────────────────────────────────────────────────
export interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    email: string;
    workspaceId: string;
  };
}

// ─── Instagram ─────────────────────────────────────────────────────────────
export interface InstagramAccount {
  id: string;
  username: string;
  name: string;
  followersCount: number;
  profilePicUrl: string | null;
  connected: boolean;
  webhookEnabled?: boolean;
}

// ─── Automations ───────────────────────────────────────────────────────────
export interface Automation {
  id: string;
  name: string;
  triggerType: 'DM_KEYWORD' | 'COMMENT_TO_DM' | 'STORY_REPLY' | 'WELCOME' | 'DEFAULT_REPLY';
  isActive: boolean;
  usersCount: number;
  conversions: number;
  keywords?: string[];
  flow?: FlowData;
  createdAt: string;
}

export interface FlowNode {
  id: string;
  type: 'message' | 'delay' | 'condition' | 'action';
  data: Record<string, unknown>;
  position: { x: number; y: number };
}

export interface FlowData {
  nodes: FlowNode[];
  edges: Array<{ id: string; source: string; target: string }>;
}

// ─── AI Agent ──────────────────────────────────────────────────────────────
export interface AiAgent {
  id: string;
  name: string;
  status: 'IDLE' | 'PENDING' | 'ANALYZING' | 'BUILDING_KB' | 'TRAINING' | 'READY' | 'ERROR';
  personality?: string;
  handoffKeywords?: string[];
  documentsCount: number;
  createdAt: string;
}

export interface TrainingStatus {
  status: AiAgent['status'];
  progress: number;
  message: string;
}

// ─── Inbox ──────────────────────────────────────────────────────────────────
export interface Contact {
  id: string;
  igsid: string;
  username: string;
  name: string;
  profilePicUrl: string | null;
  tags: string[];
  channel: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  contact: Contact;
  status: 'OPEN' | 'PENDING' | 'RESOLVED' | 'NEEDS_HUMAN';
  aiEnabled: boolean;
  lastMessage?: {
    text: string;
    createdAt: string;
    direction: 'INBOUND' | 'OUTBOUND';
  };
  unreadCount: number;
  updatedAt: string;
  lastMessageAt?: string;
}

export interface Message {
  id: string;
  text: string;
  direction: 'INBOUND' | 'OUTBOUND';
  senderType: 'USER' | 'HUMAN_OPERATOR' | 'AI_AGENT' | 'AUTOMATION';
  createdAt: string;
  igMessageId?: string;
}

// ─── Broadcasts ─────────────────────────────────────────────────────────────
export interface Broadcast {
  id: string;
  name: string;
  message: string;
  status: 'DRAFT' | 'SCHEDULED' | 'SENDING' | 'SENT' | 'FAILED';
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  scheduledAt?: string;
  createdAt: string;
}

// ─── Analytics ──────────────────────────────────────────────────────────────
export interface AnalyticsData {
  contacts: number;
  conversions: number;
  totalConversion: number;
  series: Array<{
    date: string;
    contacts: number;
    conversions: number;
  }>;
}

// ─── Growth ─────────────────────────────────────────────────────────────────
export interface GrowthTool {
  id: string;
  name: string;
  type: 'GAMIFICATION' | 'AUTO_REPLY_COMMENT' | 'WELCOME_BUTTONS' | 'REFERRAL_LINK';
  isActive: boolean;
  config: Record<string, unknown>;
  createdAt: string;
}

// ─── Workspace ──────────────────────────────────────────────────────────────
export interface Workspace {
  id: string;
  name: string;
  plan: 'FREE' | 'PRO' | 'ENTERPRISE';
}
